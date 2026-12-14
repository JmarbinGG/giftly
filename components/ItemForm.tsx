"use client";
import { useRef, useState } from "react";
import type { AltLink, Item } from "@/lib/types";
import { WANT, WANT_LEVELS, type WantLevel } from "@/lib/want";

export type ItemDraft = Pick<Item, "title" | "url" | "image_url" | "size" | "price" | "notes" | "want" | "alt_links">;

const norm = (s: string) => s.trim() || null;
const withProtocol = (s: string) => (/^https?:\/\//i.test(s.trim()) ? s.trim() : `https://${s.trim()}`);

export function ItemForm({
  initial, busy, onSubmit, onDelete,
}: { initial?: Item; busy: boolean; onSubmit: (d: ItemDraft) => void; onDelete?: () => void }) {
  const [url, setUrl] = useState(initial?.url ?? "");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [image, setImage] = useState(initial?.image_url ?? "");
  const [size, setSize] = useState(initial?.size ?? "");
  const [price, setPrice] = useState(initial?.price ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [alts, setAlts] = useState<{ url: string; label: string }[]>(
    (initial?.alt_links ?? []).map((a) => ({ url: a.url, label: a.label ?? "" })),
  );
  const [want, setWant] = useState<WantLevel | null>(initial?.want ?? null);
  const [looking, setLooking] = useState(false);
  const [lookedUp, setLookedUp] = useState<"none" | "ok" | "miss">("none");
  const [found, setFound] = useState<string[]>([]);
  const [showPhoto, setShowPhoto] = useState(Boolean(initial?.image_url));
  const lastLooked = useRef(initial?.url ?? "");

  async function lookup(raw: string) {
    const value = raw.trim();
    if (!value || value === lastLooked.current) return;
    lastLooked.current = value;
    setLooking(true);
    setLookedUp("none");
    try {
      const res = await fetch(`/api/preview?url=${encodeURIComponent(withProtocol(value))}`);
      const data: { title: string | null; image: string | null; price?: string | null } = await res.json();
      if (data.image) setImage((cur) => cur || data.image!);
      if (data.title) setTitle((cur) => cur || data.title!);
      if (data.price) setPrice((cur) => cur || data.price!);
      const got = [data.image && "photo", data.title && "name", data.price && "price"].filter(Boolean) as string[];
      setFound(got);
      setLookedUp(got.length ? "ok" : "miss");
      if (!data.image) setShowPhoto(true);
    } catch {
      setLookedUp("miss");
      setShowPhoto(true);
    } finally {
      setLooking(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          title: title.trim(), url: url.trim() ? withProtocol(url) : null, image_url: norm(image),
          size: norm(size), price: norm(price), notes: norm(notes), want,
          alt_links: alts.filter((a) => a.url.trim()).map((a): AltLink => ({ url: withProtocol(a.url), label: norm(a.label) })),
        });
      }}
      className="space-y-4"
    >
      <div>
        <label htmlFor="it-url" className="label">Paste a link (fills photo and name)</label>
        <input id="it-url" type="url" inputMode="url" autoFocus={!initial} placeholder="https://store.com/thing" className="field"
          value={url} onChange={(e) => setUrl(e.target.value)} onBlur={(e) => lookup(e.target.value)}
          onPaste={(e) => { const t = e.clipboardData.getData("text"); setTimeout(() => lookup(t), 0); }} />
        <p className="mt-1.5 min-h-5 text-sm text-mute" aria-live="polite">
          {looking && "Looking up the link…"}
          {lookedUp === "ok" && `Found: ${found.join(", ")}.${found.includes("price") ? "" : " No price on that page, so add it yourself."}`}
          {lookedUp === "miss" && "Couldn’t read that store. Add the name (and a photo link) yourself."}
        </p>
      </div>

      <div className="space-y-2">
        {alts.map((a, i) => (
          <div key={i} className="rounded-2xl border border-line p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-mute">Or this one</span>
              <button type="button" onClick={() => setAlts((xs) => xs.filter((_, j) => j !== i))}
                className="min-h-9 px-2 text-sm font-semibold text-berry">Remove</button>
            </div>
            <input type="url" inputMode="url" aria-label={`Other option ${i + 1} link`} placeholder="https://otherstore.com/thing" className="field"
              value={a.url} onChange={(e) => setAlts((xs) => xs.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
            <input maxLength={40} aria-label={`Other option ${i + 1} label`} placeholder="Label, e.g. Blue one (optional)" className="field mt-2"
              value={a.label} onChange={(e) => setAlts((xs) => xs.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
          </div>
        ))}
        {alts.length < 5 && (
          <button type="button" onClick={() => setAlts((xs) => [...xs, { url: "", label: "" }])}
            className="min-h-11 text-sm font-semibold text-pine">+ Add another option (this or that)</button>
        )}
      </div>

      {image && (
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt="" referrerPolicy="no-referrer" className="size-16 rounded-xl object-cover" />
          <button type="button" onClick={() => setImage("")} className="btn-soft min-h-11 px-4 text-sm">Remove photo</button>
        </div>
      )}

      <div>
        <label htmlFor="it-title" className="label">Name</label>
        <input id="it-title" required maxLength={200} placeholder="Wool cardigan" className="field" value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="it-size" className="label">Size</label>
          <input id="it-size" maxLength={40} placeholder="M" className="field" value={size} onChange={(e) => setSize(e.target.value)} />
        </div>
        <div>
          <label htmlFor="it-price" className="label">Price</label>
          <input id="it-price" maxLength={40} placeholder="$45" className="field" value={price} onChange={(e) => setPrice(e.target.value)} />
        </div>
      </div>
      <fieldset>
        <legend className="label">How much do you want it?</legend>
        <div className="grid grid-cols-3 gap-2">
          {WANT_LEVELS.map((lvl) => (
            <button key={lvl} type="button" aria-pressed={want === lvl}
              onClick={() => setWant((cur) => (cur === lvl ? null : lvl))}
              className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-2 text-sm font-semibold transition active:scale-[0.97] ${
                want === lvl ? WANT[lvl].on : "border-line text-mute"}`}>
              <span className={`size-2.5 shrink-0 rounded-full ${WANT[lvl].dot}`} aria-hidden />
              {WANT[lvl].label}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-sm text-mute">Optional. Tap again to clear.</p>
      </fieldset>
      <div>
        <label htmlFor="it-notes" className="label">Notes</label>
        <textarea id="it-notes" rows={3} maxLength={500} placeholder="Navy or grey, not black" className="field py-2.5" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>

      {showPhoto && !image ? (
        <div>
          <label htmlFor="it-img" className="label">Photo link (optional)</label>
          <input id="it-img" type="url" inputMode="url" placeholder="https://…/photo.jpg" className="field" value={image} onChange={(e) => setImage(e.target.value)} />
        </div>
      ) : !image ? (
        <button type="button" onClick={() => setShowPhoto(true)} className="min-h-11 text-sm font-semibold text-pine">+ Add a photo link by hand</button>
      ) : null}

      <div className="flex flex-col gap-2 pt-1">
        <button className="btn-primary w-full" disabled={busy || !title.trim()}>{busy ? "Saving…" : initial ? "Save changes" : "Add to list"}</button>
        {onDelete && <button type="button" onClick={onDelete} className="btn-danger w-full" disabled={busy}>Delete item</button>}
      </div>
    </form>
  );
}
