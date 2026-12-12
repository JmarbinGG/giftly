"use client";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { htmlToText, MAX_IMPORT, parseWishlist, type ParsedItem } from "@/lib/parseWishlist";
import { CloseIcon } from "./Icons";
import { Sheet } from "./Sheet";

type Props = { open: boolean; onClose: () => void; onImport: (items: ParsedItem[]) => Promise<boolean> };

export function ImportSheet({ open, onClose, onImport }: Props) {
  const [text, setText] = useState("");
  const [removed, setRemoved] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const parsed = useMemo(() => parseWishlist(text), [text]);
  const chosen = parsed.filter((_, i) => !removed.has(i));

  function onPaste(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    const html = e.clipboardData.getData("text/html");
    if (!html || !/<a\s/i.test(html)) return; // plain text paste works as-is
    e.preventDefault();
    const t = htmlToText(html);
    const el = e.currentTarget;
    const next = text.slice(0, el.selectionStart) + t + text.slice(el.selectionEnd);
    setText(next);
    setRemoved(new Set());
  }

  async function go() {
    setBusy(true);
    const ok = await onImport(chosen);
    setBusy(false);
    if (ok) { setText(""); setRemoved(new Set()); onClose(); }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Import from a doc">
      <div className="space-y-4">
        <div>
          <label htmlFor="imp" className="label">Copy your list from Google Docs and paste it here</label>
          <textarea id="imp" rows={5} className="field py-2.5" autoFocus value={text} onPaste={onPaste}
            onChange={(e) => { setText(e.target.value); setRemoved(new Set()); }}
            placeholder={"Wool cardigan $85 https://store.com/cardigan\nCoffee set\nhttps://store.com/coffee"} />
          <p className="mt-1.5 text-sm text-mute">One wish per line. Links, prices ($40) and “size M” are picked up. Photos are fetched from the links.</p>
        </div>

        {parsed.length > 0 && (
          <div>
            <p className="label">{chosen.length} {chosen.length === 1 ? "item" : "items"} found{parsed.length >= MAX_IMPORT ? ` (max ${MAX_IMPORT})` : ""}</p>
            <ul className="space-y-2">
              <AnimatePresence initial={false}>
                {parsed.map((p, i) => !removed.has(i) && (
                  <motion.li key={i} layout="position" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40 }}
                    className="flex items-center gap-2 rounded-2xl border border-line bg-card py-1 pl-3.5 pr-1">
                    <div className="min-w-0 flex-1 py-1.5">
                      <p className="truncate font-semibold">{p.title || (p.url ? new URL(p.url).hostname.replace(/^www\./, "") : "")}</p>
                      <p className="truncate text-xs text-mute">
                        {[p.price, p.size && `Size ${p.size}`, p.url && "link", !p.title && "name from link"].filter(Boolean).join(" · ") || "no link"}
                      </p>
                    </div>
                    <button onClick={() => setRemoved((r) => new Set(r).add(i))} aria-label={`Remove ${p.title || "item"}`}
                      className="grid size-11 shrink-0 place-items-center rounded-full text-mute hover:bg-sand"><CloseIcon /></button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </div>
        )}

        <button onClick={go} className="btn-primary w-full" disabled={busy || chosen.length === 0}>
          {busy ? "Importing…" : chosen.length ? `Import ${chosen.length} ${chosen.length === 1 ? "item" : "items"}` : "Import"}
        </button>
      </div>
    </Sheet>
  );
}
