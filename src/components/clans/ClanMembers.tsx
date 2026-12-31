"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { InviteBanner } from "@/components/invite/InviteBanner";
import { answerRequest, deleteClan, inviteToClan, leaveClan, removeMember, setNotice, setRole, type ClanMember, type ClanView } from "@/app/actions/clans";
import { inputClass } from "@/components/AuthForm";
import { Icon } from "@/components/icons";
import { PlayerName } from "@/components/gems/Player";
import { Avatar } from "@/components/social/FriendsPanel";
import { bestBettor } from "@/lib/clans/lineup";
import { isLeader, NOTICE_MAX, ROLE_NAMES } from "@/lib/clans/rules";
import { ClanForm } from "./ClanForm";
import { Sheet } from "./Sheet";
import { CaptainMark, ConfirmButton, CrownMark, ErrorLine, lineButton, SectionLabel, smallLine, smallSolid, solidButton } from "./ui";

type Result = { ok: boolean; error?: string };
const RANK = { owner: 0, coleader: 1, member: 2 };

export function ClanMembers({ clan, onChange }: { clan: ClanView; onChange: () => Promise<void> }) {
  const router = useRouter();
  const [sheet, setSheet] = useState<"edit" | "notice" | ClanMember | null>(null);
  const [name, setName] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const leader = isLeader(clan.role);
  const owner = clan.role === "owner";
  const best = bestBettor(clan.members);
  const members = [...clan.members].sort((a, b) => RANK[a.role] - RANK[b.role] || b.won - a.won || a.username.localeCompare(b.username));

  /** Runs an action, then refreshes the clan. Returns whether it worked. */
  const run = async (action: () => Promise<Result>) => {
    setBusy(true);
    setError(null);
    setNote(null);
    const r = await action().catch((): Result => ({ ok: false, error: "Something went wrong. Try again." }));
    if (!r.ok) setError(r.error ?? null);
    await onChange();
    setBusy(false);
    return r.ok;
  };
  const leaveTo = async (action: () => Promise<Result>) => {
    const r = await action().catch((): Result => ({ ok: false, error: "Something went wrong. Try again." }));
    if (r.ok) router.push("/community?tab=clans");
    else setError(r.error ?? null);
  };
  const can = (m: ClanMember) => !m.me && (owner || (clan.role === "coleader" && m.role === "member"));
  const link = () => `${window.location.origin}/community/clans/${clan.id}`;

  return (
    <div className="space-y-7 pt-5">
      <section>
        <div className="flex items-baseline justify-between text-caption">
          <span className="font-semibold">Clan goal this week</span>
          <span className="tabular text-text-secondary">{Math.min(clan.goal.done, clan.goal.target)} of {clan.goal.target} bets won</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-raised">
          <div className="h-full rounded-full bg-text transition-[width] duration-500" style={{ width: `${Math.min(100, (100 * clan.goal.done) / clan.goal.target)}%` }} />
        </div>
        <p className="mt-2 text-micro text-text-tertiary">
          Reach it together for 100 clan XP. Level {clan.level.level}: {clan.level.into} of {clan.level.need} XP. New levels unlock crest shapes and symbols.
        </p>
      </section>

      {clan.requests.length > 0 && (
        <section>
          <SectionLabel>Want to join</SectionLabel>
          <ul className="divide-y divide-hairline">
            {clan.requests.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-3">
                <Avatar name={r.username} size={36} />
                <span className="min-w-0 flex-1 truncate text-body font-medium">{r.username}</span>
                <button type="button" disabled={busy} onClick={() => run(() => answerRequest(clan.id, r.id, false))} className={smallLine}>Decline</button>
                <button type="button" disabled={busy} onClick={() => run(() => answerRequest(clan.id, r.id, true))} className={smallSolid}>Accept</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {leader && (
        <section>
          <SectionLabel>Invite players</SectionLabel>
          <form
            className="mt-2 flex items-center gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              const who = name.trim().replace(/^@/, "").toLowerCase();
              if (!who) return;
              let joined = false;
              const ok = await run(async () => {
                const r = await inviteToClan(clan.id, who);
                joined = r.ok && r.value === "joined";
                return r;
              });
              if (ok) {
                setName("");
                setNote(joined ? `${who} is in the clan.` : `Invite sent to ${who}.`);
              }
            }}
          >
            <input className={inputClass} placeholder="@username" aria-label="Username to invite" autoCapitalize="none" spellCheck={false} value={name} onChange={(e) => setName(e.target.value)} />
            <button type="submit" disabled={busy} className="pressable h-12 shrink-0 rounded-full bg-accent px-5 text-body font-semibold text-on-accent disabled:opacity-50">Invite</button>
          </form>
        </section>
      )}
      <button
        type="button"
        onClick={async () => {
          if (navigator.share) return void navigator.share({ title: `Join ${clan.name} on Futero`, url: link() }).catch(() => {});
          await navigator.clipboard.writeText(link());
          setNote("Clan link copied.");
        }}
        className={lineButton}
      >
        Share clan link
      </button>
      {note && <p className="text-center text-caption text-text-secondary" role="status">{note}</p>}
      {typeof sheet !== "object" || sheet === null ? <ErrorLine>{error}</ErrorLine> : null}

      <InviteBanner title="Grow your clan">Bring friends who aren&apos;t on Futero yet</InviteBanner>

      <section>
        <SectionLabel>Members</SectionLabel>
        <ul className="divide-y divide-hairline">
          {members.map((m) => (
            <li key={m.id} className="flex items-center gap-3 py-3">
              <Avatar name={m.username} size={40} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-body font-semibold">
                  <span className="truncate"><PlayerName name={m.username} /></span>
                  {m.role === "owner" && <CaptainMark />}
                  {m === best && <CrownMark />}
                  {m.club && <span className="shrink-0 rounded-full border border-hairline-strong px-1.5 text-[10px] leading-4 font-semibold text-text-secondary">Club</span>}
                </span>
                <span className="tabular text-caption text-text-secondary">
                  {m.role !== "member" && `${ROLE_NAMES[m.role]}, `}{m.won} of {m.placed} bets won this month
                </span>
              </span>
              {can(m) && (
                <button type="button" aria-label={`Options for ${m.username}`} onClick={() => { setError(null); setSheet(m); }} className="pressable grid h-10 w-10 place-items-center text-text-secondary">
                  <Icon name="more" size={20} />
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <div className="space-y-3">
        {leader && <button type="button" onClick={() => setSheet("notice")} className={lineButton}>Edit clan notice</button>}
        {owner && <button type="button" onClick={() => setSheet("edit")} className={lineButton}>Edit clan</button>}
        {owner ? (
          <ConfirmButton label="Delete clan" confirm="Delete for everyone? Tap again" onConfirm={() => leaveTo(() => deleteClan(clan.id))} className={lineButton} />
        ) : (
          <ConfirmButton label="Leave clan" confirm="Leave the clan? Tap again" onConfirm={() => leaveTo(() => leaveClan(clan.id))} className={lineButton} />
        )}
      </div>

      {sheet === "edit" && (
        <Sheet title="Edit clan" onClose={() => setSheet(null)}>
          {clan.club ? (
            <ClanForm clanId={clan.id} level={clan.level.level} submit="Save" initial={{ name: clan.name, motto: clan.motto, shape: clan.shape, symbol: clan.symbol, colour: clan.colour, country: clan.country, joinMode: clan.joinMode }} onSaved={() => { setSheet(null); void onChange(); }} />
          ) : (
            <p className="mt-2 pb-6 text-body text-text-secondary">The name and crest are locked while your Futero Club is off. The clan and its members stay. You can turn Club on from your profile, or hand the clan to another Club member.</p>
          )}
        </Sheet>
      )}
      {sheet === "notice" && <NoticeSheet clan={clan} onClose={() => setSheet(null)} onSaved={onChange} />}
      {sheet && typeof sheet === "object" && (
        <Sheet title={sheet.username} onClose={() => setSheet(null)}>
          <div className="mt-4 space-y-3 pb-2">
            {owner && (
              <button type="button" disabled={busy} onClick={async () => (await run(() => setRole(clan.id, sheet.id, sheet.role === "member" ? "coleader" : "member"))) && setSheet(null)} className={lineButton}>
                {sheet.role === "member" ? "Make co-leader" : "Make member"}
              </button>
            )}
            {owner && <ConfirmButton label="Hand over the clan" confirm="Make them the leader? Tap again" onConfirm={async () => (await run(() => setRole(clan.id, sheet.id, "owner"))) && setSheet(null)} className={lineButton} />}
            <ConfirmButton label="Remove from clan" confirm="Remove them? Tap again" onConfirm={async () => (await run(() => removeMember(clan.id, sheet.id))) && setSheet(null)} className={lineButton} />
            <ErrorLine>{error}</ErrorLine>
          </div>
        </Sheet>
      )}
    </div>
  );
}

function NoticeSheet({ clan, onClose, onSaved }: { clan: ClanView; onClose: () => void; onSaved: () => Promise<void> }) {
  const [text, setText] = useState(clan.notice);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Sheet title="Clan notice" onClose={onClose}>
      <p className="mt-1 text-caption text-text-secondary">Shown at the top of the chat. Leave it empty to remove it.</p>
      <textarea className={`${inputClass} mt-4 h-28 py-3`} aria-label="Clan notice" value={text} maxLength={NOTICE_MAX} onChange={(e) => setText(e.target.value)} />
      <ErrorLine>{error}</ErrorLine>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          const r = await setNotice(clan.id, text).catch(() => ({ ok: false as const, error: "Something went wrong. Try again." }));
          setBusy(false);
          if (!r.ok) return setError(r.error);
          onClose();
          void onSaved();
        }}
        className={`${solidButton} mt-4`}
      >
        Save
      </button>
    </Sheet>
  );
}
