"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Icon } from "@/components/icons";
import { coins } from "@/lib/format";

interface MyProfile {
  username: string;
  display_name: string;
  xp: number;
  daily_stake_limit: number;
  created_at: string;
}

export function ProfileView() {
  const router = useRouter();
  const [profile, setProfile] = useState<MyProfile | null | undefined>(undefined);

  useEffect(() => {
    const supabase = createClient();
    supabase.rpc("my_profile").then(({ data }) => setProfile((data as MyProfile[] | null)?.[0] ?? null));
  }, []);

  if (profile === undefined) return <div className="h-40" />;
  if (profile === null)
    return (
      <div className="py-16 text-center">
        <p className="text-title font-semibold">You&apos;re not signed in</p>
        <Link href="/login" className="pressable mt-5 inline-grid h-11 place-items-center rounded-full bg-text px-6 text-body font-semibold text-bg">
          Sign in
        </Link>
      </div>
    );

  return (
    <div className="animate-rise">
      <div className="flex items-center gap-4 py-6">
        <span className="grid h-16 w-16 place-items-center rounded-full border border-hairline-strong font-display text-heading font-bold uppercase">{profile.username.charAt(0)}</span>
        <div>
          <p className="text-heading font-semibold">{profile.display_name}</p>
          <p className="text-caption text-text-secondary">@{profile.username} · joined {new Date(profile.created_at).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}</p>
        </div>
      </div>
      <dl className="divide-y divide-hairline border-y border-hairline text-body">
        <div className="flex justify-between py-3.5">
          <dt className="text-text-secondary">Level</dt>
          <dd className="tabular font-semibold">{1 + Math.floor(profile.xp / 100)}</dd>
        </div>
        <div className="flex justify-between py-3.5">
          <dt className="text-text-secondary">Daily stake limit</dt>
          <dd className="tabular font-semibold">{coins(profile.daily_stake_limit)} coins</dd>
        </div>
        <div className="flex justify-between py-3.5">
          <dt className="text-text-secondary">Trophies</dt>
          <dd>
            <Link href="/trophies" className="-my-3.5 inline-flex items-center gap-1 py-3.5 font-semibold">
              Open cabinet <Icon name="chevronRight" size={16} />
            </Link>
          </dd>
        </div>
      </dl>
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
    </div>
  );
}
