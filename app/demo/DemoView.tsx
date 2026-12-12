"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { Claim, Item } from "@/lib/types";
import { ItemCard } from "@/components/ItemCard";
import { ItemForm, type ItemDraft } from "@/components/ItemForm";
import { ImportSheet } from "@/components/ImportSheet";
import { Sheet } from "@/components/Sheet";
import { Toast } from "@/components/Toast";
import { useToast } from "@/components/useToast";
import { ThemeToggle } from "@/components/ThemeToggle";
import { EyeOffIcon, PlusIcon, ShareIcon } from "@/components/Icons";

const img = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=800&q=60`;
const mk = (n: number, title: string, extra: Partial<Item>): Item => ({
  id: `i${n}`, list_id: "demo", title, url: null, image_url: null, size: null, price: null, notes: null,
  created_at: new Date(2026, 11, 1, 0, n).toISOString(), ...extra,
});

const SEED: Item[] = [
  mk(3, "Wool cardigan", { size: "M", price: "$85", notes: "Navy or grey, not black.", url: "https://example.com/cardigan", image_url: img("photo-1434389677669-e08b4cac3105") }),
  mk(2, "Pour-over coffee set", { price: "$48", notes: "The ceramic one, if possible.", image_url: img("photo-1495474472287-4d71bcdd2085") }),
  mk(1, "Trail running shoes", { size: "10", price: "$130", image_url: img("photo-1542291026-7eec264c27ff") }),
  mk(0, "Paperback: Piranesi", { price: "$12" }),
];

const PEOPLE = { owner: { id: "u-owner", name: "Jahan" }, mom: { id: "u-mom", name: "Mom" }, alek: { id: "u-alek", name: "Alek" } } as const;
type Who = keyof typeof PEOPLE;
const NAMES = Object.fromEntries(Object.values(PEOPLE).map((p) => [p.id, p.name]));

export function DemoView() {
  const toast = useToast();
  const [who, setWho] = useState<Who>("mom");
  const [items, setItems] = useState(SEED);
  const [claims, setClaims] = useState<Record<string, Claim>>({ i2: { item_id: "i2", user_id: PEOPLE.alek.id, purchased: true } });
  const [sheet, setSheet] = useState<{ kind: "add" } | { kind: "import" } | { kind: "edit"; item: Item } | null>(null);
  const me = PEOPLE[who];
  const isOwner = who === "owner";
  const visible = isOwner ? {} : claims; // the surprise rule, demo edition

  function save(d: ItemDraft) {
    if (sheet?.kind === "edit") {
      const id = sheet.item.id;
      setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...d } : x)));
    } else {
      setItems((xs) => [{ ...d, id: `n${Date.now()}`, list_id: "demo", created_at: new Date().toISOString() }, ...xs]);
    }
    setSheet(null);
  }
  async function importDemo(parsed: { title: string; url: string | null; price: string | null; size: string | null }[]) {
    const now = Date.now();
    setItems((xs) => [...parsed.map((p, i) => ({ id: `m${now}${i}`, list_id: "demo", title: p.title || (p.url ? new URL(p.url).hostname.replace(/^www\./, "") : "Item"), url: p.url, image_url: null, size: p.size, price: p.price, notes: null, created_at: new Date(now - i).toISOString() })), ...xs]);
    toast.show(`Imported ${parsed.length} items`);
    return true;
  }
  function remove() {
    if (sheet?.kind !== "edit") return;
    const id = sheet.item.id;
    setItems((xs) => xs.filter((x) => x.id !== id));
    setClaims((c) => { const n = { ...c }; delete n[id]; return n; });
    setSheet(null);
  }

  return (
    <main className="mx-auto max-w-4xl px-5 pb-36 pt-4">
      <div className="mb-5 rounded-2xl bg-pine p-3 text-on-pine">
        <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-on-pine/70">Demo · no data is saved · view as</p>
        <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="View as">
          {(Object.keys(PEOPLE) as Who[]).map((k) => (
            <button key={k} onClick={() => setWho(k)} aria-pressed={who === k}
              className={`min-h-11 rounded-xl text-sm font-semibold transition ${who === k ? "bg-card text-pine" : "bg-on-pine/10 hover:bg-on-pine/20"}`}>
              {k === "owner" ? "Owner (Jahan)" : PEOPLE[k].name}
            </button>
          ))}
        </div>
      </div>

      <header className="mb-5 flex items-start justify-between gap-3">
        <div>
        <h1 className="font-display text-4xl leading-tight">Christmas 2026</h1>
        <p className="mt-1 text-sm text-mute">
          {isOwner ? `${items.length} items` : `Jahan’s list · ${items.length - Object.keys(claims).length} still unclaimed`}
        </p>
        </div>
        <ThemeToggle />
      </header>

      {isOwner && (
        <p className="mb-5 flex items-start gap-2.5 rounded-2xl bg-sand px-4 py-3 text-sm text-mute">
          <EyeOffIcon className="mt-0.5 shrink-0" />Claims are hidden from you, so your gifts stay a surprise.
        </p>
      )}

      <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <AnimatePresence mode="popLayout" initial={false}>
          {items.map((item) => (
            <ItemCard key={item.id} item={item} isOwner={isOwner} userId={me.id} claim={visible[item.id]}
              claimerName={visible[item.id] ? NAMES[visible[item.id].user_id] : ""}
              onEdit={() => setSheet({ kind: "edit", item })}
              onClaim={() => setClaims((c) => ({ ...c, [item.id]: { item_id: item.id, user_id: me.id, purchased: false } }))}
              onUnclaim={() => setClaims((c) => { const n = { ...c }; delete n[item.id]; return n; })}
              onTogglePurchased={() => setClaims((c) => ({ ...c, [item.id]: { ...c[item.id], purchased: !c[item.id].purchased } }))} />
          ))}
        </AnimatePresence>
      </ul>

      {isOwner && (
        <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
          className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-paper via-paper/95 to-transparent px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-6">
          <div className="mx-auto flex max-w-4xl gap-3">
            <button onClick={() => setSheet({ kind: "add" })} className="btn-primary flex-[1.3] px-4"><PlusIcon />Add item</button>
            <button onClick={() => setSheet({ kind: "import" })} className="btn-soft flex-1 px-4">Import</button>
            <button onClick={() => toast.show("Link copied. Text it to family.")} className="btn-soft flex-1 px-4"><ShareIcon />Share</button>
          </div>
        </motion.div>
      )}

      <ImportSheet open={sheet?.kind === "import"} onClose={() => setSheet(null)} onImport={importDemo} />
      <Sheet open={sheet?.kind === "add" || sheet?.kind === "edit"} onClose={() => setSheet(null)} title={sheet?.kind === "edit" ? "Edit item" : "Add item"}>
        {(sheet?.kind === "add" || sheet?.kind === "edit") && (
          <ItemForm key={sheet.kind === "edit" ? sheet.item.id : "new"} initial={sheet.kind === "edit" ? sheet.item : undefined}
            busy={false} onSubmit={save} onDelete={sheet.kind === "edit" ? remove : undefined} />
        )}
      </Sheet>
      <Toast message={toast.message} />
    </main>
  );
}
