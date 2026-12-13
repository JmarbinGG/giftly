import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import type { Claim, ExtraGift, Item } from "@/lib/types";
import { ListView } from "@/components/ListView";

export default async function ListPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireUser(`/list/${id}`);

  const { data: list } = await supabase.from("lists").select("id,title,owner_id,share_token").eq("id", id).maybeSingle();
  if (!list) notFound();
  const isOwner = list.owner_id === user.id;

  const { data: items } = await supabase.from("items").select("*").eq("list_id", id).order("created_at", { ascending: false });

  // Owner never even asks for claims. (RLS would return nothing anyway.)
  let claims: Claim[] = [];
  const names: Record<string, string> = {};
  let extras: ExtraGift[] | null = null; // null = not shown (owner, or table not set up yet)
  if (!isOwner) {
    const { data } = await supabase.from("claims").select("item_id,user_id,purchased");
    claims = (data ?? []) as Claim[];
    const gifts = await supabase.from("extra_gifts").select("id,user_id,title,purchased").eq("list_id", id).order("created_at");
    if (!gifts.error) extras = gifts.data as ExtraGift[];
    const ids = [...new Set([...claims, ...(extras ?? [])].map((c) => c.user_id))];
    if (ids.length) {
      const { data: profs } = await supabase.from("profiles").select("id,name").in("id", ids);
      (profs ?? []).forEach((p) => (names[p.id] = p.name));
    }
  }
  const { data: ownerProf } = await supabase.from("profiles").select("name").eq("id", list.owner_id).maybeSingle();

  return (
    <ListView
      list={{ id: list.id, title: list.title, shareToken: list.share_token, ownerName: ownerProf?.name ?? "" }}
      isOwner={isOwner}
      userId={user.id}
      initialItems={(items ?? []) as Item[]}
      initialClaims={claims}
      initialNames={names}
      initialExtras={extras}
    />
  );
}
