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
      <h1 className="mb-1 font-display text-3xl font-extrabold uppercase tracking-tight text-navy">
        {player.displayName}&apos;s predictions
      </h1>
      <p className="mb-4 text-xs font-medium text-ink-faint">
        Only predictions for matches that have kicked off are shown.
      </p>
      <div className="flex flex-col divide-y divide-hairline overflow-hidden rounded-2xl border border-[rgba(22,36,76,0.12)] bg-paper text-sm shadow-ambient">
        {preds.length === 0 ? (
          <p className="p-4 text-ink-faint">Nothing to show yet.</p>
        ) : null}
        {preds.map((p) => (
          <div key={p.id} className="flex items-center justify-between p-3.5">
            <div>
              <p className="font-bold text-navy">
                {p.match.homeTeam} vs {p.match.awayTeam}
              </p>
              <p className="text-xs font-medium text-ink-faint">
                <LocalKickoff iso={p.match.kickoffUtc.toISOString()} />
              </p>
            </div>
            <div className="text-right">
              <p className="font-semibold text-ink">
                predicted {p.homeScore}–{p.awayScore}
                {p.joker ? " 🃏" : ""}
              </p>
              <p className="text-xs font-medium text-ink-faint">
                {p.match.homeScore90 !== null
                  ? `actual ${p.match.homeScore90}–${p.match.awayScore90}`
                  : "result pending"}
                {p.pointsAwarded !== null ? (
                  <span className="font-bold text-gold"> · +{p.pointsAwarded}</span>
                ) : null}
              </p>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
