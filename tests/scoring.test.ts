import { describe, expect, it } from "vitest";
import { scorePrediction } from "@/lib/scoring";

const result = { homeScore90: 2, awayScore90: 1 };

describe("scorePrediction", () => {
  it("awards 3 points for the exact scoreline", () => {
    expect(scorePrediction({ homeScore: 2, awayScore: 1, joker: false }, result)).toBe(3);
  });

  it("awards 1 point for the correct outcome with the wrong score", () => {
    expect(scorePrediction({ homeScore: 1, awayScore: 0, joker: false }, result)).toBe(1);
  });

  it("awards 0 points for the wrong outcome", () => {
    expect(scorePrediction({ homeScore: 0, awayScore: 0, joker: false }, result)).toBe(0);
  });

  it("doubles points when a joker is played", () => {
    expect(scorePrediction({ homeScore: 2, awayScore: 1, joker: true }, result)).toBe(6);
    expect(scorePrediction({ homeScore: 3, awayScore: 1, joker: true }, result)).toBe(2);
    expect(scorePrediction({ homeScore: 1, awayScore: 1, joker: true }, result)).toBe(0);
  });

  it("scores knockout draws after 90 minutes like any other result", () => {
    const draw = { homeScore90: 1, awayScore90: 1 };
    expect(scorePrediction({ homeScore: 1, awayScore: 1, joker: false }, draw)).toBe(3);
    expect(scorePrediction({ homeScore: 2, awayScore: 2, joker: false }, draw)).toBe(1);
  });
});
