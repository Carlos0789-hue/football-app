"use client";

import Link from "next/link";
import { useState } from "react";
import { chipIn, dressClan, takeBack, type ClanGround as Ground } from "@/app/actions/clan-ground";
import type { ClanView } from "@/app/actions/clans";
import { Jersey } from "@/components/card/Jersey";
import { GemMark, GemPrice } from "@/components/gems/GemMark";
import { Icon } from "@/components/icons";
import { CLAN_COLOURS, clanJerseyId } from "@/lib/card/shop";
import { BANNERS, BUNDLES, CHIPS, CLAN_JERSEYS, isBundle, STAGES, type ClanItem } from "@/lib/clans/ground";
import { isLeader } from "@/lib/clans/rules";
import { euros } from "@/lib/gems/catalog";
import { Sheet } from "./Sheet";
import { BannerArt, Stadium } from "./Stadium";
import { ErrorLine, lineButton, SectionLabel, smallLine, smallSolid, solidButton } from "./ui";

const id = (i: ClanItem) => i.key.slice(i.key.indexOf(":") + 1);

/** The ground at the top of a clan's page. Members open it to chip in. */
export function ClanGround({ clan, ground, onChange }: { clan: ClanView; ground: Ground; onChange: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const next = STAGES[ground.stage];
  const at = next ? ground.items[next.key] : undefined;
  const label = `${clan.name}'s ground: ${ground.stage ? STAGES[ground.stage - 1].name : "a park pitch"}`;
  const picture = <Stadium stage={ground.stage} banner={ground.banner} crest={clan} label={label} />;
  if (!clan.role) return <div className="-mx-5">{picture}</div>;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="-mx-5 block w-[calc(100%+2.5rem)] text-left">
        {picture}
        <span className="flex items-center gap-3 border-b border-hairline px-5 py-3">
          <span className="min-w-0 flex-1">
            <span className="block text-caption font-semibold">{next ? `Next: ${next.name}` : "Your ground is complete"}</span>
            {next && (
              <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-raised">
                <span className="block h-full rounded-full bg-text transition-[width] duration-500" style={{ width: `${(100 * (at?.paid ?? 0)) / (at?.price ?? next.price)}%` }} />
              </span>
            )}
          </span>
          <span className="shrink-0 text-caption font-semibold text-text-secondary">Clan ground</span>
          <Icon name="chevronRight" size={16} className="-ml-2 text-text-tertiary" />
        </span>
      </button>
      {open && <GroundSheet clan={clan} ground={ground} onChange={onChange} onClose={() => setOpen(false)} />}
    </>
  );
}

