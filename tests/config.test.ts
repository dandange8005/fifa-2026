import { describe, expect, it } from "vitest";
import { BONUS_PICK_DEADLINE, isDarkHorseEligible } from "@/lib/config";

describe("config", () => {
  it("treats non-favourites as dark-horse eligible", () => {
    expect(isDarkHorseEligible("Morocco")).toBe(true);
  });

  it("excludes bookies' top-10 from dark horses", () => {
    expect(isDarkHorseEligible("Brazil")).toBe(false);
  });

  it("bonus deadline is 23:00 UTC on June 27 (midnight into June 28 London, BST)", () => {
    expect(BONUS_PICK_DEADLINE.toISOString()).toBe("2026-06-27T23:00:00.000Z");
  });
});
