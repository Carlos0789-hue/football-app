"use client";

import { useState } from "react";
import { saveClan, type ClanForm as FormValue } from "@/app/actions/clans";
import { Field, inputClass, PrimaryButton } from "@/components/AuthForm";
import { CREST_COLOURS, SHAPES, SYMBOLS } from "@/lib/clans/crest";
import { MOTTO_MAX } from "@/lib/clans/rules";
import { countryList } from "@/lib/countries";
import { Crest } from "./Crest";
import { ErrorLine } from "./ui";

const START: FormValue = { name: "", motto: "", shape: "shield", symbol: "star", colour: "white", country: null, joinMode: "open" };

/** Name, crest and rules of a new or existing clan. */
export function ClanForm({ clanId, initial = START, level, submit, onSaved }: { clanId?: string; initial?: FormValue; level: number; submit: string; onSaved: (id: string) => void }) {
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [countries] = useState(countryList);
  const set = (part: Partial<FormValue>) => {
    setV((x) => ({ ...x, ...part }));
    setError(null);
  };

  return (
    <form
      className="mt-4 space-y-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const r = await saveClan(v, clanId).catch(() => ({ ok: false as const, error: "Something went wrong. Try again." }));
        if (r.ok) return onSaved(r.value);
        setBusy(false);
        setError(r.error);
      }}
    >
      <div className="flex justify-center"><Crest look={v} size={96} /></div>
      <Choices label="Shape" parts={SHAPES} level={level} value={v.shape} onPick={(shape) => set({ shape })} draw={(shape) => <Crest look={{ ...v, shape }} size={36} />} />
      <Choices label="Symbol" parts={SYMBOLS} level={level} value={v.symbol} onPick={(symbol) => set({ symbol })} draw={(symbol) => <Crest look={{ ...v, symbol }} size={36} />} />
      <Choices label="Colour" parts={CREST_COLOURS} level={level} value={v.colour} onPick={(colour) => set({ colour })} draw={(colour) => <Crest look={{ ...v, colour }} size={36} />} />
      <Field label="Clan name">
        <input className={inputClass} value={v.name} maxLength={24} onChange={(e) => set({ name: e.target.value })} />
      </Field>
      <Field label="Motto (optional)">
        <input className={inputClass} value={v.motto} maxLength={MOTTO_MAX} onChange={(e) => set({ motto: e.target.value })} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Country">
          <select className={inputClass} value={v.country ?? ""} onChange={(e) => set({ country: e.target.value || null })}>
            <option value="">Worldwide</option>
            {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Who can join">
          <select className={inputClass} value={v.joinMode} onChange={(e) => set({ joinMode: e.target.value === "request" ? "request" : "open" })}>
            <option value="open">Everyone</option>
            <option value="request">After approval</option>
          </select>
        </Field>
      </div>
      <ErrorLine>{error}</ErrorLine>
      <PrimaryButton busy={busy}>{submit}</PrimaryButton>
    </form>
  );
}

function Choices({ label, parts, level, value, onPick, draw }: { label: string; parts: { id: string; name: string; level?: number }[]; level: number; value: string; onPick: (id: string) => void; draw: (id: string) => React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-caption font-medium text-text-secondary">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {parts.map((p) => {
          const locked = (p.level ?? 1) > level;
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={value === p.id}
              aria-label={locked ? `${p.name}, from clan level ${p.level}` : p.name}
              disabled={locked}
              onClick={() => onPick(p.id)}
              className={`pressable relative grid h-13 w-13 place-items-center rounded-[var(--radius-sm)] border ${value === p.id ? "border-text" : "border-hairline"}`}
            >
              <span className={locked ? "opacity-30" : ""}>{draw(p.id)}</span>
              {locked && <span className="absolute inset-x-0 bottom-0.5 text-center text-[10px] font-semibold text-text">Lvl {p.level}</span>}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
