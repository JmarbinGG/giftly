"use client";
import { motion } from "motion/react";

const list = { hidden: {}, show: { transition: { staggerChildren: 0.07, delayChildren: 0.1 } } };
const row = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 320, damping: 26 } } };

export function StaggerList({ children, className }: { children: React.ReactNode; className?: string }) {
  return <motion.ul variants={list} initial="hidden" animate="show" className={className}>{children}</motion.ul>;
}
export function StaggerRow({ children }: { children: React.ReactNode }) {
  return <motion.li variants={row} whileHover={{ y: -2 }} whileTap={{ scale: 0.985 }}>{children}</motion.li>;
}
