import { describe, expect, it } from "vitest";
import { startOfDayInTz } from "@/lib/time";

describe("startOfDayInTz", () => {
  it("returns London midnight during BST (UTC+1)", () => {
    expect(
      startOfDayInTz(new Date("2026-06-15T10:00:00Z"), "Europe/London").toISOString()
    ).toBe("2026-06-14T23:00:00.000Z");
  });

  it("treats 23:30 UTC in summer as already the next London day", () => {
    expect(
      startOfDayInTz(new Date("2026-06-14T23:30:00Z"), "Europe/London").toISOString()
    ).toBe("2026-06-14T23:00:00.000Z");
  });

  it("returns UTC midnight in winter (GMT)", () => {
    expect(
      startOfDayInTz(new Date("2026-01-15T10:00:00Z"), "Europe/London").toISOString()
    ).toBe("2026-01-15T00:00:00.000Z");
  });
});
