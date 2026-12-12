"use client";
import { MotionConfig } from "motion/react";

/** reducedMotion="user" honours the phone's "reduce motion" setting everywhere. */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
