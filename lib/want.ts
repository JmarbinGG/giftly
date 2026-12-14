export type WantLevel = 1 | 2 | 3;

// Full class names written out so Tailwind picks them up.
export const WANT: Record<WantLevel, { label: string; dot: string; chip: string; bar: string; on: string }> = {
  1: { label: "Nice to have", dot: "bg-want1", chip: "bg-want1/15 text-want1", bar: "bg-want1", on: "border-want1 bg-want1/15 text-want1" },
  2: { label: "Really want", dot: "bg-want2", chip: "bg-want2/15 text-want2", bar: "bg-want2", on: "border-want2 bg-want2/15 text-want2" },
  3: { label: "Most wanted", dot: "bg-want3", chip: "bg-want3/15 text-want3", bar: "bg-want3", on: "border-want3 bg-want3/15 text-want3" },
};

export const WANT_LEVELS: WantLevel[] = [1, 2, 3];
