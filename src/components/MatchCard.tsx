"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LocalKickoff } from "@/components/LocalKickoff";

export interface MatchCardProps {
  matchId: string;
  kickoffIso: string;
  locked: boolean;
  homeTeam: string;
  awayTeam: string;
  homeCrest: string | null;
  awayCrest: string | null;
  initial: { homeScore: number; awayScore: number; joker: boolean } | null;
  jokersLeft: number;
  resultText: string | null;
  pointsAwarded: number | null;
}

function Stepper({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        aria-label="decrease"
        disabled={value <= 0}
        onClick={() => onChange(value - 1)}
        className="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-[rgba(22,36,76,0.15)] text-xl font-bold text-navy transition-colors hover:border-navy hover:bg-[rgba(22,36,76,0.05)] disabled:opacity-30 disabled:hover:border-[rgba(22,36,76,0.15)] disabled:hover:bg-transparent"
      >
        −
      </button>
      <span className="w-7 text-center font-display text-2xl font-extrabold text-navy">{value}</span>
      <button
        type="button"
        aria-label="increase"
        disabled={value >= 20}
        onClick={() => onChange(value + 1)}
        className="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-[rgba(22,36,76,0.15)] text-xl font-bold text-navy transition-colors hover:border-navy hover:bg-[rgba(22,36,76,0.05)] disabled:opacity-30 disabled:hover:border-[rgba(22,36,76,0.15)] disabled:hover:bg-transparent"
      >
        +
      </button>
    </div>
  );
}

function Team({ name, crest }: { name: string; crest: string | null }) {
  return (
    <div className="flex w-24 flex-col items-center gap-1.5 text-center">
      {crest ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={crest} alt="" className="h-7 w-7 object-contain" />
      ) : (
        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[rgba(22,36,76,0.08)] text-xs">
          ⚽
        </div>
      )}
      <span className="text-sm font-bold leading-tight text-navy">{name}</span>
    </div>
  );
}

export function MatchCard(p: MatchCardProps) {
  const router = useRouter();
  const [home, setHome] = useState(p.initial?.homeScore ?? 1);
  const [away, setAway] = useState(p.initial?.awayScore ?? 1);
  const [joker, setJoker] = useState(p.initial?.joker ?? false);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [message, setMessage] = useState("");

  async function save() {
    setStatus("saving");
    const res = await fetch("/api/predictions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ matchId: p.matchId, homeScore: home, awayScore: away, joker }),
    });
    if (res.ok) {
      setStatus("saved");
      router.refresh();
    } else {
      setMessage(((await res.json()) as { error: string }).error);
      setStatus("error");
    }
  }

  // Accent bar signals card nature: gold = scored, red = locked/live, navy = open.
  const accent =
    p.pointsAwarded !== null ? "bg-gold" : p.locked ? "bg-red" : "bg-navy";

  return (
    <div className="overflow-hidden rounded-2xl border border-[rgba(22,36,76,0.12)] bg-paper shadow-ambient">
      <div className={`h-1 w-full ${accent}`} />
      <div className="p-4">
        <div className="mb-3 flex items-center justify-between text-xs font-semibold text-ink-faint">
          <span className="uppercase tracking-[0.04em]">
            <LocalKickoff iso={p.kickoffIso} />
          </span>
          <div className="flex items-center gap-2">
            {p.locked ? (
              <span className="rounded-full bg-[rgba(22,36,76,0.08)] px-2 py-0.5 uppercase tracking-wide text-ink-muted">
                🔒 Locked
              </span>
            ) : null}
            {p.pointsAwarded !== null ? (
              <span className="rounded-full bg-warning-soft px-2 py-0.5 font-display font-bold uppercase tracking-wide text-gold">
                +{p.pointsAwarded} pts
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <Team name={p.homeTeam} crest={p.homeCrest} />
          {p.locked ? (
            <span className="font-display text-3xl font-extrabold text-navy">
              {p.resultText ?? "vs"}
            </span>
          ) : (
            <div className="flex items-center gap-3">
              <Stepper value={home} onChange={setHome} />
              <span className="font-display text-2xl font-bold text-ink-faint">:</span>
              <Stepper value={away} onChange={setAway} />
            </div>
          )}
          <Team name={p.awayTeam} crest={p.awayCrest} />
        </div>

        {p.locked && p.initial ? (
          <p className="mt-3 text-center text-xs font-medium text-ink-faint">
            Your prediction: {p.initial.homeScore}–{p.initial.awayScore}
            {p.initial.joker ? " 🃏" : ""}
          </p>
        ) : null}

        {!p.locked ? (
          <div className="mt-4 flex items-center justify-between border-t border-hairline pt-3">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink-muted">
              <input
                type="checkbox"
                checked={joker}
                onChange={(e) => setJoker(e.target.checked)}
                disabled={!joker && p.jokersLeft <= 0}
                className="h-4 w-4 accent-red"
              />
              <span className={joker ? "text-red" : ""}>
                🃏 Joker — double points{joker ? "" : ` (${p.jokersLeft} left)`}
              </span>
            </label>
            <button
              onClick={save}
              disabled={status === "saving"}
              className="rounded-lg bg-navy px-4 py-2 font-display text-sm font-bold uppercase tracking-wide text-paper shadow-standard transition-all hover:-translate-y-0.5 hover:bg-navy-700 disabled:opacity-50 disabled:hover:translate-y-0"
            >
              {status === "saving" ? "Saving…" : status === "saved" ? "Saved ✓" : "Save"}
            </button>
          </div>
        ) : null}

        {status === "error" ? (
          <p className="mt-2 text-xs font-semibold text-red-700">{message}</p>
        ) : null}
      </div>
    </div>
  );
}
