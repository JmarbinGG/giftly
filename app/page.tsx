import Link from "next/link";
import { requireUser } from "@/lib/auth";
import type { ListRow } from "@/lib/types";
import { StaggerList, StaggerRow } from "@/components/Stagger";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ChevronIcon } from "@/components/Icons";
import { NewListButton } from "./NewListButton";

function Row({ list, sub, nothingYet }: { list: ListRow; sub?: string; nothingYet?: boolean }) {
  const n = list.items?.[0]?.count ?? 0;
  return (
    <StaggerRow>
      <Link href={`/list/${list.id}`} className="flex min-h-16 items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3 transition active:scale-[0.99] hover:border-pine/40">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] font-semibold">{list.title}</p>
          <p className="text-sm text-mute">{sub ? `${sub} · ` : ""}{n} {n === 1 ? "item" : "items"}</p>
          {nothingYet && (
            <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-sand px-2.5 py-1 text-xs font-semibold">
              <span className="size-2 rounded-full bg-berry" aria-hidden />Nothing from you yet
            </p>
          )}
        </div>
        <ChevronIcon className="shrink-0 text-mute" />
      </Link>
    </StaggerRow>
  );
}

export default async function Home() {
  const { supabase, user, name } = await requireUser("/");
  const { data } = await supabase
    .from("lists")
    .select("id,title,owner_id,items(count)")
    .order("created_at", { ascending: false });
  const lists = (data ?? []) as ListRow[];
  const mine = lists.filter((l) => l.owner_id === user.id);
  const shared = lists.filter((l) => l.owner_id !== user.id);

  const ownerIds = [...new Set(shared.map((l) => l.owner_id))];
  const { data: owners } = ownerIds.length
    ? await supabase.from("profiles").select("id,name").in("id", ownerIds)
    : { data: [] as { id: string; name: string }[] };
  const ownerName = new Map((owners ?? []).map((o) => [o.id, o.name]));

  // Lists where I've already claimed something or added another gift.
  const [myClaims, myExtras] = await Promise.all([
    supabase.from("claims").select("items(list_id)").eq("user_id", user.id),
    supabase.from("extra_gifts").select("list_id").eq("user_id", user.id),
  ]);
  const covered = new Set<string>([
    ...((myClaims.data ?? []) as unknown as { items: { list_id: string } | null }[]).map((c) => c.items?.list_id ?? ""),
    ...(myExtras.data ?? []).map((g) => g.list_id as string),
  ]);
  const nothingYet = (id: string) => !myClaims.error && !covered.has(id);

  return (
    <main className="mx-auto max-w-2xl px-5 pb-32 pt-8">
      <header className="mb-8 flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-mute">Hi, {name}</p>
          <h1 className="font-display text-4xl leading-tight">Giftly</h1>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <form action="/auth/signout" method="post">
            <button className="btn-soft min-h-11 px-4 text-sm">Sign out</button>
          </form>
        </div>
      </header>

      <section aria-labelledby="mine" className="mb-10">
        <h2 id="mine" className="mb-3 text-sm font-semibold uppercase tracking-wide text-mute">My lists</h2>
        {mine.length ? (
          <StaggerList className="space-y-2.5">{mine.map((l) => <Row key={l.id} list={l} />)}</StaggerList>
        ) : (
          <p className="rounded-2xl border border-dashed border-line p-6 text-center text-mute">
            No lists yet. Make one for Christmas, then share it with family.
          </p>
        )}
      </section>

      <section aria-labelledby="shared">
        <h2 id="shared" className="mb-3 text-sm font-semibold uppercase tracking-wide text-mute">Shared with me</h2>
        {shared.length ? (
          <StaggerList className="space-y-2.5">{shared.map((l) => <Row key={l.id} list={l} sub={ownerName.get(l.owner_id)} nothingYet={nothingYet(l.id)} />)}</StaggerList>
        ) : (
          <p className="rounded-2xl border border-dashed border-line p-6 text-center text-mute">
            When family sends you a link, their list shows up here.
          </p>
        )}
      </section>

      <NewListButton />
    </main>
  );
}
