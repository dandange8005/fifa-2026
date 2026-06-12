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
      <h1 className="mb-4 text-xl font-bold">Leaderboard</h1>
      <table className="w-full rounded border bg-white text-sm">
        <thead>
          <tr className="border-b text-left">
            <th className="p-2">#</th>
            <th className="p-2">Player</th>
            <th className="p-2 text-right">Exact</th>
            <th className="p-2 text-right">Points</th>
          </tr>
        </thead>
        <tbody>
          {current.map((p) => {
            const move = movement.get(p.userId);
            const arrow =
              move == null || move === 0 ? "·" : move > 0 ? `▲${move}` : `▼${-move}`;
            const colour =
              move && move > 0 ? "text-green-600" : move && move < 0 ? "text-red-500" : "text-gray-400";
            return (
              <tr key={p.userId} className={`border-b ${p.userId === me.id ? "bg-green-50" : ""}`}>
                <td className="p-2">
                  {p.rank} <span className={colour}>{arrow}</span>
                </td>
                <td className="p-2">
                  <Link className="underline" href={`/player/${p.userId}`}>
                    {p.displayName}
                  </Link>
                </td>
                <td className="p-2 text-right">{p.exactCount}</td>
                <td className="p-2 text-right font-bold">{p.points}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </main>
  );
}
