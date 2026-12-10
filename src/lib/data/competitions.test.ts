import { describe, expect, it } from "vitest";
import { COMPETITIONS, expectedGoals, matchTier, type Club } from "./competitions";

const club = (id: string, attack: number, defence: number, rivals?: string[]): Club => ({ id, name: id, code: id.slice(0, 3).toUpperCase(), colors: ["#fff", "#000"], attack, defence, rivals });
const laliga = COMPETITIONS.find((c) => c.id === "laliga")!;
const ucl = COMPETITIONS.find((c) => c.id === "ucl")!;

describe("match tier", () => {
  const bar = club("barcelona", 1.6, 0.8, ["realmadrid"]);
  const rma = club("realmadrid", 1.55, 0.8);
  const small = club("getafe", 0.8, 1.0);

  it("marks classics, top clashes and UCL knockouts as Big Match", () => {
    expect(matchTier(laliga, rma, bar)).toBe("big");
    expect(matchTier(ucl, small, small, { knockout: true })).toBe("big");
  });
  it("marks other top-league games as top", () => {
    expect(matchTier(laliga, bar, small)).toBe("top");
    expect(matchTier(ucl, bar, small)).toBe("top");
  });
});

describe("expected goals", () => {
  it("gives the stronger home side more goals and stays realistic", () => {
    const { lambdaHome, lambdaAway } = expectedGoals(laliga, club("a", 1.5, 0.8), club("b", 0.8, 1.2));
    expect(lambdaHome).toBeGreaterThan(lambdaAway);
    expect(lambdaHome + lambdaAway).toBeGreaterThan(1.5);
    expect(lambdaHome + lambdaAway).toBeLessThan(5);
  });
});
