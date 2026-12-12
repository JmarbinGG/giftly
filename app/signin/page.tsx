import { safeNext } from "@/lib/auth";
import { SignInForm } from "./SignInForm";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const sp = await searchParams;
  return <SignInForm next={safeNext(sp.next)} linkError={sp.error === "link"} />;
}
