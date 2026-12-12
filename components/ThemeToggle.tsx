"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

type Theme = "light" | "dark";
const current = (): Theme =>
  (document.documentElement.dataset.theme as Theme | undefined) ??
  (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

export function ThemeToggle({ className = "" }: { className?: string }) {
  const [theme, setTheme] = useState<Theme | null>(null);
  useEffect(() => setTheme(current()), []);

  function toggle() {
    const next: Theme = current() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("giftly-theme", next);
    setTheme(next);
  }

  return (
    <button onClick={toggle} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      className={`grid size-11 place-items-center rounded-full bg-sand text-ink transition active:scale-90 ${className}`}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.svg key={theme} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden
          initial={{ rotate: -90, scale: 0.4, opacity: 0 }} animate={{ rotate: 0, scale: 1, opacity: 1 }} exit={{ rotate: 90, scale: 0.4, opacity: 0 }}
          transition={{ duration: 0.2 }}>
          {theme === "dark" ? (
            <path d="M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9Z" />
          ) : (
            <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>
          )}
        </motion.svg>
      </AnimatePresence>
    </button>
  );
}
