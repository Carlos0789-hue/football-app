"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { loadCardSummary, wearItem, type CardSummary } from "@/app/actions/card";
import { buyGemItem, loadGemShop, loadPromoEditions, setCelebrationsHidden, setSpendLimit, wearLook, type EditionOffer, type GemShopData, type Promotion } from "@/app/actions/gems";
import { FootballerCard } from "@/components/card/FootballerCard";
import { PlayerCard, type CardFace } from "@/components/card/PlayerCard";
import { Jersey } from "@/components/card/Jersey";
import { LOGO_PATHS } from "@/components/card/logos";
import { Icon } from "@/components/icons";
import { cupOnSale, TICKET_PRICE } from "@/lib/cups/cups";
import { LocalTime } from "@/components/LocalTime";
import { daysUntil, shopChangesAt, todaysShop } from "@/lib/gems/daily";
import { editionDesign, euros, GEM_ITEMS, idOf, isLookSlot, SPEND_LIMITS, type GemItem, type GemKind } from "@/lib/gems/catalog";
import { EMOTE_PACKS, type EmotePack } from "@/lib/social/emotes";
import { ClanBundles } from "@/components/clans/ClanBundles";
import { useStore } from "@/state/store";
import { GemCard } from "./GemCard";
import { CelebrationScene } from "./CelebrationScene";
import { Frame } from "./Frame";
import { GemMark, GemPrice } from "./GemMark";
import { setLook } from "./looks";
import { NameStyle } from "./Player";

type Aisle = "today" | "clan" | GemKind;

const AISLES: { kind: Aisle; label: string }[] = [
  { kind: "today", label: "Today" },
  { kind: "effect", label: "Card designs" },
  { kind: "edition", label: "Promo" },
  { kind: "celebration", label: "Celebrations" },
  { kind: "frame", label: "Frames" },
  { kind: "name", label: "Names" },
  { kind: "emotes", label: "Emotes" },
  { kind: "kit", label: "Kit" },
  { kind: "clan", label: "Clan" },
];

const EXAMPLE: CardFace = { rank: 6, number: 85, shirtName: "You", shirtNumber: 10, jersey: "black", logo: "futero" };

const faceFrom = (c: CardSummary | null): CardFace =>
  c ? { rank: c.standing.rank, number: c.standing.number, shirtName: c.shirtName, shirtNumber: c.shirtNumber, jersey: c.jersey, logo: c.logo } : EXAMPLE;

