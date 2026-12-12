import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Returns the signed-in user + profile name, redirecting to sign-in / name setup when needed. */
export async function requireUser(next = "/") {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/signin?next=${encodeURIComponent(next)}`);

  const { data: profile } = await supabase.from("profiles").select("name").eq("id", user.id).maybeSingle();
  const name = profile?.name?.trim() ?? "";
  if (!name) redirect(`/welcome?next=${encodeURIComponent(next)}`);
  return { supabase, user, name };
}

/** Only allow same-site relative redirects. */
export function safeNext(next: string | null | undefined) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}
