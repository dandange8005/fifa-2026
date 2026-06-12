import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { BONUS_PICK_DEADLINE, isDarkHorseEligible } from "@/lib/config";
import { Prisma, prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";

// Duck-types on `code` so this also works if the Prisma error class isn't
// re-exported from the generated client in some environments.
function isUniqueViolation(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientKnownRequestError) return err.code === "P2002";
  return typeof err === "object" && err !== null && (err as { code?: unknown }).code === "P2002";
}

export const dynamic = "force-dynamic";

async function submitPicks(formData: FormData) {
  "use server";
  const session = await auth();
  if (!session?.user) redirect("/login");
  // Server-side re-checks: deadline, no existing pick, eligible dark horse.
  if (new Date() >= BONUS_PICK_DEADLINE) redirect("/bonus");
  const existing = await prisma.bonusPick.findUnique({ where: { userId: session.user.id } });
  if (existing) redirect("/bonus");
  const champion = (formData.get("champion") as string).trim();
  const topScorer = (formData.get("topScorer") as string).trim();
  const darkHorse = (formData.get("darkHorse") as string).trim();
  if (!champion || !topScorer || !darkHorse || !isDarkHorseEligible(darkHorse)) {
    redirect("/bonus");
  }
  // Validate champion and dark horse against the known team list (same
  // source as the form options) — eligibility alone doesn't prove
  // darkHorse is a real team name.
  const matchTeams = await prisma.match.findMany({
    where: { homeTeam: { not: null } },
    select: { homeTeam: true, awayTeam: true },
  });
  const teams = new Set(
    matchTeams.flatMap((m) => [m.homeTeam, m.awayTeam]).filter((t): t is string => !!t)
  );
  if (!teams.has(champion) || !teams.has(darkHorse)) {
    redirect("/bonus");
  }
  try {
    await prisma.bonusPick.create({
      data: { userId: session.user.id, champion, topScorer, darkHorse },
    });
  } catch (err) {
    if (!isUniqueViolation(err)) throw err;
    // double-submit race: first write wins
  }
  redirect("/bonus");
}

export default async function BonusPage() {
  const user = await requireUser();
  const deadlinePassed = new Date() >= BONUS_PICK_DEADLINE;
  const myPick = await prisma.bonusPick.findUnique({ where: { userId: user.id } });

  if (deadlinePassed) {
    const all = await prisma.bonusPick.findMany({
      include: { user: true },
      orderBy: { submittedAt: "asc" },
    });
    return (
      <main>
        <h1 className="mb-4 text-xl font-bold">Everyone&apos;s bonus picks</h1>
        <table className="w-full rounded border bg-white text-sm">
          <thead>
            <tr className="border-b text-left">
              <th className="p-2">Player</th>
              <th className="p-2">Champion</th>
              <th className="p-2">Top scorer</th>
              <th className="p-2">Dark horse</th>
            </tr>
          </thead>
          <tbody>
            {all.map((b) => (
              <tr key={b.userId} className="border-b">
                <td className="p-2">{b.user.displayName}</td>
                <td className="p-2">{b.champion}</td>
                <td className="p-2">{b.topScorer}</td>
                <td className="p-2">{b.darkHorse}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </main>
    );
  }

  if (myPick) {
    return (
      <main>
        <h1 className="mb-4 text-xl font-bold">Your bonus picks 🔒</h1>
        <ul className="flex flex-col gap-2 rounded border bg-white p-4 text-sm">
          <li><strong>Champion (15 pts):</strong> {myPick.champion}</li>
          <li><strong>Top scorer (10 pts):</strong> {myPick.topScorer}</li>
          <li><strong>Dark horse (10 pts):</strong> {myPick.darkHorse}</li>
        </ul>
        <p className="mt-3 text-sm text-gray-600">
          Picks are locked. Everyone&apos;s picks are revealed after June 27.
        </p>
      </main>
    );
  }

  const matchTeams = await prisma.match.findMany({
    where: { homeTeam: { not: null } },
    select: { homeTeam: true, awayTeam: true },
  });
  const teams = [
    ...new Set(
      matchTeams.flatMap((m) => [m.homeTeam, m.awayTeam]).filter((t): t is string => !!t)
    ),
  ].sort();
  const darkHorses = teams.filter(isDarkHorseEligible);

  return (
    <main className="max-w-md">
      <h1 className="mb-1 text-xl font-bold">Bonus picks</h1>
      <p className="mb-4 text-sm text-gray-600">
        One shot — picks lock as soon as you submit, and close for everyone on June 27.
      </p>
      <form action={submitPicks} className="flex flex-col gap-3 text-sm">
        <label>
          Champion (15 pts)
          <select name="champion" required className="mt-1 w-full rounded border p-2">
            <option value="">Pick a team…</option>
            {teams.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          Top scorer (10 pts)
          <input
            name="topScorer"
            required
            placeholder="e.g. Kylian Mbappé"
            className="mt-1 w-full rounded border p-2"
          />
        </label>
        <label>
          Dark horse (10 pts if they reach the quarter-finals)
          <select name="darkHorse" required className="mt-1 w-full rounded border p-2">
            <option value="">Pick a team…</option>
            {darkHorses.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </label>
        <button className="rounded bg-green-700 p-2 font-semibold text-white">
          Lock in my picks
        </button>
      </form>
    </main>
  );
}