function GroundSheet({ clan, ground, onChange, onClose }: { clan: ClanView; ground: Ground; onChange: () => Promise<void>; onClose: () => void }) {
  const [item, setItem] = useState<ClanItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const leader = isLeader(clan.role);

  async function run(work: () => Promise<{ ok: true; value: unknown } | { ok: false; error: string }>, done?: (value: unknown) => string) {
    setBusy(true);
    setError(null);
    setNote(null);
    const r = await work().catch(() => ({ ok: false as const, error: "We couldn't reach the server. Try again." }));
    if (r.ok) setNote(done?.(r.value) ?? null);
    else setError(r.error);
    await onChange();
    setBusy(false);
    return r.ok;
  }
  const dress = (look: Partial<{ banner: string | null; jersey: string | null; colour: string }>) => run(() => dressClan(clan.id, { banner: ground.banner, jersey: ground.jersey, colour: ground.colour, ...look }));

  const row = (i: ClanItem, picture: React.ReactNode, locked = false) => {
    const g = ground.items[i.key];
    const shown = i.kind === "banner" ? ground.banner === id(i) : i.kind === "jersey" ? ground.jersey === id(i) : false;
    return (
      <li key={i.key} className="flex items-center gap-3 py-3">
        <span className="grid h-12 w-16 shrink-0 place-items-center overflow-hidden rounded-[var(--radius-sm)]">{picture}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-body font-semibold">{i.name}</span>
          <span className="block truncate text-caption text-text-secondary">
            {g?.done ? `Paid for by ${g.by.slice(0, 3).join(", ")}${g.by.length > 3 ? ` and ${g.by.length - 3} more` : ""}` : locked ? "After the stage before" : (
              <>
                <GemPrice value={g?.paid ?? 0} size={11} /> of {(g?.price ?? i.price).toLocaleString("en-GB")}
              </>
            )}
          </span>
          {!g?.done && !locked && (
            <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-surface-raised">
              <span className="block h-full bg-text" style={{ width: `${(100 * (g?.paid ?? 0)) / (g?.price ?? i.price)}%` }} />
            </span>
          )}
        </span>
        {g?.done ? (
          i.kind === "stadium" ? (
            <Icon name="check" size={20} className="text-text-secondary" />
          ) : leader ? (
            <button type="button" disabled={busy} onClick={() => void dress({ [i.kind]: shown ? null : id(i) })} className={shown ? smallLine : smallSolid}>{shown ? "Take down" : "Use"}</button>
          ) : (
            shown && <span className="text-caption font-semibold">In use</span>
          )
        ) : locked ? (
          <Icon name="lock" size={18} className="text-text-tertiary" />
        ) : (
          <button type="button" onClick={() => { setError(null); setNote(null); setItem(i); }} className={smallSolid}>Chip in</button>
        )}
      </li>
    );
  };

  return (
    <Sheet title={item ? item.name : "Clan ground"} onClose={onClose}>
      {item ? (
        <ChipIn
          item={item}
          ground={ground}
          busy={busy}
          back={() => setItem(null)}
          pay={async (n) => {
            const ok = await run(() => chipIn(clan.id, item.key, n), (done) => (done ? `${item.name} is finished!` : "Thanks for chipping in."));
            if (ok) setItem(null);
          }}
          undo={async () => {
            if (await run(() => takeBack(clan.id, item.key), (n) => `${(n as number).toLocaleString("en-GB")} gems are back in your wallet.`)) setItem(null);
          }}
        />
      ) : (
        <>
          <p className="mt-1 flex items-center justify-between gap-3 text-caption text-text-secondary">
            Everybody can chip in. Looks only, no advantage.
            <span className="tabular inline-flex items-center gap-1 text-body font-semibold text-text"><GemMark size={14} /> {ground.gems.toLocaleString("en-GB")}</span>
          </p>
          {note && <p className="mt-3 text-caption font-semibold" role="status">{note}</p>}
          <div className="mt-5 space-y-6 pb-2">
            <section>
              <SectionLabel>Clan bundles</SectionLabel>
              <ul className="divide-y divide-hairline">
                {ground.gifts.flatMap((g) => {
                  const b = BUNDLES.find((x) => x.id === g.bundle);
                  const on = ground.jersey === g.bundle && ground.banner === g.bundle;
                  return b ? [
                    <li key={b.id} className="flex items-center gap-3 py-3">
                      <span className="w-12 shrink-0"><Jersey id={clanJerseyId(b.id, "")} small /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-body font-semibold">{b.name}</span>
                        <span className="block truncate text-caption text-text-secondary">Gift from {g.from ?? "a member"}</span>
                      </span>
                      {leader ? (
                        <button type="button" disabled={busy} onClick={() => void dress(on ? { jersey: null, banner: null } : { jersey: b.id, banner: b.id })} className={on ? smallLine : smallSolid}>{on ? "Take down" : "Use"}</button>
                      ) : (
                        on && <span className="text-caption font-semibold">In use</span>
                      )}
                    </li>,
                  ] : [];
                })}
                <li>
                  <Link href="/shop?tab=clan" className="flex items-center gap-3 py-3">
                    <span className="min-w-0 flex-1">
                      <span className="block text-body font-semibold">Give your clan a bundle</span>
                      <span className="block text-caption text-text-secondary">One pays, everybody wears it</span>
                    </span>
                    <Icon name="chevronRight" size={18} className="text-text-tertiary" />
                  </Link>
                </li>
              </ul>
            </section>
            <section>
              <SectionLabel>Stadium</SectionLabel>
              <ul className="divide-y divide-hairline">
                {STAGES.map((s, i) => row(s, <Stadium stage={i + 1} banner={null} crest={clan} label="" />, i > ground.stage))}
              </ul>
            </section>
            <section>
              <SectionLabel>Banner</SectionLabel>
              <ul className="divide-y divide-hairline">
                {BANNERS.map((b) => row(b, <BannerArt id={id(b)} crest={clan} />))}
              </ul>
            </section>
            <section>
              <SectionLabel>Clan jersey</SectionLabel>
              <p className="text-caption text-text-secondary">Every member&apos;s card wears it in the clan team.</p>
              {ground.jersey && !isBundle(ground.jersey) && leader && (
                <div className="mt-2 flex gap-2" role="group" aria-label="Jersey colour">
                  {CLAN_COLOURS.map((c) => (
                    <button key={c.id} type="button" disabled={busy} aria-label={c.name} aria-pressed={c.id === ground.colour} onClick={() => void dress({ colour: c.id })} className={`h-10 w-10 rounded-full border ${c.id === ground.colour ? "border-text ring-2 ring-text ring-offset-2 ring-offset-surface" : "border-hairline-strong"}`} style={{ background: `linear-gradient(135deg, ${c.main} 60%, ${c.trim} 60%)` }} />
                  ))}
                </div>
              )}
              <ul className="divide-y divide-hairline">
                {CLAN_JERSEYS.map((j) => row(j, <span className="w-12"><Jersey id={clanJerseyId(id(j), ground.colour)} small /></span>))}
              </ul>
            </section>
          </div>
        </>
      )}
      <ErrorLine>{error}</ErrorLine>
    </Sheet>
  );
}

