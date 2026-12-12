import dns from "node:dns/promises";
import net from "node:net";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60; // Amazon lookups via Apify can take a while (Vercel Hobby allows up to 60s)

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  if (v.startsWith("::ffff:")) return isPrivateIp(v.slice(7));
  return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe8") ||
    v.startsWith("fe9") || v.startsWith("fea") || v.startsWith("feb");
}

async function assertPublic(u: URL) {
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("bad protocol");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  const addrs = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) throw new Error("blocked host");
}

async function fetchHtml(start: URL): Promise<{ html: string; finalUrl: URL }> {
  let url = start;
  for (let hop = 0; hop < 4; hop++) {
    await assertPublic(url);
    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(6000),
      headers: {
        "user-agent": "Mozilla/5.0 (compatible; FamilyWishlistBot/1.0; link preview)",
        accept: "text/html,application/xhtml+xml",
        "accept-language": "en-US,en;q=0.9",
      },
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      url = new URL(res.headers.get("location")!, url);
      continue;
    }
    if (!res.ok) throw new Error(`status ${res.status}`);
    if (!(res.headers.get("content-type") ?? "").includes("html")) throw new Error("not html");
    // read at most ~600 KB; og tags live in <head>
    const reader = res.body!.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (size < 600_000) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      size += value.length;
    }
    reader.cancel().catch(() => {});
    return { html: new TextDecoder().decode(Buffer.concat(chunks)), finalUrl: url };
  }
  throw new Error("too many redirects");
}

const decode = (s: string) =>
  s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&#x27;|&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();

function parseMeta(html: string) {
  const meta: Record<string, string> = {};
  for (const tag of html.match(/<meta\s[^>]*>/gi) ?? []) {
    const key = /(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
    const content = /content\s*=\s*"([^"]*)"|content\s*=\s*'([^']*)'/i.exec(tag);
    const val = content?.[1] ?? content?.[2];
    if (key && val && !(key in meta)) meta[key] = decode(val);
  }
  const title = /<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1];
  return { meta, title: title ? decode(title) : undefined };
}

type Product = { name?: string; image?: string; price?: string; currency?: string };

function formatPrice(amount: unknown, currency?: string): string | null {
  const n = parseFloat(String(amount ?? "").replace(/,/g, ""));
  if (!Number.isFinite(n) || n <= 0) return null;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency", currency: (currency || "USD").toUpperCase(),
      minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2,
    }).format(n);
  } catch {
    return `$${n}`;
  }
}

/** schema.org Product data in ld+json scripts: many stores have this even without og tags. */
function parseJsonLd(html: string): Product {
  const found: Product = {};
  const visit = (node: unknown): void => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach(visit);
    const o = node as Record<string, unknown>;
    const type = ([] as unknown[]).concat(o["@type"] ?? []).map(String);
    if (type.includes("Product")) {
      found.name ??= typeof o.name === "string" ? o.name : undefined;
      const img = ([] as unknown[]).concat(o.image ?? [])[0];
      found.image ??= typeof img === "string" ? img : typeof (img as { url?: unknown })?.url === "string" ? (img as { url: string }).url : undefined;
      for (const offer of ([] as unknown[]).concat(o.offers ?? [])) {
        const of = offer as Record<string, unknown>;
        const spec = of.priceSpecification as Record<string, unknown> | undefined;
        const amount = of.price ?? of.lowPrice ?? spec?.price;
        if (amount != null && !found.price) {
          found.price = String(amount);
          found.currency = String(of.priceCurrency ?? spec?.priceCurrency ?? "");
        }
      }
    }
    if (o["@graph"]) visit(o["@graph"]);
    if (o.hasVariant) visit(o.hasVariant); // ProductGroup: price lives on the variants
    if (o.mainEntity) visit(o.mainEntity);
    if (o.itemListElement) visit(o.itemListElement);
    if (o.item) visit(o.item);
  };
  const re = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  for (const m of html.matchAll(re)) {
    try { visit(JSON.parse(m[1])); } catch {}
  }
  return found;
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let target: URL;
  try {
    const raw = request.nextUrl.searchParams.get("url") ?? "";
    target = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return NextResponse.json({ error: "bad url" }, { status: 400 });
  }

  // Amazon refuses direct requests from servers, so it goes through Apify instead (only if APIFY_TOKEN is set).
  if (isAmazonHost(target.hostname) || /^(a\.co|amzn\.to|amzn\.com)$/i.test(target.hostname)) {
    return NextResponse.json(await fromApify(target));
  }

  const [fromPage, fromShopify] = await Promise.all([fromHtml(target), fromShopifyApi(target)]);
  return NextResponse.json({
    title: fromPage.title ?? fromShopify.title,
    image: fromPage.image ?? fromShopify.image,
    price: fromPage.price ?? fromShopify.price,
  });
}

const isAmazonHost = (h: string) => /(^|\.)amazon\.(com|ca|co\.uk|de|fr|it|es|com\.au|co\.jp|in)$/i.test(h);

// ASIN -> result, kept for a day so re-opening a list never pays for the same product twice.
const apifyCache = new Map<string, { at: number; result: Result }>();
const DAY = 24 * 60 * 60 * 1000;

