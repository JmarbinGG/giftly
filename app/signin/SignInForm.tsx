"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { createClient } from "@/lib/supabase/client";

export function SignInForm({ next, linkError }: { next: string; linkError: boolean }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(
    linkError ? "That link didn't work here. Enter the 6-digit code from the email instead, or send a new link." : null,
  );

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    setBusy(false);
    if (error) setError(error.message);
    else setSent(true);
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
    if (error) {
      setBusy(false);
      setError("That code didn't work. Check it and try again, or send a new one.");
      return;
    }
    window.location.assign(next);
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-10">
      <ThemeToggle className="absolute right-5 top-5" />
      <div className="mb-8">
        <motion.div className="mb-4 grid size-14 place-items-center rounded-2xl bg-pine text-3xl" aria-hidden
          initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} whileHover={{ rotate: [0, -10, 10, 0] }} transition={{ type: "spring", stiffness: 260, damping: 14 }}>🎁</motion.div>
        <h1 className="font-display text-4xl leading-tight">Giftly</h1>
        <p className="mt-2 text-mute">Make a list, share it, and let everyone else quietly sort out who buys what.</p>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {!sent ? (
          <motion.form key="email" onSubmit={send} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="space-y-4">
            <div>
              <label htmlFor="email" className="label">Your email</label>
              <input id="email" type="email" required autoComplete="email" inputMode="email" placeholder="you@example.com"
                className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <button className="btn-primary w-full" disabled={busy}>{busy ? "Sending…" : "Send sign-in link"}</button>
            <p className="text-center text-sm text-mute">No password. We email you a link.</p>
          </motion.form>
        ) : (
          <motion.form key="sent" onSubmit={verify} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-4">
            <div className="rounded-2xl bg-sand p-4">
              <p className="font-semibold">Check your email</p>
              <p className="mt-1 text-sm text-mute">We sent a link to <span className="text-ink">{email}</span>. Tap it to sign in.</p>
            </div>
            <div>
              <label htmlFor="code" className="label">Link not working? Enter the 6-digit code</label>
              <input id="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={8}
                placeholder="123456" className="field text-center text-xl tracking-[0.3em]" value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
            </div>
            <button className="btn-primary w-full" disabled={busy || code.length < 6}>{busy ? "Checking…" : "Sign in with code"}</button>
            <button type="button" className="btn-soft w-full" onClick={() => { setSent(false); setCode(""); setError(null); }}>
              Use a different email
            </button>
          </motion.form>
        )}
      </AnimatePresence>

      {error && <p role="alert" className="mt-4 rounded-xl bg-berry/10 p-3 text-sm text-berry">{error}</p>}
    </main>
  );
}