function ChipIn({ item, ground, busy, back, pay, undo }: { item: ClanItem; ground: Ground; busy: boolean; back: () => void; pay: (n: number) => Promise<void>; undo: () => Promise<void> }) {
  const g = ground.items[item.key];
  const price = g?.price ?? item.price;
  const left = price - (g?.paid ?? 0);
  const most = Math.min(left, ground.gems);
  const choices = [...new Set([...CHIPS.filter((c) => c < left), left])].filter((c) => c >= 10 || c === left);
  const [amount, setAmount] = useState(Math.min(100, left));
  const [sure, setSure] = useState(false);
  // The last few gems may be less than the minimum; the server takes only what is missing.
  const send = Math.max(10, amount);
  return (
    <div className="pt-2 pb-2">
      <p className="tabular text-caption text-text-secondary">{left.toLocaleString("en-GB")} of {price.toLocaleString("en-GB")} gems still missing. You have {ground.gems.toLocaleString("en-GB")}.</p>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {choices.map((c) => (
          <button key={c} type="button" disabled={c > most} aria-pressed={amount === c} onClick={() => { setAmount(c); setSure(false); }} className={`pressable tabular h-12 rounded-[var(--radius-sm)] text-body font-semibold disabled:opacity-35 ${amount === c ? "border border-transparent bg-accent text-on-accent" : "border border-hairline-strong"}`}>
            {c === left ? `All ${c.toLocaleString("en-GB")}` : c}
          </button>
        ))}
      </div>
      <button type="button" disabled={busy || amount > most} onClick={() => (sure ? void pay(send) : setSure(true))} className={`${solidButton} mt-5 gap-1.5`}>
        {busy ? "One moment…" : amount > most ? "You don't have enough gems" : <>{sure ? "Yes, chip in" : "Chip in"} <GemPrice value={amount} size={15} /> <span className="font-medium opacity-65">({euros(amount)})</span></>}
      </button>
      <p className="mt-2 text-center text-caption text-text-secondary">You can take your gems back until it&apos;s finished. After that it belongs to the clan.</p>
      {!!g?.mine && (
        <button type="button" disabled={busy} onClick={() => void undo()} className={`${lineButton} mt-4`}>Take back my {g.mine.toLocaleString("en-GB")} gems</button>
      )}
      <button type="button" onClick={back} className="mt-2 h-11 w-full text-body font-semibold text-text-secondary">Back</button>
      <p className="text-center text-micro text-text-tertiary"><Link href="/shop">Your own looks are in the gem shop</Link></p>
    </div>
  );
}
