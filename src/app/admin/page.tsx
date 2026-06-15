import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { saveGoldenBoot, saveResult, syncNow } from "@/app/admin/actions";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  await requireAdmin();
  const [settings, players, matches] = await Promise.all([
    prisma.tournamentSettings.findUnique({ where: { id: 1 } }),
    prisma.user.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.match.findMany({
      where: { homeTeam: { not: null } },
      orderBy: { kickoffUtc: "desc" },
    }),
  ]);

  const inputClass =
    "rounded-lg border-2 border-[rgba(22,36,76,0.15)] bg-paper p-1.5 text-sm text-ink focus:border-navy focus:outline-none focus:ring-2 focus:ring-[rgba(22,36,76,0.15)]";
  const btnClass =
    "rounded-lg bg-navy px-4 py-1.5 font-display text-sm font-bold uppercase tracking-wide text-paper transition-colors hover:bg-navy-700";

  return (
    <main className="flex flex-col gap-8">
      <section>
        <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight text-navy">
          Admin
        </h1>
        <p className="text-sm font-medium text-ink-muted">
          Last successful sync:{" "}
          {settings?.lastSyncAt ? settings.lastSyncAt.toISOString() : "never"}
        </p>
        <form action={syncNow}>
          <button className={`mt-2 ${btnClass}`}>Sync now</button>
        </form>
      </section>

      <section>
        <h2 className="mb-2 font-display text-xl font-bold uppercase tracking-wide text-navy">
          Golden Boot winner(s)
        </h2>
        <p className="mb-1.5 text-xs font-medium text-ink-faint">
          Comma-separated if tied. Enter once, at tournament end.
        </p>
        <form action={saveGoldenBoot} className="flex gap-2">
          <input
            name="winners"
            defaultValue={(settings?.goldenBootWinners ?? []).join(", ")}
            placeholder="e.g. Kylian Mbappé, Harry Kane"
            className={`flex-1 ${inputClass}`}
          />
          <button className={btnClass}>Save</button>
        </form>
      </section>

      <section>
        <h2 className="mb-2 font-display text-xl font-bold uppercase tracking-wide text-navy">
          Players ({players.length})
        </h2>
        <ul className="flex flex-col divide-y divide-hairline overflow-hidden rounded-2xl border border-[rgba(22,36,76,0.12)] bg-paper p-0 text-sm shadow-ambient">
          {players.map((p) => (
            <li key={p.id} className="px-4 py-2 text-ink-muted">
              <span className="font-semibold text-navy">
                {p.displayName ?? "(no name yet)"}
              </span>{" "}
              — {p.email}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-2 font-display text-xl font-bold uppercase tracking-wide text-navy">
          Results (manual override)
        </h2>
        <p className="mb-2 text-xs font-medium text-ink-faint">
          Saving marks the match FINISHED with manualOverride — the API sync will never
          overwrite it. 90-minute scores drive prediction points; the winner field drives
          champion/dark-horse bonuses in knockouts.
        </p>
        <div className="flex flex-col gap-2">
          {matches.map((m) => (
            <form
              key={m.id}
              action={saveResult}
              className="flex flex-wrap items-center gap-2 rounded-xl border border-[rgba(22,36,76,0.12)] bg-paper p-2.5 text-sm shadow-ambient"
            >
              <input type="hidden" name="matchId" value={m.id} />
              <span className="w-56 font-semibold text-navy">
                {m.homeTeam} vs {m.awayTeam}{" "}
                <em className="text-xs font-medium not-italic text-ink-faint">
                  {m.status}
                  {m.manualOverride ? " · manual" : ""}
                </em>
              </span>
              <input name="homeScore90" defaultValue={m.homeScore90 ?? ""} placeholder="H90" className={`w-14 ${inputClass}`} />
              <input name="awayScore90" defaultValue={m.awayScore90 ?? ""} placeholder="A90" className={`w-14 ${inputClass}`} />
              <input name="homeScoreEt" defaultValue={m.homeScoreEt ?? ""} placeholder="H aet" className={`w-14 ${inputClass}`} />
              <input name="awayScoreEt" defaultValue={m.awayScoreEt ?? ""} placeholder="A aet" className={`w-14 ${inputClass}`} />
              <input name="homePens" defaultValue={m.homePens ?? ""} placeholder="H pen" className={`w-14 ${inputClass}`} />
              <input name="awayPens" defaultValue={m.awayPens ?? ""} placeholder="A pen" className={`w-14 ${inputClass}`} />
              <select name="winnerTeam" defaultValue={m.winnerTeam ?? ""} className={inputClass}>
                <option value="">No winner / draw</option>
                {m.homeTeam ? <option value={m.homeTeam}>{m.homeTeam}</option> : null}
                {m.awayTeam ? <option value={m.awayTeam}>{m.awayTeam}</option> : null}
              </select>
              <button className="rounded-lg bg-navy px-3 py-1 font-display text-sm font-bold uppercase tracking-wide text-paper transition-colors hover:bg-navy-700">
                Save
              </button>
            </form>
          ))}
        </div>
      </section>
    </main>
  );
}
