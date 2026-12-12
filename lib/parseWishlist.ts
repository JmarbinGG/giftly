export type ParsedItem = { title: string; url: string | null; price: string | null; size: string | null };

const URL_RE = /(?:https?:\/\/|www\.)[^\s<>"')\]]+/gi;
const PRICE_RE = /[$£€]\s?\d[\d,]*(?:\.\d{1,2})?/;
const SIZE_RE = /\bsize[:\s]+([A-Za-z0-9./-]+)/i;
export const MAX_IMPORT = 60;

const tidyUrl = (u: string) => {
  const s = u.replace(/[.,;:!?]+$/, "");
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
};
const tidyTitle = (s: string) =>
  s.replace(/\b(?:link|here|url)\b[:\s-]*$/i, "").replace(/^[\s\-–—:|,()[\]]+|[\s\-–—:|,()[\]]+$/g, "").replace(/\s{2,}/g, " ").trim();

/** Turn pasted text (one wish per line, links inline or on the next line) into items. */
export function parseWishlist(text: string): ParsedItem[] {
  const out: ParsedItem[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/^[\s•●○▪\-*–—]+/, "").replace(/^\d+[.)]\s+/, "").trim();
    if (!line) continue;

    const urls = line.match(URL_RE);
    let rest = line.replace(URL_RE, " ");
    const price = PRICE_RE.exec(rest)?.[0].replace(/\s/g, "") ?? null;
    if (price) rest = rest.replace(PRICE_RE, " ");
    const size = SIZE_RE.exec(rest)?.[1] ?? null;
    if (size) rest = rest.replace(SIZE_RE, " ");
    const title = tidyTitle(rest);
    const url = urls ? tidyUrl(urls[0]) : null;

    const prev = out[out.length - 1];
    if (url && !title && prev && !prev.url) {
      // a link sitting alone under a wish belongs to that wish
      prev.url = url;
      prev.price ??= price;
      prev.size ??= size;
    } else if (title || url) {
      out.push({ title, url, price, size });
    }
    if (out.length >= MAX_IMPORT) break;
  }
  return out;
}

/** Google Docs / Word paste as HTML; plain text drops link targets, so rebuild "text url". */
export function htmlToText(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("a[href]").forEach((a) => {
    let href = a.getAttribute("href") ?? "";
    try {
      const u = new URL(href);
      if (/(^|\.)google\.com$/.test(u.hostname) && u.pathname === "/url" && u.searchParams.get("q")) href = u.searchParams.get("q")!;
    } catch {}
    if (!/^https?:/i.test(href)) return;
    const label = (a.textContent ?? "").trim();
    a.textContent = !label || label === href ? href : `${label} ${href}`;
  });
  doc.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));
  doc.querySelectorAll("p,div,li,tr,h1,h2,h3,h4,h5,h6").forEach((el) => el.append("\n"));
  return (doc.body.textContent ?? "").replace(/\n{2,}/g, "\n");
}
