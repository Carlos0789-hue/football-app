import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SHOP } from "../card/shop";
import { cardById } from "../squad/lineup";
import { promo } from "../squad/promos";
import { EMOTE_PACKS, EMOTES, emoteById, packFor } from "../social/emotes";
import { EDITION_LIGHTS, EDITION_STYLES, editionDesign, GEM_ITEMS, idOf } from "./catalog";
import { dayNumber, daysUntil, onSaleToday, RARE_FROM, REGULAR_A_DAY, shopChangesAt, todaysShop } from "./daily";
import { editionById, editionsOnSale } from "./editions";

const DAY = 86_400_000;
const NOON = Date.UTC(2027, 0, 5, 12);

describe("jerseys everyone can earn", () => {
  const early = GEM_ITEMS.filter((i) => i.always);
  it("are always on sale, cheaper than every jersey that is only for gems, and never on the daily shelf", () => {
    expect(early).toHaveLength(5);
    const cheapest = Math.min(...GEM_ITEMS.filter((i) => i.key.startsWith("jersey:") && !i.always).map((i) => i.price));
    for (const i of early) {
      expect(i.price).toBeLessThan(cheapest);
      expect(onSaleToday(i.key, NOON)).toBe(true);
      expect(daysUntil(i.key, NOON)).toBe(0);
      for (let d = 0; d < 40; d++) expect(todaysShop(NOON + d * DAY)).not.toContain(i);
    }
  });
});

describe("the daily shop", () => {
  it("shows five different regular items a day and a rare one every third day", () => {
    let rare = 0;
    for (let d = 0; d < 60; d++) {
      const shelf = todaysShop(NOON + d * DAY);
      expect(new Set(shelf.map((i) => i.key)).size).toBe(shelf.length);
      const regular = shelf.filter((i) => i.price < RARE_FROM).length;
      expect(regular).toBeGreaterThan(0);
      expect(regular).toBeLessThanOrEqual(REGULAR_A_DAY);
      rare += shelf.length - regular;
    }
    expect(rare).toBe(20);
  });

  it("brings every item back and says on which day", () => {
    for (const i of GEM_ITEMS) {
      const wait = daysUntil(i.key, NOON);
      expect(onSaleToday(i.key, NOON + wait * DAY)).toBe(true);
      for (let d = 0; d < wait; d++) expect(onSaleToday(i.key, NOON + d * DAY)).toBe(false);
    }
  });

  it("changes at midnight in Madrid, in winter, summer and when the clocks change", () => {
    expect(shopChangesAt(NOON)).toBe(Date.UTC(2027, 0, 5, 23));
    expect(shopChangesAt(Date.UTC(2027, 6, 5, 12))).toBe(Date.UTC(2027, 6, 5, 22));
    const at = shopChangesAt(Date.UTC(2027, 2, 28, 0, 30));
    expect(dayNumber(at) - dayNumber(at - 1)).toBe(1);
  });
});

describe("the gem catalogue", () => {
  it("has one item per key, whole prices and only looks", () => {
    expect(new Set(GEM_ITEMS.map((i) => i.key)).size).toBe(GEM_ITEMS.length);
    for (const i of GEM_ITEMS) {
      expect(Number.isInteger(i.price) && i.price >= 200).toBe(true);
      expect(["effect", "frame", "name", "kit", "celebration", "emotes"]).toContain(i.kind);
    }
  });

  it("has a large and a small card for every edition style in every promo colour", () => {
    for (const { id } of EDITION_STYLES)
      for (let tone = 0; tone < EDITION_LIGHTS.length; tone++) {
        const { art } = editionDesign({ style: id, tone });
        expect(existsSync(`public/cards/${art}.webp`) && existsSync(`public/cards/${art}-small.webp`)).toBe(true);
      }
  });

  it("sells exactly the kit items the card shop leaves to it", () => {
    const kit = GEM_ITEMS.filter((i) => i.kind === "kit").map((i) => i.key).sort();
    const left = (["jersey", "logo"] as const).flatMap((s) => SHOP[s].filter((i) => i.gems || i.level || i.tasks).map((i) => `${s}:${i.id}`));
    expect(kit).toEqual(left.sort());
  });

  it("keeps free emotes free and ties the others to their pack", () => {
    for (const e of EMOTES) expect(packFor(e.id)).toBeNull();
    for (const i of GEM_ITEMS.filter((x) => x.kind === "emotes")) {
      for (const e of EMOTE_PACKS[i.key as keyof typeof EMOTE_PACKS]) {
        expect(packFor(e.id)).toBe(i.key);
        expect(emoteById(e.id)?.label).toBe(e.label);
        expect(e.id).toMatch(/^[a-z_]{2,24}$/); // the database only takes ids like this
      }
    }
  });
});

describe("promo editions", () => {
  const p = promo(2)!;

  it("are on sale only while their promo runs", () => {
    const sale = editionsOnSale(p.from + DAY)!;
    expect(sale.items.map((i) => i.key)).toEqual(p.editions.map((e) => `edition:${e.id}`));
    expect(editionsOnSale(p.until + DAY)?.items.map((i) => i.key)).not.toContain(sale.items[0].key);
  });

  it("keep their look afterwards and are never a card", () => {
    for (const e of p.editions) {
      expect(editionById(e.id)?.playerId).toBe(e.playerId);
      expect(cardById(e.id)).toBeUndefined();
    }
    expect(editionById("e2~nobody")).toBeNull();
    expect(editionById("p2~x")).toBeNull();
    expect(idOf("edition:e2~a")).toBe("e2~a");
  });
});
