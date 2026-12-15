"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import type { Claim, ExtraGift, Item } from "@/lib/types";
import { ItemCard } from "./ItemCard";
import { OtherGifts } from "./OtherGifts";
import { ItemForm, type ItemDraft } from "./ItemForm";
import { ImportSheet } from "./ImportSheet";
import { Sheet } from "./Sheet";
import type { ParsedItem } from "@/lib/parseWishlist";
import { ThemeToggle } from "./ThemeToggle";
import { Toast } from "./Toast";
import { useToast } from "./useToast";
import { BackIcon, EyeOffIcon, PencilIcon, PlusIcon, ShareIcon } from "./Icons";

type Props = {
  list: { id: string; title: string; shareToken: string; ownerName: string };
  isOwner: boolean;
  userId: string;
  initialItems: Item[];
  initialClaims: Claim[];
  initialNames: Record<string, string>;
  initialExtras: ExtraGift[] | null;
};

type SheetState = { kind: "add" } | { kind: "import" } | { kind: "edit"; item: Item } | { kind: "list" } | null;

export function ListView({ list, isOwner, userId, initialItems, initialClaims, initialNames, initialExtras }: Props) {
  const router = useRouter();
  const supabase = createClient();
  const toast = useToast();
  const [title, setTitle] = useState(list.title);
  const [items, setItems] = useState(initialItems);
  const [claims, setClaims] = useState<Record<string, Claim>>(() => Object.fromEntries(initialClaims.map((c) => [c.item_id, c])));
  const [names, setNames] = useState(initialNames);
  const [sheet, setSheet] = useState<SheetState>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [claiming, setClaiming] = useState<string | null>(null);
  const closeSheet = useCallback(() => { setSheet(null); setConfirmDelete(false); }, []);

  // Givers: pull fresh claims whenever the tab regains focus, so two people don't collide.
  const refreshClaims = useCallback(async () => {
    if (isOwner) return;
    const { data } = await supabase.from("claims").select("item_id,user_id,purchased");
    if (!data) return;
    setClaims(Object.fromEntries((data as Claim[]).map((c) => [c.item_id, c])));
    const unknown = [...new Set(data.map((c) => c.user_id))];
    if (unknown.length) {
      const { data: profs } = await supabase.from("profiles").select("id,name").in("id", unknown);
      if (profs) setNames((n) => ({ ...n, ...Object.fromEntries(profs.map((p) => [p.id, p.name])) }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOwner]);

  useEffect(() => {
    if (isOwner) return;
    const onVis = () => document.visibilityState === "visible" && refreshClaims();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", onVis);
    // Also poll while the page is open and visible, so a claim someone else makes shows up within ~15s.
    // (Polling, not Supabase Realtime: Realtime DELETE events skip RLS and would hint to the list owner that something was unclaimed.)
    const timer = setInterval(() => { if (document.visibilityState === "visible") refreshClaims(); }, 15000);
    return () => {
      document.removeEventListener("visibilitychange", onVis); window.removeEventListener("focus", onVis); clearInterval(timer);
    };
  }, [isOwner, refreshClaims]);

  // Opening someone's list clears its "new items" badge on the home screen.
  useEffect(() => {
    if (isOwner) return;
    supabase.rpc("mark_seen", { p_list: list.id }).then(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOwner, list.id]);

  // ── owner: items ──
  async function saveItem(draft: ItemDraft) {
    setBusy(true);
    if (sheet?.kind === "edit") {
      const { data, error } = await supabase.from("items").update(draft).eq("id", sheet.item.id).select().single();
      if (error || !data) toast.show("Couldn't save. Try again.");
      else { setItems((xs) => xs.map((x) => (x.id === data.id ? (data as Item) : x))); closeSheet(); }
    } else {
      const { data, error } = await supabase.from("items").insert({ ...draft, list_id: list.id }).select().single();
      if (error || !data) toast.show("Couldn't add it. Try again.");
      else { setItems((xs) => [data as Item, ...xs]); closeSheet(); }
    }
    setBusy(false);
  }

  async function deleteItem() {
    if (sheet?.kind !== "edit") return;
    const id = sheet.item.id;
    setBusy(true);
    const { error } = await supabase.from("items").delete().eq("id", id);
    setBusy(false);
    if (error) return toast.show("Couldn't delete. Try again.");
    setItems((xs) => xs.filter((x) => x.id !== id));
    closeSheet();
  }

  // Import: insert everything, then fill photos / names from the links in the background.
  async function importItems(parsed: ParsedItem[]): Promise<boolean> {
    const host = (u: string) => new URL(u).hostname.replace(/^www\./, "");
    const base = Date.now();
    const rows = parsed.map((p, i) => ({
      list_id: list.id, title: p.title || (p.url ? host(p.url) : "Item"), url: p.url, price: p.price, size: p.size,
      created_at: new Date(base - i).toISOString(), // keeps the doc's order, top to bottom
    }));
    const { data, error } = await supabase.from("items").insert(rows).select();
    if (error || !data) { toast.show("Couldn't import. Try again."); return false; }
    const added = data as Item[];
    setItems((xs) => [...added, ...xs].sort((a, b) => b.created_at.localeCompare(a.created_at)));

    const todo = added.map((it, i) => ({ it, needsTitle: !parsed[i].title })).filter((x) => x.it.url);
    if (!todo.length) { toast.show(`Imported ${added.length} items`); return true; }
    toast.show(`Imported ${added.length} items. Fetching photos and prices…`);
    let next = 0, found = 0;
    const worker = async () => {
      while (next < todo.length) {
        const { it, needsTitle } = todo[next++];
        try {
          const res = await fetch(`/api/preview?url=${encodeURIComponent(it.url!)}`);
          const meta: { title: string | null; image: string | null; price?: string | null } = await res.json();
          const patch: Partial<Item> = {};
          if (meta.image) patch.image_url = meta.image;
          if (needsTitle && meta.title) patch.title = meta.title;
          if (meta.price && !it.price) patch.price = meta.price;
          if (Object.keys(patch).length) {
            const { data: upd } = await supabase.from("items").update(patch).eq("id", it.id).select().single();
            if (upd) { found++; setItems((xs) => xs.map((x) => (x.id === it.id ? (upd as Item) : x))); }
          }
        } catch {}
      }
    };
    Promise.all([worker(), worker(), worker()]).then(() => toast.show(found ? `Filled in ${found} of ${todo.length} from links` : "Done. Some stores block lookups; add those photos by hand."));
    return true;
  }

  // ── owner: list ──
  async function renameList(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const next = title.trim();
    const { error } = await supabase.from("lists").update({ title: next }).eq("id", list.id);
    setBusy(false);
    if (error) return toast.show("Couldn't rename. Try again.");
    closeSheet();
    router.refresh();
  }

  async function deleteList() {
    if (!confirmDelete) return setConfirmDelete(true);
    setBusy(true);
    const { error } = await supabase.from("lists").delete().eq("id", list.id);
    if (error) { setBusy(false); return toast.show("Couldn't delete. Try again."); }
    router.replace("/");
    router.refresh();
  }

  async function share() {
    const url = `${location.origin}/join/${list.shareToken}`;
    if (navigator.share) {
      try { await navigator.share({ title, text: isOwner ? `My wishlist: ${title}` : `${list.ownerName || "A"}${list.ownerName ? "’s" : ""} wishlist: ${title}`, url }); return; } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    try { await navigator.clipboard.writeText(url); toast.show("Link copied. Text it to family."); }
    catch { toast.show(url); }
  }

  // ── giver: claims ──
  // Not optimistic: only show "Claimed by you" (and the confetti) once the server has said yes.
  // Showing it early made a rejected claim look like it worked.
  async function claim(itemId: string) {
    if (claiming) return;
    setClaiming(itemId);
    const { data, error } = await supabase.from("claims").insert({ item_id: itemId }).select("item_id,user_id,purchased").single();
    setClaiming(null);
    if (!error && data) { setClaims((c) => ({ ...c, [itemId]: data as Claim })); return; }
    if (error?.code === "23505") {
      // Someone beat us to it. Show who, straight away.
      const { data: winner } = await supabase.from("claims").select("item_id,user_id,purchased").eq("item_id", itemId).maybeSingle();
      let who = "Someone";
      if (winner) {
        setClaims((c) => ({ ...c, [itemId]: winner as Claim }));
        const { data: prof } = await supabase.from("profiles").select("id,name").eq("id", winner.user_id).maybeSingle();
        if (prof?.name) { who = prof.name; setNames((n) => ({ ...n, [prof.id]: prof.name })); }
      }
      toast.show(`${who} already claimed this one.`);
      refreshClaims();
    } else {
      toast.show("Couldn't claim. Try again.");
    }
  }

  async function unclaim(itemId: string) {
    const prev = claims[itemId];
    setClaims((c) => { const n = { ...c }; delete n[itemId]; return n; });
    const { error } = await supabase.from("claims").delete().eq("item_id", itemId).eq("user_id", userId);
    if (error) { toast.show("Couldn't unclaim. Try again."); setClaims((c) => ({ ...c, [itemId]: prev })); }
  }

  async function togglePurchased(itemId: string) {
    const prev = claims[itemId];
    if (!prev) return;
    setClaims((c) => ({ ...c, [itemId]: { ...prev, purchased: !prev.purchased } }));
    const { error } = await supabase.from("claims").update({ purchased: !prev.purchased }).eq("item_id", itemId);
    if (error) { toast.show("Couldn't update. Try again."); setClaims((c) => ({ ...c, [itemId]: prev })); }
  }

  // `claims` covers every list I've joined, so count only the items on this one.
  const open = items.filter((i) => !claims[i.id]).length;

  return (
    <main className="mx-auto max-w-4xl px-5 pb-36 pt-6">
      <Link href="/" className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-full px-2 text-sm font-semibold text-mute hover:text-ink">
        <BackIcon />All lists
      </Link>

      <header className="mb-5 mt-2 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-4xl leading-tight [overflow-wrap:anywhere]">{list.title}</h1>
          <p className="mt-1 text-sm text-mute">
            {isOwner ? `${items.length} ${items.length === 1 ? "item" : "items"}` : `${list.ownerName ? `${list.ownerName}’s list · ` : ""}${open} still unclaimed`}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <ThemeToggle />
          {!isOwner && (
            <button onClick={share} aria-label="Share this list"
              className="grid size-11 place-items-center rounded-full bg-sand transition active:scale-95"><ShareIcon /></button>
          )}
          {isOwner && (
            <button onClick={() => setSheet({ kind: "list" })} aria-label="Rename or delete list"
              className="grid size-11 place-items-center rounded-full bg-sand transition active:scale-95"><PencilIcon /></button>
          )}
        </div>
      </header>

      {isOwner && (
        <p className="mb-5 flex items-start gap-2.5 rounded-2xl bg-sand px-4 py-3 text-sm text-mute">
          <EyeOffIcon className="mt-0.5 shrink-0" />
          Claims are hidden from you, so your gifts stay a surprise.
        </p>
      )}

      {items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line p-10 text-center">
          <p className="font-display text-2xl">{isOwner ? "Nothing here yet" : "No wishes yet"}</p>
          <p className="mt-1 text-mute">{isOwner ? "Add your first item, or paste your whole list from a doc." : "Check back soon."}</p>
          {isOwner && <button onClick={() => setSheet({ kind: "import" })} className="btn-soft mt-4">Import from a doc</button>}
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <AnimatePresence mode="popLayout" initial={false}>
            {items.map((item) => (
              <ItemCard key={item.id} item={item} isOwner={isOwner} userId={userId} claim={claims[item.id]} claiming={claiming === item.id}
                claimerName={claims[item.id] ? names[claims[item.id].user_id] ?? "" : ""}
                onEdit={() => setSheet({ kind: "edit", item })}
                onClaim={() => claim(item.id)} onUnclaim={() => unclaim(item.id)} onTogglePurchased={() => togglePurchased(item.id)} />
            ))}
          </AnimatePresence>
        </ul>
      )}

      {!isOwner && initialExtras && (
        <OtherGifts listId={list.id} userId={userId} initialGifts={initialExtras} initialNames={initialNames} onError={toast.show} />
      )}

      {isOwner && (
        <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
          className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-paper via-paper/95 to-transparent px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-6">
          <div className="mx-auto flex max-w-4xl gap-3">
            <button onClick={() => setSheet({ kind: "add" })} className="btn-primary flex-[1.3] px-4"><PlusIcon />Add item</button>
            <button onClick={() => setSheet({ kind: "import" })} className="btn-soft flex-1 px-4">Import</button>
            <button onClick={share} className="btn-soft flex-1 px-4"><ShareIcon />Share</button>
          </div>
        </motion.div>
      )}

      <Sheet open={sheet?.kind === "add" || sheet?.kind === "edit"} onClose={closeSheet} title={sheet?.kind === "edit" ? "Edit item" : "Add item"}>
        {(sheet?.kind === "add" || sheet?.kind === "edit") && (
          <ItemForm key={sheet.kind === "edit" ? sheet.item.id : "new"} initial={sheet.kind === "edit" ? sheet.item : undefined}
            busy={busy} onSubmit={saveItem} onDelete={sheet.kind === "edit" ? deleteItem : undefined} />
        )}
      </Sheet>

      <ImportSheet open={sheet?.kind === "import"} onClose={closeSheet} onImport={importItems} />

      <Sheet open={sheet?.kind === "list"} onClose={closeSheet} title="Your list">
        <form onSubmit={renameList} className="space-y-4">
          <div>
            <label htmlFor="rename" className="label">Name</label>
            <input id="rename" required maxLength={80} className="field" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <button className="btn-primary w-full" disabled={busy || !title.trim()}>Save name</button>
          <button type="button" onClick={deleteList} className="btn-danger w-full" disabled={busy}>
            {confirmDelete ? "Tap again to delete the list and all its items" : "Delete list"}
          </button>
        </form>
      </Sheet>

      <Toast message={toast.message} />
    </main>
  );
}
