import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";

export default async function JoinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { supabase } = await requireUser(`/join/${token}`);
  const { data: listId, error } = await supabase.rpc("join_list", { p_token: token });
  if (error || !listId) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6">
        <h1 className="font-display text-3xl">That link doesn’t work</h1>
        <p className="mt-2 text-mute">It may have been copied wrong. Ask for the link again.</p>
        <Link href="/" className="btn-primary mt-6">Go to my lists</Link>
      </main>
    );
  }
  redirect(`/list/${listId}`);
}
