import { describe, expect, it } from "vitest";
import { isLocked, validatePredictionWrite } from "@/lib/locks";

const kickoff = new Date("2026-06-11T19:00:00Z");

function check(overrides: Partial<Parameters<typeof validatePredictionWrite>[0]> = {}) {
  return validatePredictionWrite({
    homeScore: 2,
    awayScore: 1,
    joker: false,
    now: new Date("2026-06-11T18:00:00Z"),
    kickoffUtc: kickoff,
    jokersUsedOnOtherMatches: 0,
    jokerAllowance: 3,
    ...overrides,
  });
}

describe("isLocked", () => {
  it("locks exactly at kickoff", () => {
    expect(isLocked(kickoff, new Date("2026-06-11T18:59:59.999Z"))).toBe(false);
    expect(isLocked(kickoff, new Date("2026-06-11T19:00:00.000Z"))).toBe(true);
  });
});

describe("validatePredictionWrite", () => {
  it("accepts a valid write before kickoff", () => {
    expect(check()).toBeNull();
  });

  it("rejects writes at or after kickoff", () => {
    expect(check({ now: kickoff })).toMatch(/locked/);
  });

  it("rejects non-integer and out-of-range scores", () => {
    expect(check({ homeScore: 1.5 })).toMatch(/whole numbers/);
    expect(check({ awayScore: -1 })).toMatch(/between 0 and 20/);
    expect(check({ homeScore: 21 })).toMatch(/between 0 and 20/);
  });

  it("rejects a joker when the allowance is used up on other matches", () => {
    expect(check({ joker: true, jokersUsedOnOtherMatches: 3 })).toMatch(/No jokers left/);
  });

  it("allows re-saving a joker on the same match", () => {
    expect(check({ joker: true, jokersUsedOnOtherMatches: 2 })).toBeNull();
  });
});
