"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { Claim } from "@/lib/types";
import { CheckIcon } from "./Icons";

type Props = {
  claim: Claim | undefined;
  claiming: boolean;
  userId: string;
  claimerName: string;
  onClaim: () => void;
  onUnclaim: () => void;
  onTogglePurchased: () => void;
};

const pop = { initial: { scale: 0.85, opacity: 0 }, animate: { scale: 1, opacity: 1 }, exit: { scale: 0.85, opacity: 0 }, transition: { type: "spring" as const, stiffness: 500, damping: 30 } };

const COLORS = ["#c99a3b", "#b4343f", "#62b890", "#e8b4bc", "#f1d58a"];

/** Confetti pop from the centre of the tag. */
function Burst() {
  return (
    <span className="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden>
      {Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2, d = 46 + (i % 3) * 14;
        return (
          <motion.span key={i} className="absolute size-2 rounded-sm" style={{ background: COLORS[i % COLORS.length] }}
            initial={{ x: 0, y: 0, opacity: 1, scale: 1, rotate: 0 }}
            animate={{ x: Math.cos(a) * d, y: Math.sin(a) * d, opacity: 0, scale: 0.4, rotate: 180 + i * 20 }}
            transition={{ duration: 0.7, ease: "easeOut" }} />
        );
      })}
    </span>
  );
}

/** One button that morphs: "I'll get this" -> "Claimed by you" tag. */
export function ClaimControl({ claim, claiming, userId, claimerName, onClaim, onUnclaim, onTogglePurchased }: Props) {
  const mine = claim?.user_id === userId;
  const reduce = useReducedMotion();
  const wasMine = useRef(mine);
  const [burst, setBurst] = useState(0);
  // Two-step unclaim: first tap arms it, second tap within 4s does it.
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);
  useEffect(() => {
    if (mine && !wasMine.current && !reduce) setBurst((n) => n + 1);
    wasMine.current = mine;
  }, [mine, reduce]);
  return (
    <div className="relative mt-3">
      {burst > 0 && <Burst key={burst} />}
      <AnimatePresence mode="popLayout" initial={false}>
        {!claim ? (
          <motion.button key="claim" {...pop} onClick={onClaim} disabled={claiming} whileTap={{ scale: 0.95 }} className="btn-primary w-full">
            {claiming ? "Claiming…" : "I’ll get this"}
          </motion.button>
        ) : mine ? (
          <motion.div key="mine" {...pop} className="space-y-2">
            <div className="flex min-h-11 items-center justify-center gap-2 rounded-full bg-pine/10 px-4 font-semibold text-pine">
              <motion.span initial={{ scale: 0, rotate: -45 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 500, damping: 18, delay: 0.1 }}><CheckIcon /></motion.span>Claimed by you
            </div>
            <div className="flex items-center justify-between gap-2">
              <label className="flex min-h-11 flex-1 cursor-pointer items-center gap-2.5 text-sm">
                <input type="checkbox" checked={claim.purchased} onChange={onTogglePurchased} className="size-5 accent-pine" />
                Purchased
              </label>
              {armed ? (
                <span className="flex gap-1">
                  <button onClick={() => setArmed(false)} className="btn-soft min-h-11 px-3 text-sm">Keep</button>
                  <button onClick={() => { setArmed(false); onUnclaim(); }} className="btn-danger min-h-11 px-3 text-sm">Yes, unclaim</button>
                </span>
              ) : (
                <button onClick={() => setArmed(true)} className="btn-danger min-h-11 px-3 text-sm">Unclaim</button>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.div key="other" {...pop} className="flex min-h-11 items-center justify-center gap-2 rounded-full bg-sand px-4 text-sm font-semibold text-mute">
            Claimed by {claimerName || "someone"}{claim.purchased && " · Purchased"}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
