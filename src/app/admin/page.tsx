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

  return (
    <main className="flex flex-col gap-8">
      <section>
        <h1 className="text-xl font-bold">Admin</h1>
        <p className="text-sm text-gray-600">
          Last successful sync:{" "}
          {settings?.lastSyncAt ? settings.lastSyncAt.toISOString() : "never"}
        </p>
        <form action={syncNow}>
          <button className="mt-2 rounded bg-green-700 px-4 py-1.5 text-sm font-semibold text-white">
            Sync now
          </button>
        </form>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-bold">Golden Boot winner(s)</h2>
        <p className="mb-1 text-xs text-gray-500">
          Comma-separated if tied. Enter once, at tournament end.
        </p>
        <form action={saveGoldenBoot} className="flex gap-2">
          <input
            name="winners"
            defaultValue={(settings?.goldenBootWinners ?? []).join(", ")}
            placeholder="e.g. Kylian Mbappé, Harry Kane"
            className="flex-1 rounded border p-2 text-sm"
          />
          <button className="rounded bg-green-700 px-4 text-sm font-semibold text-white">
            Save
          </button>
        </form>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-bold">Players ({players.length})</h2>
        <ul className="rounded border bg-white p-3 text-sm">
          {players.map((p) => (
            <li key={p.id}>
              {p.displayName ?? "(no name yet)"} — {p.email}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-bold">Results (manual override)</h2>
        <p className="mb-2 text-xs text-gray-500">
          Saving marks the match FINISHED with manualOverride — the API sync will never
          overwrite it. 90-minute scores drive prediction points; the winner field drives
          champion/dark-horse bonuses in knockouts.
        </p>
        <div className="flex flex-col gap-2">
          {matches.map((m) => (
            <form
              key={m.id}
              action={saveResult}
              className="flex flex-wrap items-center gap-2 rounded border bg-white p-2 text-sm"
            >
              <input type="hidden" name="matchId" value={m.id} />
              <span className="w-56">
                {m.homeTeam} vs {m.awayTeam}{" "}
                <em className="text-xs text-gray-400">
                  {m.status}
                  {m.manualOverride ? " · manual" : ""}
                </em>
              </span>
              <input name="homeScore90" defaultValue={m.homeScore90 ?? ""} placeholder="H90" className="w-14 rounded border p-1" />
              <input name="awayScore90" defaultValue={m.awayScore90 ?? ""} placeholder="A90" className="w-14 rounded border p-1" />
              <input name="homeScoreEt" defaultValue={m.homeScoreEt ?? ""} placeholder="H aet" className="w-14 rounded border p-1" />
              <input name="awayScoreEt" defaultValue={m.awayScoreEt ?? ""} placeholder="A aet" className="w-14 rounded border p-1" />
              <input name="homePens" defaultValue={m.homePens ?? ""} placeholder="H pen" className="w-14 rounded border p-1" />
              <input name="awayPens" defaultValue={m.awayPens ?? ""} placeholder="A pen" className="w-14 rounded border p-1" />
              <select name="winnerTeam" defaultValue={m.winnerTeam ?? ""} className="rounded border p-1">
                <option value="">No winner / draw</option>
                {m.homeTeam ? <option value={m.homeTeam}>{m.homeTeam}</option> : null}
                {m.awayTeam ? <option value={m.awayTeam}>{m.awayTeam}</option> : null}
              </select>
              <button className="rounded bg-green-700 px-3 py-1 font-semibold text-white">
                Save
              </button>
            </form>
          ))}
        </div>
      </section>
    </main>
  );
}
