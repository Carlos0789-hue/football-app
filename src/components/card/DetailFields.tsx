"use client";

import { Field, inputClass } from "@/components/AuthForm";
import { SHIRT_NAME_MAX, TEAM_NAME_MAX, type CardDetails } from "@/lib/card/details";

export interface DetailInput {
  shirtName: string;
  shirtNumber: string;
  teamName: string;
}

export function toDetails(i: DetailInput): CardDetails {
  return { shirtName: i.shirtName, shirtNumber: i.shirtNumber === "" ? NaN : Number(i.shirtNumber), teamName: i.teamName };
}

export function DetailFields({ value, onChange }: { value: DetailInput; onChange: (v: DetailInput) => void }) {
  const set = (patch: Partial<DetailInput>) => onChange({ ...value, ...patch });
  return (
    <>
      <div className="grid grid-cols-[1fr_96px] gap-3">
        <Field label="Name on your shirt">
          <input className={inputClass} value={value.shirtName} maxLength={SHIRT_NAME_MAX} autoComplete="off" onChange={(e) => set({ shirtName: e.target.value })} />
        </Field>
        <Field label="Number">
          <input className={inputClass} value={value.shirtNumber} inputMode="numeric" maxLength={2} autoComplete="off" onChange={(e) => set({ shirtNumber: e.target.value.replace(/\D/g, "").slice(0, 2) })} />
        </Field>
      </div>
      <Field label="Team name">
        <input className={inputClass} value={value.teamName} maxLength={TEAM_NAME_MAX} autoComplete="off" onChange={(e) => set({ teamName: e.target.value })} />
      </Field>
    </>
  );
}
