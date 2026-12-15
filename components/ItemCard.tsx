"use client";
import { motion } from "motion/react";
import type { Claim, Item } from "@/lib/types";
import { WANT } from "@/lib/want";
import { ClaimControl } from "./ClaimControl";
import { ExternalIcon, PencilIcon } from "./Icons";

const host = (u: string) => {
  try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return "Link"; }
};

type Props = {
  item: Item;
  isOwner: boolean;
  userId: string;
  claim?: Claim;
  claiming: boolean;
  claimerName: string;
  onEdit: () => void;
  onClaim: () => void;
  onUnclaim: () => void;
  onTogglePurchased: () => void;
};

export function ItemCard({ item, isOwner, userId, claim, claiming, claimerName, onEdit, onClaim, onUnclaim, onTogglePurchased }: Props) {
  const faded = !isOwner && claim && claim.user_id !== userId;
  const alts = (item.alt_links ?? []).filter((a) => /^https?:\/\//i.test(a.url));
  return (
    <motion.li layout="position" initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.92 }} whileHover={{ y: -4 }} transition={{ type: "spring", stiffness: 380, damping: 32 }}
      className="flex flex-col overflow-hidden rounded-3xl border border-line bg-card shadow-sm">
      {item.want && <div className={`h-1.5 ${WANT[item.want].bar}`} aria-hidden />}
      <div className="group relative aspect-[4/3] overflow-hidden bg-sand">
        {item.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.image_url} alt="" referrerPolicy="no-referrer" loading="lazy"
            className={`size-full object-cover transition duration-500 group-hover:scale-105 ${faded ? "opacity-60 saturate-50" : ""}`} />
        ) : (
          <div className="grid size-full place-items-center bg-gradient-to-br from-sand to-line font-display text-6xl text-pine/40" aria-hidden>
            {item.title.trim().charAt(0).toUpperCase()}
          </div>
        )}
        {isOwner && (
          <button onClick={onEdit} aria-label={`Edit ${item.title}`}
            className="absolute right-2.5 top-2.5 grid size-11 place-items-center rounded-full bg-card/90 text-ink shadow backdrop-blur transition active:scale-95">
            <PencilIcon />
          </button>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-[17px] font-semibold leading-snug">{item.title}</h3>
        {(item.size || item.price || item.want) && (
          <p className="mt-1.5 flex flex-wrap gap-1.5 text-xs font-semibold">
            {item.want && (
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 ${WANT[item.want].chip}`}>
                <span className={`size-2 rounded-full ${WANT[item.want].dot}`} aria-hidden />{WANT[item.want].label}
              </span>
            )}
            {item.size && <span className="rounded-full bg-sand px-2.5 py-1">Size {item.size}</span>}
            {item.price && <span className="rounded-full bg-sand px-2.5 py-1">{item.price}</span>}
          </p>
        )}
        {item.notes && <p className="mt-2 line-clamp-3 text-sm text-mute">{item.notes}</p>}
        {alts.length === 0 ? (
          item.url && (
            <a href={item.url} target="_blank" rel="noopener noreferrer"
              className="mt-2 inline-flex min-h-11 items-center self-start text-sm font-semibold text-pine underline-offset-2 hover:underline">
              View in store<ExternalIcon className="ml-1" />
            </a>
          )
        ) : (
          <div className="mt-3">
            <p className="text-xs font-bold uppercase tracking-wide text-mute">Any one of these</p>
            <ul className="mt-1">
              {[...(item.url ? [{ url: item.url, label: null }] : []), ...alts].map((l, i) => (
                <li key={i}>
                  <a href={l.url} target="_blank" rel="noopener noreferrer"
                    className="inline-flex min-h-10 items-center text-sm font-semibold text-pine underline-offset-2 hover:underline">
                    {i > 0 && <span className="mr-1.5 font-normal text-mute">or</span>}
                    {l.label || host(l.url)}<ExternalIcon className="ml-1" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
        {!isOwner && (
          <div className="mt-auto">
            <ClaimControl claim={claim} claiming={claiming} userId={userId} claimerName={claimerName}
              onClaim={onClaim} onUnclaim={onUnclaim} onTogglePurchased={onTogglePurchased} />
          </div>
        )}
      </div>
    </motion.li>
  );
}
