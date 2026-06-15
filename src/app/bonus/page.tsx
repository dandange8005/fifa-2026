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
        <h1 className="mb-4 font-display text-3xl font-extrabold uppercase tracking-tight text-navy">
          Everyone&apos;s bonus picks
        </h1>
        <div className="overflow-hidden rounded-2xl border border-[rgba(22,36,76,0.12)] bg-paper shadow-ambient">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-navy text-left font-display uppercase tracking-[0.06em] text-paper">
                <th className="px-3 py-2.5 font-bold">Player</th>
                <th className="px-3 py-2.5 font-bold">Champion</th>
                <th className="px-3 py-2.5 font-bold">Top scorer</th>
                <th className="px-3 py-2.5 font-bold">Dark horse</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {all.map((b) => (
                <tr key={b.userId}>
                  <td className="px-3 py-2.5 font-semibold text-navy">{b.user.displayName}</td>
                  <td className="px-3 py-2.5 text-ink-muted">{b.champion}</td>
                  <td className="px-3 py-2.5 text-ink-muted">{b.topScorer}</td>
                  <td className="px-3 py-2.5 text-ink-muted">{b.darkHorse}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    );
  }

  if (myPick) {
    return (
      <main>
        <h1 className="mb-4 font-display text-3xl font-extrabold uppercase tracking-tight text-navy">
          Your bonus picks <span className="text-ink-faint">🔒</span>
        </h1>
        <ul className="flex flex-col divide-y divide-hairline overflow-hidden rounded-2xl border border-[rgba(22,36,76,0.12)] bg-paper shadow-ambient">
          {[
            { label: "Champion", pts: 15, value: myPick.champion },
            { label: "Top scorer", pts: 10, value: myPick.topScorer },
            { label: "Dark horse", pts: 10, value: myPick.darkHorse },
          ].map((row) => (
            <li key={row.label} className="flex items-center justify-between gap-3 p-4">
              <div>
                <p className="font-display text-sm font-bold uppercase tracking-wide text-navy">
                  {row.label}
                </p>
                <p className="text-xs font-semibold uppercase tracking-wide text-gold">
                  {row.pts} pts
                </p>
              </div>
              <span className="font-semibold text-ink">{row.value}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm font-medium text-ink-muted">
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

  const fieldClass =
    "mt-1.5 w-full rounded-xl border-2 border-[rgba(22,36,76,0.15)] bg-paper px-4 py-2.5 text-[15px] font-medium text-ink placeholder:text-ink-faint transition-colors focus:border-navy focus:outline-none focus:ring-4 focus:ring-[rgba(22,36,76,0.15)]";
  const labelClass = "text-xs font-bold uppercase tracking-[0.08em] text-ink-muted";

  return (
    <main className="max-w-md">
      <h1 className="mb-1 font-display text-3xl font-extrabold uppercase tracking-tight text-navy">
        Bonus picks
      </h1>
      <p className="mb-5 text-sm font-medium text-ink-muted">
        One shot — picks lock as soon as you submit, and close for everyone on June 27.
      </p>
      <form
        action={submitPicks}
        className="flex flex-col gap-4 rounded-2xl border border-[rgba(22,36,76,0.12)] bg-paper p-5 shadow-ambient"
      >
        <label className="block">
          <span className={labelClass}>Champion · 15 pts</span>
          <select name="champion" required className={fieldClass}>
            <option value="">Pick a team…</option>
            {teams.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={labelClass}>Top scorer · 10 pts</span>
          <input
            name="topScorer"
            required
            placeholder="e.g. Kylian Mbappé"
            className={fieldClass}
          />
        </label>
        <label className="block">
          <span className={labelClass}>Dark horse · 10 pts if they reach the QF</span>
          <select name="darkHorse" required className={fieldClass}>
            <option value="">Pick a team…</option>
            {darkHorses.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </label>
        <button className="mt-1 rounded-xl bg-navy px-5 py-3 font-display text-[17px] font-bold uppercase tracking-wide text-paper shadow-standard transition-all hover:-translate-y-0.5 hover:bg-navy-700 hover:shadow-elevated">
          Lock in my picks
        </button>
      </form>
    </main>
  );
}
