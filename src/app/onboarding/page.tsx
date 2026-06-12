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
    <main className="mx-auto max-w-sm p-4">
      <h1 className="mb-2 text-xl font-bold">Welcome! 👋</h1>
      <p className="mb-4 text-sm text-gray-600">
        Pick the name your colleagues will see on the leaderboard.
      </p>
      <form action={saveName} className="flex flex-col gap-3">
        <label htmlFor="displayName">Your name</label>
        <input
          id="displayName"
          name="displayName"
          required
          maxLength={30}
          autoComplete="name"
          placeholder="Your name"
          className="rounded border p-2"
        />
        <button className="rounded bg-green-700 p-2 font-semibold text-white">
          Let&apos;s go
        </button>
      </form>
    </main>
  );
}
