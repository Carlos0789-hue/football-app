"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { GemMark } from "@/components/gems/GemMark";
import { PlayerFrame, PlayerName } from "@/components/gems/Player";
import { Icon } from "@/components/icons";
import { levelFor } from "@/lib/progress/levels";
import { ClubCard } from "@/components/clans/ClubCard";
import { PlayLimits } from "@/components/PlayLimits";
import { COUNTRIES } from "@/lib/countries";

interface MyProfile {
  username: string;
  display_name: string;
  xp: number;
  daily_stake_limit: number;
  country: string | null;
  created_at: string;
}

const INVITE_REWARD = 200;
const INVITE_CAP = 20;

export function ProfileView() {
  const router = useRouter();
  const [profile, setProfile] = useState<MyProfile | null | undefined>(undefined);
  const [invited, setInvited] = useState(0);
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- origin is only known in the browser
    setOrigin(window.location.origin);
    supabase.rpc("my_profile").then(({ data }) => setProfile((data as MyProfile[] | null)?.[0] ?? null));
    supabase
      .from("invite_rewards")
      .select("invitee", { count: "exact", head: true })
      .then(({ count }) => setInvited(count ?? 0));
  }, []);

  async function setCountry(country: string) {
    if (!profile) return;
    const value = country || null;
    setProfile({ ...profile, country: value });
    const supabase = createClient();
    const { data } = await supabase.auth.getUser();
    if (data.user) await supabase.from("profiles").update({ country: value }).eq("id", data.user.id);
  }

  const names = typeof Intl !== "undefined" && "DisplayNames" in Intl ? new Intl.DisplayNames(["en"], { type: "region" }) : null;
  const countryList = COUNTRIES.map((c) => ({ code: c, name: names?.of(c) ?? c })).sort((a, b) => a.name.localeCompare(b.name));

  if (profile === undefined) return <div className="h-40" />;
  if (profile === null)
    return (
      <div className="py-16 text-center">
        <p className="text-title font-semibold">You&apos;re not signed in</p>
        <Link href="/login" className="pressable mt-5 inline-grid h-11 place-items-center rounded-full bg-accent px-6 text-body font-semibold text-on-accent">
          Sign in
        </Link>
      </div>
    );

  return (
    <div className="animate-rise">
      <div className="flex items-center gap-4 py-6">
        <PlayerFrame name={profile.username}>
          <span className="grid h-16 w-16 place-items-center rounded-full border border-hairline-strong font-display text-heading font-bold uppercase">{profile.username.charAt(0)}</span>
        </PlayerFrame>
        <div>
          <p className="text-heading font-semibold"><PlayerName name={profile.username}>{profile.display_name}</PlayerName></p>
          <p className="text-caption text-text-secondary">@{profile.username} · joined {new Date(profile.created_at).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}</p>
        </div>
      </div>
      <Link href="/card" className="pressable mb-6 grid h-12 place-items-center rounded-full bg-accent font-semibold text-on-accent">
        Your player card
      </Link>
      <dl className="divide-y divide-hairline border-y border-hairline text-body">
        <div className="flex justify-between py-3.5">
          <dt className="text-text-secondary">Level</dt>
          <dd className="tabular font-semibold">{levelFor(profile.xp).level}</dd>
        </div>
        <div className="flex justify-between py-3.5">
          <dt className="text-text-secondary">Trophies</dt>
          <dd>
            <Link href="/trophies" className="-my-3.5 inline-flex items-center gap-1 py-3.5 font-semibold">
              Open cabinet <Icon name="chevronRight" size={16} />
            </Link>
          </dd>
        </div>
        <div className="flex justify-between py-3.5">
          <dt className="text-text-secondary">Gem shop</dt>
          <dd>
            <Link href="/shop" className="-my-3.5 inline-flex items-center gap-1.5 py-3.5 font-semibold">
              <GemMark size={15} /> Open <Icon name="chevronRight" size={16} className="-ml-0.5" />
            </Link>
          </dd>
        </div>
        <div className="flex items-center justify-between py-2.5">
          <label htmlFor="country" className="text-text-secondary">Country</label>
          <select id="country" value={profile.country ?? ""} onChange={(e) => setCountry(e.target.value)} className="h-9 max-w-[60%] rounded-[var(--radius-sm)] border border-hairline bg-transparent px-2 text-body font-semibold">
            <option value="">Not set</option>
            {countryList.map((c) => (
              <option key={c.code} value={c.code}>{c.name}</option>
            ))}
          </select>
        </div>
      </dl>

      <ClubCard />

      <PlayLimits />

      <section className="mt-8">
        <h2 className="text-title font-semibold">Invite friends</h2>
        <p className="mt-1 text-caption text-text-secondary">
          You get {INVITE_REWARD} coins for each friend who joins with your link and settles 5 bets in their first week. Up to {INVITE_CAP} friends.
        </p>
        <div className="mt-3 flex items-center gap-2">
          <code className="min-w-0 flex-1 truncate rounded-[var(--radius-sm)] border border-hairline px-3 py-2.5 text-caption">{origin}/signup?ref={profile.username}</code>
          <button
            type="button"
            onClick={async () => {
              const url = `${origin}/signup?ref=${profile.username}`;
              if (navigator.share) await navigator.share({ title: "Join me on Futero", url }).catch(() => {});
              else {
                await navigator.clipboard.writeText(url);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }
            }}
            className="pressable h-10 shrink-0 rounded-full bg-accent px-4 text-caption font-semibold text-on-accent"
          >
            {copied ? "Copied" : "Share"}
          </button>
        </div>
        <p className="tabular mt-2 text-micro text-text-tertiary">{invited} of {INVITE_CAP} rewarded</p>
      </section>

      <button
        type="button"
        onClick={async () => {
          await createClient().auth.signOut();
          router.replace("/");
          router.refresh();
        }}
        className="pressable mt-8 h-12 w-full rounded-full border border-hairline-strong text-body font-semibold"
      >
        Sign out
      </button>
      <Link href="/account" className="mt-4 block py-2 text-center text-caption text-text-secondary underline underline-offset-2">
        Blocked players and deleting your account
      </Link>
      <nav className="mt-6 flex justify-center gap-5 text-caption text-text-tertiary">
        <Link href="/legal/terms" className="hover:text-text">Terms</Link>
        <Link href="/legal/privacy" className="hover:text-text">Privacy</Link>
        <Link href="/legal/imprint" className="hover:text-text">Legal notice</Link>
      </nav>
    </div>
  );
}
