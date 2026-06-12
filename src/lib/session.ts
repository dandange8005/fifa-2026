import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

/** For player pages: requires login AND a chosen display name. */
export async function requireUser() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!session.user.displayName) redirect("/onboarding");
  return session.user;
}

export async function requireAdmin() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!session.user.isAdmin) redirect("/");
  return session.user;
}
