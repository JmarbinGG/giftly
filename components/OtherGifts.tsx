"use client";
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import type { ExtraGift } from "@/lib/types";
import { PlusIcon } from "./Icons";

type Props = {
  listId: string;
  userId: string;
  initialGifts: ExtraGift[];
  initialNames: Record<string, string>;
  onError: (message: string) => void;
};

const COLUMNS = "id,user_id,title,purchased";

/** Gifts that aren't on the wishlist. Only rendered for non-owners; RLS hides the rows from the owner. */
export function OtherGifts({ listId, userId, initialGifts, initialNames, onError }: Props) {
  const supabase = createClient();
  const [gifts, setGifts] = useState(initialGifts);
  const [names, setNames] = useState(initialNames);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const { data } = await supabase.from("extra_gifts").select(COLUMNS).eq("list_id", listId).order("created_at");
    if (!data) return;
    setGifts(data as ExtraGift[]);
    const ids = [...new Set(data.map((g) => g.user_id))];
    if (ids.length) {
      const { data: profs } = await supabase.from("profiles").select("id,name").in("id", ids);
      if (profs) setNames((n) => ({ ...n, ...Object.fromEntries(profs.map((p) => [p.id, p.name])) }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listId]);

  useEffect(() => {
    const onVis = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", onVis);
    return () => { document.removeEventListener("visibilitychange", onVis); window.removeEventListener("focus", onVis); };
  }, [refresh]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const next = title.trim();
    if (!next) return;
    setBusy(true);
    const { data, error } = await supabase.from("extra_gifts").insert({ list_id: listId, title: next }).select(COLUMNS).single();
    setBusy(false);
    if (error || !data) return onError("Couldn't add it. Try again.");
    setGifts((g) => [...g, data as ExtraGift]);
    setTitle("");
  }

  async function remove(gift: ExtraGift) {
    setGifts((g) => g.filter((x) => x.id !== gift.id));
    const { error } = await supabase.from("extra_gifts").delete().eq("id", gift.id);
    if (error) { onError("Couldn't remove. Try again."); await refresh(); }
  }

  async function togglePurchased(gift: ExtraGift) {
    const set = (purchased: boolean) => setGifts((g) => g.map((x) => (x.id === gift.id ? { ...x, purchased } : x)));
    set(!gift.purchased);
    const { error } = await supabase.from("extra_gifts").update({ purchased: !gift.purchased }).eq("id", gift.id);
    if (error) { onError("Couldn't update. Try again."); set(gift.purchased); }
  }

  return (
    <section aria-labelledby="other-gifts" className="mt-10">
      <h2 id="other-gifts" className="font-display text-2xl">Other gifts</h2>
      <p className="mb-3 text-sm text-mute">Got them something that isn’t on the list? Add it so nobody doubles up.</p>

      <ul className="space-y-2.5">
        <AnimatePresence initial={false}>
          {gifts.map((g) => {
            const mine = g.user_id === userId;
            return (
              <motion.li key={g.id} layout="position" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }}
                className="rounded-2xl border border-line bg-card px-4 py-3">
                <p className="font-semibold [overflow-wrap:anywhere]">{g.title}</p>
                {mine ? (
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex min-h-11 flex-1 cursor-pointer items-center gap-2.5 text-sm">
                      <input type="checkbox" checked={g.purchased} onChange={() => togglePurchased(g)} className="size-5 accent-pine" />
                      Purchased
                    </label>
                    <button onClick={() => remove(g)} aria-label={`Remove ${g.title}`} className="btn-danger min-h-11 px-3 text-sm">Remove</button>
                  </div>
                ) : (
                  <p className="mt-1 text-sm text-mute">From {names[g.user_id] || "someone"}{g.purchased && " · Purchased"}</p>
                )}
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>

      <form onSubmit={add} className="mt-3 flex gap-2">
        <label htmlFor="extra" className="sr-only">Gift not on the list</label>
        <input id="extra" maxLength={200} className="field min-w-0 flex-1" placeholder="e.g. Wool socks" value={title} onChange={(e) => setTitle(e.target.value)} />
        <button className="btn-soft shrink-0 px-4" disabled={busy || !title.trim()}><PlusIcon />Add</button>
      </form>
    </section>
  );
}
