import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

async function saveName(formData: FormData) {
  "use server";
  const session = await auth();
  if (!session?.user) redirect("/login");
  const displayName = (formData.get("displayName") as string).trim().slice(0, 30);
  if (!displayName) redirect("/onboarding");
  await prisma.user.update({
    where: { id: session.user.id },
    data: { displayName },
  });
  redirect("/bonus");
}

export default async function OnboardingPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.displayName) redirect("/");

  return (
    <main className="mx-auto max-w-md">
      <div className="overflow-hidden rounded-2xl border border-[rgba(22,36,76,0.12)] bg-paper shadow-elevated">
        <div className="h-1.5 w-full bg-gold" />
        <div className="p-6">
          <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight text-navy">
            Welcome! 👋
          </h1>
          <p className="mt-1.5 mb-5 text-sm font-medium text-ink-muted">
            Pick the name your colleagues will see on the leaderboard.
          </p>
          <form action={saveName} className="flex flex-col gap-2">
            <label
              htmlFor="displayName"
              className="text-xs font-bold uppercase tracking-[0.08em] text-ink-muted"
            >
              Your name
            </label>
            <input
              id="displayName"
              name="displayName"
              required
              maxLength={30}
              autoComplete="name"
              placeholder="Your name"
              className="w-full rounded-xl border-2 border-[rgba(22,36,76,0.15)] bg-paper px-4 py-3 text-[15px] font-medium text-ink placeholder:text-ink-faint transition-colors focus:border-navy focus:outline-none focus:ring-4 focus:ring-[rgba(22,36,76,0.15)]"
            />
            <button className="mt-1 rounded-xl bg-navy px-5 py-3 font-display text-[17px] font-bold uppercase tracking-wide text-paper shadow-standard transition-all hover:-translate-y-0.5 hover:bg-navy-700 hover:shadow-elevated">
              Let&apos;s go
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
