"use client";
import { AnimatePresence, motion } from "motion/react";

export function Toast({ message }: { message: string | null }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4" aria-live="polite">
      <AnimatePresence>
        {message && (
          <motion.div key={message} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }}
            className="rounded-full bg-ink px-4 py-2.5 text-sm font-medium text-paper shadow-lg">
            {message}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
