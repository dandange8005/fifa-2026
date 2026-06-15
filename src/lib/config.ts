import { fromZonedTime } from "date-fns-tz";

export const ORGANISER_TZ = "Europe/London";

// Bonus-pick submissions close at the end of the group stage:
// midnight going into June 28, 2026, London time.
export const BONUS_PICK_DEADLINE = fromZonedTime("2026-06-28T00:00:00", ORGANISER_TZ);

export const JOKER_ALLOWANCE = 3;

// Long-lived sessions: signing in requires a Resend magic-link email, which
// can land in spam with a delay on this freshly-registered sending domain.
// A 1-year sliding session means a sign-out (or cookie loss) is the only
// thing that sends someone back through that flow.
export const SESSION_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;

export const POINTS = {
  outcome: 1,
  exact: 3,
  champion: 15,
  topScorer: 10,
  darkHorse: 10,
} as const;

// Bookies' top-10 favourites. Source: aggregated outright odds, checked
// 2026-06-10. Names must match football-data.org team names exactly —
// verify against the seeded matches before launch.
export const BOOKIES_TOP_10 = [
  "Spain",
  "France",
  "England",
  "Brazil",
  "Argentina",
  "Germany",
  "Portugal",
  "Netherlands",
  "Belgium",
  "Uruguay",
] as const;

export function isDarkHorseEligible(team: string): boolean {
  return !BOOKIES_TOP_10.includes(team as (typeof BOOKIES_TOP_10)[number]);
}