async function resolveAmazonAsin(target: URL): Promise<string | null> {
  let url = target;
  for (let hop = 0; hop < 4; hop++) {
    const asin = /\/(?:dp|gp\/product|gp\/aw\/d|exec\/obidos\/ASIN)\/([A-Z0-9]{10})(?:[/?]|$)/i.exec(url.pathname)?.[1];
    if (asin && isAmazonHost(url.hostname)) return asin.toUpperCase();
    if (!/^(a\.co|amzn\.to|amzn\.com)$/i.test(url.hostname) && !isAmazonHost(url.hostname)) return null;
    await assertPublic(url);
    const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(5000) });
    const loc = res.headers.get("location");
    if (!loc) return null;
    url = new URL(loc, url);
  }
  return null;
}

/** Amazon product data via the Apify "junglee/amazon-crawler" actor (paid per result; token stays on the server). */
async function fromApify(target: URL): Promise<Result> {
  const token = process.env.APIFY_TOKEN;
  if (!token) return EMPTY;
  try {
    const asin = await resolveAmazonAsin(target);
    if (!asin) return EMPTY;
    const hit = apifyCache.get(asin);
    if (hit && Date.now() - hit.at < DAY) return hit.result;

    const res = await fetch("https://api.apify.com/v2/acts/junglee~amazon-crawler/run-sync-get-dataset-items?timeout=50", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({
        categoryOrProductUrls: [{ url: `https://www.amazon.com/dp/${asin}` }],
        maxItemsPerStartUrl: 1, scrapeProductDetails: true, countryCode: "US",
      }),
      signal: AbortSignal.timeout(58_000),
    });
    if (!res.ok) return EMPTY;
    const items = (await res.json()) as {
      title?: string; error?: string; thumbnailImage?: string; highResolutionImages?: string[];
      price?: { value?: number; currency?: string } | null;
    }[];
    const it = items[0];
    if (!it || it.error) return EMPTY;

    const raw = it.highResolutionImages?.[0] ?? it.thumbnailImage ?? null;
    const image = raw ? raw.replace(/\._[^./]+_\.(jpe?g|png|webp)$/i, ".$1") : null; // drop the "_AC_UL320_" size suffix
    const value = it.price?.value;
    const sym = it.price?.currency && it.price.currency.length <= 3 ? it.price.currency : "$";
    const price = typeof value === "number" && value > 0 ? `${sym}${Number.isInteger(value) ? value : value.toFixed(2)}` : null;
    const result: Result = { title: it.title?.slice(0, 200) ?? null, image, price };
    if (result.price || result.image) apifyCache.set(asin, { at: Date.now(), result });
    return result;
  } catch {
    return EMPTY;
  }
}

type Result = { title: string | null; image: string | null; price: string | null };
const EMPTY: Result = { title: null, image: null, price: null };

/**
 * Shopify stores (Bambu Lab, many small shops) publish each product as public JSON at /products/<handle>.js.
 * That is an open endpoint, so it works even when the page itself fills in the price with JavaScript.
 */
async function fromShopifyApi(target: URL): Promise<Result> {
  const handle = /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?products\/([^/?#]+)/i.exec(target.pathname)?.[1];
  if (!handle) return EMPTY;
  try {
    const api = new URL(`/products/${handle}.js`, target.origin);
    await assertPublic(api);
    const res = await fetch(api, { signal: AbortSignal.timeout(6000), headers: { accept: "application/json" }, redirect: "error" });
    if (!res.ok || !(res.headers.get("content-type") ?? "").includes("json")) return EMPTY;
    const p = (await res.json()) as {
      title?: string; price?: number; featured_image?: string | null;
      variants?: { id: number; price: number }[];
    };
    if (typeof p.price !== "number") return EMPTY;
    const wanted = Number(target.searchParams.get("variant"));
    const cents = p.variants?.find((v) => v.id === wanted)?.price ?? p.price; // prices are in cents
    let image: string | null = null;
    if (p.featured_image) {
      try { image = new URL(p.featured_image, api).toString(); } catch {}
    }
    return { title: p.title?.slice(0, 200) ?? null, image, price: formatPrice(cents / 100) };
  } catch {
    return EMPTY;
  }
}

async function fromHtml(target: URL): Promise<Result> {
  try {
    const { html, finalUrl } = await fetchHtml(target);
    const { meta, title: pageTitle } = parseMeta(html);
    const ld = parseJsonLd(html);
    const rawImage = meta["og:image"] ?? meta["og:image:url"] ?? meta["twitter:image"] ?? meta["twitter:image:src"] ?? ld.image;
    let image: string | null = null;
    if (rawImage) {
      try {
        const u = new URL(rawImage, finalUrl);
        if (u.protocol === "http:") u.protocol = "https:";
        image = u.toString();
      } catch {}
    }
    const title = meta["og:title"] ?? meta["twitter:title"] ?? ld.name ?? pageTitle ?? null;
    const price = formatPrice(
      meta["product:price:amount"] ?? meta["og:price:amount"] ?? meta["twitter:data1"]?.replace(/[^0-9.,]/g, "") ?? meta["price"] ?? ld.price,
      meta["product:price:currency"] ?? meta["og:price:currency"] ?? ld.currency,
    );
    return { title: title?.slice(0, 200) ?? null, image, price };
  } catch {
    // Many stores block scrapers. The UI falls back to manual entry.
    return EMPTY;
  }
}
