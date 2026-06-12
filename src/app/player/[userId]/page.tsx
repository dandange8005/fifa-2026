import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { LocalKickoff } from "@/components/LocalKickoff";

export const dynamic = "force-dynamic";

export default async function PlayerPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  await requireUser();
  const { userId } = await params;
  const player = await prisma.user.findUnique({ where: { id: userId } });
  if (!player?.displayName) notFound();

  // Server-side filter: only predictions whose match has kicked off.
  const preds = await prisma.prediction.findMany({
    where: { userId, match: { kickoffUtc: { lte: new Date() } } },
    include: { match: true },
    orderBy: { match: { kickoffUtc: "desc" } },
  });

  return (
    <main>
      <h1 className="mb-1 text-xl font-bold">{player.displayName}&apos;s predictions</h1>
      <p className="mb-3 text-xs text-gray-500">
        Only predictions for matches that have kicked off are shown.
      </p>
      <div className="flex flex-col divide-y rounded border bg-white text-sm">
        {preds.length === 0 ? <p className="p-3 text-gray-500">Nothing to show yet.</p> : null}
        {preds.map((p) => (
          <div key={p.id} className="flex items-center justify-between p-3">
            <div>
              <p className="font-medium">
                {p.match.homeTeam} vs {p.match.awayTeam}
              </p>
              <p className="text-xs text-gray-500">
                <LocalKickoff iso={p.match.kickoffUtc.toISOString()} />
              </p>
            </div>
            <div className="text-right">
              <p>
                predicted {p.homeScore}–{p.awayScore}
                {p.joker ? " 🃏" : ""}
              </p>
              <p className="text-xs text-gray-500">
                {p.match.homeScore90 !== null
                  ? `actual ${p.match.homeScore90}–${p.match.awayScore90}`
                  : "result pending"}
                {p.pointsAwarded !== null ? ` · +${p.pointsAwarded}` : ""}
              </p>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
