import { JOKER_ALLOWANCE } from "@/lib/config";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { MatchCard } from "@/components/MatchCard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await requireUser();
  const now = new Date();
  const matches = await prisma.match.findMany({
    where: {
      kickoffUtc: {
        gte: new Date(now.getTime() - 6 * 3600_000),
        lte: new Date(now.getTime() + 48 * 3600_000),
      },
      homeTeam: { not: null },
    },
    orderBy: { kickoffUtc: "asc" },
    include: { predictions: { where: { userId: user.id } } },
  });
  const jokersUsed = await prisma.prediction.count({
    where: { userId: user.id, joker: true },
  });

  return (
    <main className="flex flex-col gap-3">
      <h1 className="text-xl font-bold">Today &amp; tomorrow</h1>
      {matches.length === 0 ? (
        <p className="text-gray-500">
          No matches in the next 48 hours. Check <a className="underline" href="/fixtures">all fixtures</a>.
        </p>
      ) : null}
      {matches.map((m) => {
        const mine = m.predictions[0] ?? null;
        const finished = m.status === "FINISHED" && m.homeScore90 !== null;
        return (
          <MatchCard
            key={m.id}
            matchId={m.id}
            kickoffIso={m.kickoffUtc.toISOString()}
            locked={now >= m.kickoffUtc}
            homeTeam={m.homeTeam!}
            awayTeam={m.awayTeam!}
            homeCrest={m.homeCrest}
            awayCrest={m.awayCrest}
            initial={
              mine
                ? { homeScore: mine.homeScore, awayScore: mine.awayScore, joker: mine.joker }
                : null
            }
            jokersLeft={JOKER_ALLOWANCE - jokersUsed}
            resultText={finished ? `${m.homeScore90}–${m.awayScore90}` : null}
            pointsAwarded={mine?.pointsAwarded ?? null}
          />
        );
      })}
    </main>
  );
}
