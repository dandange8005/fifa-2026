import Link from "next/link";
import { scoreBonusPicks, type TournamentOutcome } from "@/lib/bonus";
import { ORGANISER_TZ } from "@/lib/config";
import { prisma } from "@/lib/db";
import {
  computeMovement,
  countsFromPoints,
  rankPlayers,
  type PlayerScore,
} from "@/lib/leaderboard";
import { requireUser } from "@/lib/session";
import { startOfDayInTz } from "@/lib/time";

export const dynamic = "force-dynamic";

async function tournamentOutcome(): Promise<TournamentOutcome> {
  const [settings, finalMatch, qf] = await Promise.all([
    prisma.tournamentSettings.findUnique({ where: { id: 1 } }),
    prisma.match.findFirst({ where: { stage: "FINAL" } }),
    prisma.match.findMany({ where: { stage: "QUARTER_FINALS" } }),
  ]);
  return {
    champion: finalMatch?.winnerTeam ?? null,
    goldenBootWinners: settings?.goldenBootWinners ?? [],
    quarterFinalists: qf
      .flatMap((m) => [m.homeTeam, m.awayTeam])
      .filter((t): t is string => t !== null),
  };
}

export default async function LeaderboardPage() {
  const me = await requireUser();
  const outcome = await tournamentOutcome();
  const startOfToday = startOfDayInTz(new Date(), ORGANISER_TZ);
  const users = await prisma.user.findMany({
    where: { displayName: { not: null } },
    include: {
      bonusPick: true,
      predictions: {
        where: { pointsAwarded: { not: null } },
        select: { pointsAwarded: true, match: { select: { kickoffUtc: true } } },
      },
    },
  });

  // Movement compares against the ranking using only matches that kicked off
  // before today (organiser timezone). Bonus points are identical on both
  // sides, so they never distort movement.
  const build = (cutoff: Date | null): PlayerScore[] =>
    users.map((u) => {
      const preds = u.predictions.filter(
        (p) => cutoff === null || p.match.kickoffUtc < cutoff
      );
      const counts = countsFromPoints(preds.map((p) => p.pointsAwarded!));
      const bonus = u.bonusPick ? scoreBonusPicks(u.bonusPick, outcome) : 0;
      return {
        userId: u.id,
        displayName: u.displayName!,
        exactCount: counts.exactCount,
        outcomeCount: counts.outcomeCount,
        points: counts.points + bonus,
      };
    });

  const current = rankPlayers(build(null));
  const movement = computeMovement(current, rankPlayers(build(startOfToday)));

  return (
    <main>
      <h1 className="mb-4 font-display text-3xl font-extrabold uppercase tracking-tight text-navy">
        Leaderboard
      </h1>
      <div className="overflow-hidden rounded-2xl border border-[rgba(22,36,76,0.12)] bg-paper shadow-ambient">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-navy text-left font-display uppercase tracking-[0.06em] text-paper">
              <th className="px-3 py-2.5 font-bold">#</th>
              <th className="px-3 py-2.5 font-bold">Player</th>
              <th className="px-3 py-2.5 text-right font-bold">Exact</th>
              <th className="px-3 py-2.5 text-right font-bold">Points</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {current.map((p) => {
              const move = movement.get(p.userId);
              const arrow =
                move == null || move === 0 ? "·" : move > 0 ? `▲${move}` : `▼${-move}`;
              const colour =
                move && move > 0 ? "text-success" : move && move < 0 ? "text-red" : "text-ink-faint";
              const isMe = p.userId === me.id;
              return (
                <tr key={p.userId} className={isMe ? "bg-success-soft" : ""}>
                  <td className="px-3 py-2.5 font-display font-bold text-navy">
                    {p.rank} <span className={`text-xs font-bold ${colour}`}>{arrow}</span>
                  </td>
                  <td className="px-3 py-2.5">
                    <Link
                      className="font-semibold text-navy underline-offset-2 hover:underline"
                      href={`/player/${p.userId}`}
                    >
                      {p.displayName}
                    </Link>
                    {isMe ? (
                      <span className="ml-1.5 rounded-full bg-navy px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-paper">
                        You
                      </span>
                    ) : null}
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold text-ink-muted">{p.exactCount}</td>
                  <td className="px-3 py-2.5 text-right font-display text-lg font-extrabold text-gold">
                    {p.points}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </main>
  );
}
