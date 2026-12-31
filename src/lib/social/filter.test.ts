import { describe, expect, it } from "vitest";
import { clean, isClean } from "./filter";

describe("chat filter", () => {
  it("hides slurs, also with accents and numbers", () => {
    expect(clean("you f4ggot!")).toBe("you ******!");
    expect(clean("eres un maricón 😂 ok")).toBe("eres un ******* 😂 ok");
    expect(clean("😂😂 kill yourself")).toBe("😂😂 *************");
  });
  it("leaves banter, scores and football words alone", () => {
    for (const t of ["fucking awful pass", "3-1 to Arsenal at 17:00", "spicy derby", "Niger vs Chad", "Scunthorpe", "du Lappen", "4-4-2 $100"]) {
      expect(clean(t)).toBe(t);
      expect(isClean(t)).toBe(true);
    }
  });
});
