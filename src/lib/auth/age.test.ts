import { describe, expect, it } from "vitest";
import { ageOn, isAdult, isValidDate, toIso } from "./age";

const today = { year: 2026, month: 12, day: 23 };

describe("age gate", () => {
  it("counts birthdays exactly", () => {
    expect(ageOn({ year: 2008, month: 12, day: 23 }, today)).toBe(18);
    expect(ageOn({ year: 2008, month: 12, day: 24 }, today)).toBe(17);
    expect(isAdult({ year: 2008, month: 12, day: 23 }, today)).toBe(true);
    expect(isAdult({ year: 2008, month: 12, day: 24 }, today)).toBe(false);
  });
  it("handles leap-day birthdays", () => {
    expect(ageOn({ year: 2008, month: 2, day: 29 }, { year: 2026, month: 2, day: 28 })).toBe(17);
    expect(ageOn({ year: 2008, month: 2, day: 29 }, { year: 2026, month: 3, day: 1 })).toBe(18);
  });
  it("rejects impossible dates", () => {
    expect(isValidDate({ year: 2001, month: 2, day: 30 })).toBe(false);
    expect(isValidDate({ year: 2000, month: 2, day: 29 })).toBe(true);
    expect(isAdult({ year: 1850, month: 1, day: 1 }, today)).toBe(false);
  });
  it("formats ISO dates", () => {
    expect(toIso({ year: 2001, month: 3, day: 7 })).toBe("2001-03-07");
  });
});