export function GemShop() {
  const { mode } = useStore();
  const params = useSearchParams();
  const wanted = params.get("tab");
  const [aisle, setAisle] = useState<Aisle>(AISLES.find((a) => a.kind === wanted)?.kind ?? "today");
  const [shop, setShop] = useState<GemShopData | null>(null);
  const [visitorPromo, setVisitorPromo] = useState<Promotion | null>(null);
  const [card, setCard] = useState<CardSummary | null>(null);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState<string | null>(params.get("item"));
  const [sure, setSure] = useState(false);
  const [limitFailed, setLimitFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  /** Starts a celebration again when its picture is tapped. */
  const [replay, setReplay] = useState(0);
  /** The shelf follows this clock; 0 until the page runs in the browser. */
  const [now, setNow] = useState(0);

  const reload = useCallback(async () => {
    const [s, c] = await Promise.all([loadGemShop(), loadCardSummary().catch(() => null)]);
    setShop(s);
    setCard(c?.signedIn ? c.card : null);
    setFailed(false);
  }, []);

  useEffect(() => {
    document.getElementById(`aisle-${aisle}`)?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [aisle]);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, 30_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (mode === "loading") return;
    if (mode === "practice") {
      loadPromoEditions().then(setVisitorPromo).catch(() => {});
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the shop once the player is known
    reload().catch(() => setFailed(true));
  }, [mode, reload]);

  const promo = shop ? shop.promo : visitorPromo;
  const items: GemItem[] = aisle === "today" ? (now ? todaysShop(now) : []) : aisle === "edition" ? (promo?.offers.map((o) => o.item) ?? []) : GEM_ITEMS.filter((i) => i.kind === aisle);
  const worn = shop && isLookSlot(aisle) ? shop.wearing[aisle] : null;
  const item = items.find((i) => i.key === picked) ?? items.find((i) => idOf(i.key) === worn) ?? items[0];
  const kind = item?.kind;
  const offer = kind === "edition" ? promo?.offers.find((o) => o.item.key === item.key) : undefined;
  const wait = item && now && kind !== "edition" ? daysUntil(item.key, now) : 0;

  const cup = now ? cupOnSale(now) : undefined;
  const face = faceFrom(card);
  const name = shop?.username ?? "yourname";
  const owns = (key: string) => !!shop && key in shop.owned;
  const isWorn = (i: GemItem) => {
    if (!shop || !owns(i.key)) return false;
    if (isLookSlot(i.kind)) return shop.wearing[i.kind] === idOf(i.key);
    if (i.kind === "kit") return i.key.startsWith("jersey:") ? card?.jersey === idOf(i.key) : card?.logo === idOf(i.key);
    return false;
  };
  const left = (i: GemItem) => (i.limit ? Math.max(0, i.limit - (shop?.sold[i.key] ?? 0)) : null);

  const pick = (key: string | null) => {
    setPicked(key);
    setSure(false);
    setNote(null);
    setReplay((r) => r + 1);
    // The preview sits above the grid, so bring it back into view.
    if (key) window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  async function run(work: () => Promise<{ ok: true } | { ok: false; error: string }>, done?: string) {
    setBusy(true);
    setNote(null);
    try {
      const r = await work();
      setSure(false);
      if (!r.ok) {
        setNote({ text: r.error, bad: true });
        await reload();
        return;
      }
      await reload();
      if (done) setNote({ text: done });
    } catch {
      setNote({ text: "We couldn't reach the server. Check your connection and try again.", bad: true });
    } finally {
      setBusy(false);
    }
  }

  /** Puts an item on, or takes the look off again. */
  async function wear(i: GemItem, on: boolean): Promise<{ ok: true } | { ok: false; error: string }> {
    const id = idOf(i.key);
    if (i.kind === "kit") return wearItem(i.key.startsWith("jersey:") ? "jersey" : "logo", id);
    if (!isLookSlot(i.kind) || !shop) return { ok: true };
    const r = await wearLook(i.kind, on ? id : null);
    if (r.ok) {
      const w = { ...shop.wearing, [i.kind]: on ? id : null };
      setLook(shop.username, { effect: w.effect, serial: w.effect ? (shop.owned[`effect:${w.effect}`] ?? null) : null, frame: w.frame, name: w.name });
    }
    return r;
  }

  async function buy(i: GemItem) {
    let serial: number | null = null;
    await run(async () => {
      const r = await buyGemItem(i.key);
      if (!r.ok) return r;
      serial = r.value;
      // The first thing anyone wants after buying a look is to see it on.
      if (isLookSlot(i.kind) && shop) {
        const on = await wearLook(i.kind, idOf(i.key));
        if (on.ok) {
          const w = { ...shop.wearing, [i.kind]: idOf(i.key) };
          setLook(shop.username, { effect: w.effect, serial: i.kind === "effect" ? serial : w.effect ? (shop.owned[`effect:${w.effect}`] ?? null) : null, frame: w.frame, name: w.name });
        }
      }
      return { ok: true };
    });
    if (serial) setNote({ text: `Yours. You have number ${serial} of ${i.limit}.` });
  }

  return (
    <div className="mx-auto max-w-[560px] px-5 pt-4">
      <div className="flex items-center justify-between gap-4">
        <p className="text-caption text-text-secondary">Looks only. Nothing here helps you win.</p>
        {shop && (
          <p className="tabular inline-flex shrink-0 items-center gap-1.5 text-title font-semibold" aria-label={`You have ${shop.gems} gems`}>
            <GemMark size={17} /> {shop.gems.toLocaleString("en-GB")}
          </p>
        )}
      </div>

      {cup && (
        <Link href="/cups" className="pressable relative mt-3 flex min-h-[92px] items-center overflow-hidden rounded-[var(--radius-md)] bg-surface">
          {/* eslint-disable-next-line @next/next/no-img-element -- fixed-size artwork */}
          <img src={`/cups/${cup.id}-small.webp`} alt="" className="absolute inset-y-0 right-0 h-full w-2/5 object-cover object-[50%_35%]" />
          <span className="absolute inset-y-0 right-0 w-2/5 bg-gradient-to-r from-surface to-transparent to-60%" />
          <span className="relative min-w-0 flex-1 p-4">
            <span className="block font-display text-title font-bold">{cup.name}</span>
            <span className="tabular block text-caption">Ticket and jersey, <GemPrice value={TICKET_PRICE} size={11} /> ({euros(TICKET_PRICE)})</span>
          </span>
          <Icon name="chevronRight" size={18} className="relative mr-4 shrink-0" />
        </Link>
      )}

      <div role="tablist" aria-label="Gem shop" className="no-scrollbar mouse-wrap -mx-5 mt-3 flex gap-2 overflow-x-auto px-5">
        {AISLES.map((a) => (
          <button key={a.kind} id={`aisle-${a.kind}`} type="button" role="tab" aria-selected={aisle === a.kind} onClick={() => { setAisle(a.kind); pick(null); }} className={`h-10 shrink-0 rounded-full px-4 text-caption font-semibold transition-colors ${aisle === a.kind ? "bg-accent text-on-accent" : "bg-surface-raised text-text-secondary"}`}>
            {a.label}
          </button>
        ))}
      </div>

      {failed && (
        <div className="py-16 text-center">
          <p className="text-title font-semibold">We couldn&apos;t open the shop</p>
          <button type="button" onClick={() => void reload().catch(() => setFailed(true))} className="pressable mt-4 h-11 rounded-full bg-accent px-6 text-body font-semibold text-on-accent">Try again</button>
        </div>
      )}

      {aisle === "clan" && <ClanBundles onSpent={reload} />}

      {!failed && aisle !== "clan" && !item && <p className="py-16 text-center text-caption text-text-secondary">{mode === "loading" || !now || (mode === "account" && !shop) ? "" : "No promo right now. The next one comes with new gameweeks."}</p>}

      {!failed && item && (
        <>
          {aisle === "today" && (
            <p className="mt-4 text-center text-caption text-text-secondary">
              New items at <LocalTime ms={shopChangesAt(now)} format="time" />
            </p>
          )}
          <Stage key={kind}>
            {kind === "effect" && (
              <div className="w-[186px]">
                <GemCard full face={face} effect={idOf(item.key)} serial={owns(item.key) ? shop?.owned[item.key] : undefined} />
              </div>
            )}
            {kind === "edition" && offer && <EditionStage offer={offer} jersey={face.jersey} />}
            {kind === "frame" && (
              <Frame frame={idOf(item.key)}>
                <Initial name={name} className="h-32 w-32 text-[52px]" />
              </Frame>
            )}
            {kind === "name" && (
              <p className="max-w-full truncate px-4 font-display text-hero font-extrabold">
                <NameStyle style={idOf(item.key)}>{name}</NameStyle>
              </p>
            )}
            {kind === "kit" && (
              <div className="w-[186px]">
                <PlayerCard full face={{ ...face, ...(item.key.startsWith("jersey:") ? { jersey: idOf(item.key) } : { logo: idOf(item.key) }) }} />
              </div>
            )}
            {kind === "celebration" && (
              <button type="button" onClick={() => setReplay((r) => r + 1)} aria-label={`Play ${item.name} again`} className="relative h-[264px] w-[147px] overflow-hidden rounded-[var(--radius-md)]">
                <CelebrationScene key={`${item.key}${replay}`} id={idOf(item.key)} winner={name} line={`${name} beat you in a duel`} small />
              </button>
            )}
            {kind === "emotes" && <EmoteStage pack={item.key as EmotePack} />}
          </Stage>

          <div className="mt-4 text-center">
            <h2 className="text-title font-semibold">{item.name}</h2>
            <p className="mx-auto mt-0.5 max-w-[340px] text-caption text-text-secondary">{item.about}</p>
            {item.limit && (
              <p className="tabular mt-1 text-caption font-semibold">
                {owns(item.key) && shop?.owned[item.key] ? `You have number ${shop.owned[item.key]} of ${item.limit}` : `Limited to ${item.limit}${shop ? `, ${left(item)} left` : ""}`}
              </p>
            )}
            {kind === "edition" && promo && (
              <p className="mt-1 text-caption text-text-secondary">
                On sale until <LocalTime ms={promo.until} format="dayTime" />, then gone.
              </p>
            )}
          </div>

          <div className="mt-4">
            <Action
              item={item}
              shop={shop}
              signedOut={mode === "practice"}
              owned={owns(item.key)}
              worn={isWorn(item)}
              soldOut={left(item) === 0}
              wait={wait}
              needs={offer && !offer.inTeam ? offer.footballer.name : null}
              noCard={!card && (item.kind === "kit" || item.kind === "effect")}
              sure={sure}
              busy={busy}
              ask={() => setSure(true)}
              buy={() => void buy(item)}
              wear={(on) => void run(() => wear(item, on))}
            />
            <p className={`mt-2 min-h-[18px] text-center text-caption ${note?.bad ? "text-loss" : "text-text-secondary"}`} role={note?.bad ? "alert" : "status"}>
              {note?.text ?? (sure ? "Tap again to buy." : "")}
            </p>
          </div>

          <ul className="mt-3 grid grid-cols-3 gap-2.5">
            {items.map((i) => (
              <li key={i.key}>
                <button type="button" aria-pressed={i.key === item.key} onClick={() => pick(i.key)} className={`pressable flex h-full w-full flex-col items-center gap-1 rounded-[var(--radius-md)] bg-surface px-1.5 pt-3 pb-2.5 ${i.key === item.key ? "ring-2 ring-text ring-inset" : ""}`}>
                  <span className="grid h-[76px] w-full place-items-center">
                    <Thumb item={i} face={face} name={name} offer={promo?.offers.find((o) => o.item.key === i.key)} />
                  </span>
                  <span className="mt-1 w-full text-center text-caption leading-4 font-semibold">{i.name}</span>
                  <span className="mt-auto text-micro text-text-secondary">
                    {isWorn(i) ? "Wearing" : owns(i.key) ? "Yours" : left(i) === 0 ? "Sold out" : <><GemPrice value={i.price} size={11} className="font-semibold text-text" /> · {euros(i.price)}</>}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {aisle === "celebration" && shop && (
            <label className="mt-6 flex items-center justify-between gap-4 border-t border-hairline py-4">
              <span>
                <span className="block text-body font-semibold">Show me win celebrations</span>
                <span className="block text-caption text-text-secondary">When a friend or a duel opponent beats you</span>
              </span>
              <input
                type="checkbox"
                role="switch"
                checked={!shop.hideCelebrations}
                onChange={async (e) => {
                  const hide = !e.target.checked;
                  setShop({ ...shop, hideCelebrations: hide });
                  if (!(await setCelebrationsHidden(hide).catch(() => false))) {
                    setShop({ ...shop, hideCelebrations: !hide });
                    setNote({ text: "Couldn't save that. Try again.", bad: true });
                  }
                }}
                className="h-6 w-6 shrink-0 accent-white"
              />
            </label>
          )}
        </>
      )}

      {shop && (
        <div className="mt-6 border-t border-hairline pt-4">
          <div className="flex items-center justify-between gap-4">
            <label htmlFor="gem-limit" className="text-body font-semibold">Monthly spending limit</label>
            <select
              id="gem-limit"
              value={shop.limit.euros ?? ""}
              onChange={async (e) => {
                const ok = await setSpendLimit(e.target.value ? Number(e.target.value) : null).catch(() => false);
                setLimitFailed(!ok);
                if (ok) await reload().catch(() => {});
              }}
              className="h-10 rounded-[var(--radius-sm)] border border-hairline bg-bg px-2 text-body font-semibold"
            >
              <option value="">No limit</option>
              {SPEND_LIMITS.map((l) => <option key={l} value={l}>€{l}</option>)}
            </select>
          </div>
          <p className={`mt-1 text-caption ${limitFailed ? "text-loss" : "text-text-secondary"}`} role={limitFailed ? "alert" : undefined}>
            {limitFailed ? "Couldn't save that. Try again." : shop.limit.next ? (
              <>{shop.limit.next.euros ? `€${shop.limit.next.euros}` : "No limit"} from <LocalTime ms={shop.limit.next.at} format="dayTime" />. Raising a limit takes 24 hours.</>
            ) : "For real money, once gems can be bought. A lower limit counts at once, a higher one after 24 hours."}
          </p>
        </div>
      )}

      <p className="mt-6 pb-6 text-caption text-text-tertiary">
        Every tester gets 3,000 free gems. Buying gems isn&apos;t possible yet; the euro values show what they will be worth. Gems can&apos;t be turned into coins or money.
      </p>
    </div>
  );
}

function Stage({ children }: { children: React.ReactNode }) {
  return <div className="animate-rise mt-4 grid min-h-[284px] place-items-center">{children}</div>;
}

function Initial({ name, className }: { name: string; className: string }) {
  return <span className={`grid place-items-center rounded-full border border-hairline-strong bg-surface-raised font-display font-bold uppercase ${className}`}>{name.charAt(0)}</span>;
}

function EditionStage({ offer, jersey }: { offer: EditionOffer; jersey: string }) {
  return (
    <div className="relative w-[204px] overflow-hidden">
      <FootballerCard face={{ ...offer.footballer, jersey }} design={editionDesign(offer.look)} />
    </div>
  );
}

function EmoteStage({ pack }: { pack: EmotePack }) {
  return (
    <ul className="grid grid-cols-3 gap-x-8 gap-y-5 text-center">
      {EMOTE_PACKS[pack].map((e) => (
        <li key={e.id}>
          <span className="block text-[44px] leading-none" aria-hidden>{e.glyph}</span>
          <span className="mt-1.5 block text-micro text-text-secondary">{e.label}</span>
        </li>
      ))}
    </ul>
  );
}

function Thumb({ item, face, name, offer }: { item: GemItem; face: CardFace; name: string; offer?: EditionOffer }) {
  const id = idOf(item.key);
  if (item.kind === "effect") return <span className="w-[54px]"><GemCard face={face} effect={id} still /></span>;
  if (item.kind === "frame") return <Frame frame={id} still><Initial name={name} className="h-14 w-14 text-heading" /></Frame>;
  if (item.kind === "name") return <span className="font-display text-title font-extrabold"><NameStyle style={id}>{item.name}</NameStyle></span>;
  if (item.kind === "celebration") return <span className="gem-still relative block h-[76px] w-[62px] overflow-hidden rounded-[var(--radius-sm)]"><CelebrationScene id={id} winner={name} line="" small /></span>;
  if (item.kind === "emotes") return <span className="text-[30px] leading-9">{EMOTE_PACKS[item.key as EmotePack].slice(0, 2).map((e) => e.glyph).join("")}</span>;
  if (item.kind === "edition")
    return offer ? <span className="w-[60px]"><FootballerCard small face={{ ...offer.footballer, jersey: face.jersey }} design={editionDesign(offer.look)} /></span> : null;
  return item.key.startsWith("jersey:") ? (
    <span className="w-[72px]"><Jersey id={id} number={face.shirtNumber} /></span>
  ) : (
    <svg viewBox="0 0 24 24" className="w-12" aria-hidden><path d={LOGO_PATHS[id]} fill="currentColor" fillRule="evenodd" /></svg>
  );
}

const solid = "pressable flex h-12 w-full items-center justify-center gap-1.5 rounded-full bg-accent text-body font-semibold text-on-accent disabled:opacity-60";
const line = "pressable grid h-12 w-full place-items-center rounded-full border border-hairline-strong text-body font-semibold disabled:opacity-60";
const off = "grid h-12 w-full place-items-center rounded-full bg-surface-raised text-body font-semibold text-text-secondary";

/** The one button that makes sense for the chosen item right now. */
function Action(p: {
  item: GemItem;
  shop: GemShopData | null;
  signedOut: boolean;
  owned: boolean;
  worn: boolean;
  soldOut: boolean;
  /** Days until it is in the daily shop; 0 is today. */
  wait: number;
  /** The footballer missing from the player's team. */
  needs: string | null;
  noCard: boolean;
  sure: boolean;
  busy: boolean;
  ask: () => void;
  buy: () => void;
  wear: (on: boolean) => void;
}) {
  if (p.signedOut) return <Link href="/signup" className={solid}>Create an account to get gems</Link>;
  if (!p.shop) return <span className={off}>Opening the shop…</span>;
  if (p.owned) {
    if (p.item.kind === "emotes") return <Link href="/community" className={line}>Yours. Use it in any chat</Link>;
    if (p.item.kind === "edition") return <Link href="/team" className={line}>Yours. See it in your team</Link>;
    if (p.item.kind === "kit" && p.noCard) return <Link href="/card" className={line}>Create your card to wear it</Link>;
    if (p.worn) return p.item.kind === "kit" ? <Link href="/card" className={line}>You&apos;re wearing it</Link> : <button type="button" disabled={p.busy} onClick={() => p.wear(false)} className={line}>Take it off</button>;
    return <button type="button" disabled={p.busy} onClick={() => p.wear(true)} className={solid}>{p.item.kind === "celebration" ? "Use this celebration" : "Wear it"}</button>;
  }
  if (p.soldOut) return <span className={off}>Sold out</span>;
  if (p.wait > 0) return <span className={off}>{p.wait === 1 ? "Back in the shop tomorrow" : `Back in the shop in ${p.wait} days`}</span>;
  if (p.needs) return <Link href="/team" className={line}>Get {p.needs} in your team first</Link>;
  if (p.noCard) return <Link href="/card" className={line}>Create your player card first</Link>;
  const short = p.item.price - p.shop.gems;
  if (short > 0) return <span className={off}>You need {short.toLocaleString("en-GB")} more gems</span>;
  return (
    <button type="button" disabled={p.busy} onClick={p.sure ? p.buy : p.ask} className={solid}>
      {p.busy ? "One moment…" : (
        <>
          {p.sure ? "Yes, spend" : "Buy for"} <GemPrice value={p.item.price} size={15} /> <span className="font-medium opacity-65">({euros(p.item.price)})</span>
        </>
      )}
    </button>
  );
}
