"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function NameForm({ next }: { next: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return router.replace("/signin");
    const { error } = await supabase.from("profiles").upsert({ id: user.id, name: name.trim() });
    if (error) {
      setBusy(false);
      setError(`Couldn't save your name: ${error.message}`);
      return;
    }
    router.replace(next);
    router.refresh();
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-10">
      <h1 className="font-display text-4xl leading-tight">What should family call you?</h1>
      <p className="mt-2 text-mute">This is what others see on gifts you claim, like “Claimed by Mom”.</p>
      <form onSubmit={save} className="mt-8 space-y-4">
        <div>
          <label htmlFor="name" className="label">Display name</label>
          <input id="name" required maxLength={40} autoFocus autoComplete="given-name" placeholder="Mom"
            className="field" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <button className="btn-primary w-full" disabled={busy || !name.trim()}>{busy ? "Saving…" : "Continue"}</button>
        {error && <p role="alert" className="text-sm text-berry">{error}</p>}
      </form>
    </main>
  );
}
