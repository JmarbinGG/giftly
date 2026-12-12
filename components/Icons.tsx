type P = { className?: string };
const base = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
export const PlusIcon = ({ className }: P) => <svg {...base} className={className}><path d="M12 5v14M5 12h14" /></svg>;
export const ShareIcon = ({ className }: P) => <svg {...base} className={className}><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13" /></svg>;
export const PencilIcon = ({ className }: P) => <svg {...base} className={className}><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>;
export const CheckIcon = ({ className }: P) => <svg {...base} className={className}><path d="m5 12 5 5 9-10" /></svg>;
export const ChevronIcon = ({ className }: P) => <svg {...base} className={className}><path d="m9 6 6 6-6 6" /></svg>;
export const BackIcon = ({ className }: P) => <svg {...base} className={className}><path d="m15 6-6 6 6 6" /></svg>;
export const EyeOffIcon = ({ className }: P) => <svg {...base} className={className}><path d="M3 3l18 18M10.6 6.1A9.6 9.6 0 0 1 12 6c5 0 9 6 9 6a15 15 0 0 1-3 3.5M6.5 7.5A15 15 0 0 0 3 12s4 6 9 6c1.4 0 2.700-.4 3.800-1M9.900 9.900a3 3 0 0 0 4.200 4.200" /></svg>;
