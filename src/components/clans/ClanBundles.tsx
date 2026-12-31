"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { buyBundle, dressClan, loadBundleShop, type BundleClan, type BundleShop } from "@/app/actions/clan-ground";
import { Jersey } from "@/components/card/Jersey";
import { GemPrice } from "@/components/gems/GemMark";
import { clanJerseyId } from "@/lib/card/shop";
import { BUNDLE_PRICE, BUNDLES } from "@/lib/clans/ground";
import { isLeader } from "@/lib/clans/rules";
import { euros } from "@/lib/gems/catalog";
import { useStore } from "@/state/store";

const solid = "pressable flex h-12 w-full items-center justify-center gap-1.5 rounded-full bg-accent text-body font-semibold text-on-accent disabled:opacity-60";
const line = "pressable grid h-12 w-full place-items-center rounded-full border border-hairline-strong text-body font-semibold disabled:opacity-60";
const off = "grid h-12 w-full place-items-center rounded-full bg-surface-raised px-4 text-center text-body font-semibold text-text-secondary";

/** The gem shop's clan aisle: one player pays, the whole clan wears it. */
export function ClanBundles({ onSpent }: { onSpent: () => Promise<void> }) {
  const { mode } = useStore();
  const [shop, setShop] = useState<BundleShop | null>(null);
  const [failed, setFailed] = useState(false);
  const [clanId, setClanId] = useState<string | null>(null);
  const [picked, setPicked] = useState<string>(BUNDLES[0].id);
  const [named, setNamed] = useState(true);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);

  const reload = useCallback(async () => {
    setShop(await loadBundleShop());
    setFailed(false);
  }, []);
  useEffect(() => {
    if (mode !== "account") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the clans once the player is known
    reload().catch(() => setFailed(true));
  }, [mode, reload]);

  const bundle = BUNDLES.find((b) => b.id === picked) ?? BUNDLES[0];
  const clan = shop?.clans.find((c) => c.id === clanId) ?? shop?.clans[0];
  const gift = clan?.gifts.find((g) => g.bundle === bundle.id);
  const shown = !!clan && clan.jersey === bundle.id && clan.banner === bundle.id;
  const reset = () => {
    setSure(false);
    setNote(null);
  };

  async function run(work: () => Promise<{ ok: true; value: unknown } | { ok: false; error: string }>, done: string) {
    setBusy(true);
    setNote(null);
    const r = await work().catch(() => ({ ok: false as const, error: "We couldn't reach the server. Check your connection and try again." }));
    setSure(false);
    await Promise.all([reload(), onSpent()]).catch(() => {});
    setNote(r.ok ? { text: done } : { text: r.error, bad: true });
    setBusy(false);
  }

  function action(c: BundleClan) {
    if (gift) {
      if (shown) return <Link href={`/community/clans/${c.id}`} className={line}>{c.name} wears it</Link>;
      if (!isLeader(c.role)) return <span className={off}>{c.name} has it. A leader can put it on</span>;
      return (
        <button type="button" disabled={busy} onClick={() => void run(() => dressClan(c.id, { banner: bundle.id, jersey: bundle.id, colour: c.colour }), `${c.name} wears ${bundle.name} now.`)} className={solid}>
          {busy ? "One moment…" : `Put it on for ${c.name}`}
        </button>
      );
    }
    const short = BUNDLE_PRICE - (shop?.gems ?? 0);
    if (short > 0) return <span className={off}>You need {short.toLocaleString("en-GB")} more gems</span>;
    return (
      <button type="button" disabled={busy} onClick={() => (sure ? void run(() => buyBundle(c.id, bundle.id, named), `${bundle.name} belongs to ${c.name} now.`) : setSure(true))} className={solid}>
        {busy ? "One moment…" : <>{sure ? "Yes, give it for" : `Give it to ${c.name} for`} <GemPrice value={BUNDLE_PRICE} size={15} /></>}
      </button>
    );
  }

  return (
    <div className="animate-rise">
      <div className="mt-5 flex flex-col items-center">
        <div className="w-[210px]"><Jersey id={clanJerseyId(bundle.id, "")} name={clan?.name.slice(0, 12) ?? "Your clan"} number={10} /></div>
        {/* eslint-disable-next-line @next/next/no-img-element -- small fixed artwork */}
        <img src={`/banners/${bundle.id}.webp`} alt="" className="mt-4 block w-[210px]" />
      </div>
      <div className="mt-4 text-center">
        <h2 className="text-title font-semibold">{bundle.name} clan bundle</h2>
        <p className="mx-auto mt-0.5 max-w-[340px] text-caption text-text-secondary">A jersey for every member&apos;s card in the clan team, and a banner for your ground.</p>
        <p className="tabular mt-1 text-caption font-semibold">
          {gift ? (gift.from ? `Gift from ${gift.from}` : "Gift from a member") : <><GemPrice value={BUNDLE_PRICE} size={12} /> · {euros(BUNDLE_PRICE)}, paid once for the whole clan</>}
        </p>
      </div>

      {shop && shop.clans.length > 1 && (
        <div className="mt-4">
          <label htmlFor="bundle-clan" className="text-caption font-semibold text-text-secondary">For which clan?</label>
          <select id="bundle-clan" value={clan?.id} onChange={(e) => { setClanId(e.target.value); reset(); }} className="mt-1 h-11 w-full rounded-[var(--radius-sm)] border border-hairline bg-bg px-3 text-body font-semibold">
            {shop.clans.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      )}
      {clan && !gift && (
        <div className="mt-4 border-y border-hairline py-3">
          <p className="text-caption text-text-secondary">The bundle belongs to the clan, not to you. It stays if you leave, and new members get it too. The clan&apos;s leaders choose when to wear it.</p>
          <label className="mt-2 flex min-h-11 items-center justify-between gap-4">
            <span className="text-body font-semibold">Show my name as the giver</span>
            <input type="checkbox" role="switch" checked={named} onChange={(e) => { setNamed(e.target.checked); reset(); }} className="h-6 w-6 shrink-0 accent-white" />
          </label>
        </div>
      )}

      <div className="mt-4">
        {mode === "practice" ? (
          <Link href="/signup" className={solid}>Create an account to get gems</Link>
        ) : failed ? (
          <button type="button" onClick={() => void reload().catch(() => setFailed(true))} className={line}>We couldn&apos;t load your clans. Try again</button>
        ) : !shop ? (
          <span className={off}>Loading your clans…</span>
        ) : clan ? (
          action(clan)
        ) : (
          <Link href="/community?tab=clans" className={solid}>Join a clan first</Link>
        )}
        <p className={`mt-2 min-h-[18px] text-center text-caption ${note?.bad ? "text-loss" : "text-text-secondary"}`} role={note?.bad ? "alert" : "status"}>
          {note?.text ?? (sure && clan ? `Tap again to pay. The whole of ${clan.name} gets it.` : "")}
        </p>
      </div>

      <ul className="mt-3 grid grid-cols-2 gap-2.5">
        {BUNDLES.map((b) => (
          <li key={b.id}>
            <button type="button" aria-pressed={b.id === bundle.id} onClick={() => { setPicked(b.id); reset(); window.scrollTo({ top: 0 }); }} className={`pressable flex w-full flex-col items-center gap-1 rounded-[var(--radius-md)] bg-surface px-2 pt-3 pb-2.5 ${b.id === bundle.id ? "ring-2 ring-text ring-inset" : ""}`}>
              <span className="w-[84px]"><Jersey id={clanJerseyId(b.id, "")} /></span>
              <span className="mt-1 text-caption font-semibold">{b.name}</span>
              <span className="text-micro text-text-secondary">
                {clan?.gifts.some((g) => g.bundle === b.id) ? "Your clan has it" : <><GemPrice value={BUNDLE_PRICE} size={11} className="font-semibold text-text" /> · {euros(BUNDLE_PRICE)}</>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
