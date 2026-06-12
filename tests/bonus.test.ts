import { describe, expect, it } from "vitest";
import { normalizeName, scoreBonusPicks } from "@/lib/bonus";

const pick = { champion: "Argentina", topScorer: "Kylian Mbappé", darkHorse: "Morocco" };

describe("normalizeName", () => {
  it("ignores case and extra whitespace", () => {
    expect(normalizeName("  kylian   MBAPPÉ ")).toBe("kylian mbappé");
  });

  it("treats composed and decomposed accents as equal", () => {
    // "Mbappé" (precomposed é) vs "Mbappé" (e + combining acute).
    expect(normalizeName("Mbappé")).toBe(normalizeName("Mbappé"));
  });
});

describe("scoreBonusPicks", () => {
  it("scores nothing while outcomes are unknown", () => {
    expect(
      scoreBonusPicks(pick, { champion: null, goldenBootWinners: [], quarterFinalists: [] })
    ).toBe(0);
  });

  it("awards 15 for the champion", () => {
    expect(
      scoreBonusPicks(pick, { champion: "Argentina", goldenBootWinners: [], quarterFinalists: [] })
    ).toBe(15);
  });

  it("awards 10 for any tied Golden Boot winner, matching loosely on name", () => {
    expect(
      scoreBonusPicks(pick, {
        champion: null,
        goldenBootWinners: ["Harry Kane", "KYLIAN MBAPPÉ"],
        quarterFinalists: [],
      })
    ).toBe(10);
  });

  it("awards 10 for an eligible dark horse reaching the quarter-finals", () => {
    expect(
      scoreBonusPicks(pick, {
        champion: null,
        goldenBootWinners: [],
        quarterFinalists: ["Morocco", "Spain"],
      })
    ).toBe(10);
  });

  it("awards nothing for a top-10 favourite picked as dark horse", () => {
    expect(
      scoreBonusPicks(
        { ...pick, darkHorse: "Brazil" },
        { champion: null, goldenBootWinners: [], quarterFinalists: ["Brazil"] }
      )
    ).toBe(0);
  });

  it("sums all three categories", () => {
    expect(
      scoreBonusPicks(pick, {
        champion: "Argentina",
        goldenBootWinners: ["Kylian Mbappé"],
        quarterFinalists: ["Morocco"],
      })
    ).toBe(35);
  });
});
