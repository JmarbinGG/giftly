"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Sheet } from "@/components/Sheet";
import { PlusIcon } from "@/components/Icons";

export function NewListButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { data, error } = await createClient().from("lists").insert({ title: title.trim() }).select("id").single();
    if (error || !data) {
      setBusy(false);
      setError("Couldn't create the list. Try again.");
      return;
    }
    router.push(`/list/${data.id}`);
  }

  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-paper via-paper/95 to-transparent px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-6">
        <button onClick={() => setOpen(true)} className="btn-primary mx-auto flex w-full max-w-2xl"><PlusIcon />New list</button>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="New list">
        <form onSubmit={create} className="space-y-4">
          <div>
            <label htmlFor="list-title" className="label">What’s it for?</label>
            <input id="list-title" required maxLength={80} autoFocus placeholder="Christmas 2026" className="field"
              value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          {error && <p role="alert" className="text-sm text-berry">{error}</p>}
          <button className="btn-primary w-full" disabled={busy || !title.trim()}>{busy ? "Creating…" : "Create list"}</button>
        </form>
      </Sheet>
    </>
  );
}
