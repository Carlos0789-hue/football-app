import Link from "next/link";
import { Suspense } from "react";
import { Header } from "@/components/Header";
import { Icon } from "@/components/icons";
import { FriendsPanel } from "@/components/social/FriendsPanel";

export const metadata = { title: "Community" };

export default function CommunityPage(props: PageProps<"/community">) {
  return (
    <>
      <Header title={<h1 className="text-title font-semibold">Community</h1>} />
      <div className="mx-auto max-w-[560px] px-5 pt-4">
        <Suspense fallback={<Tabs tab="friends" />}>
          <Body searchParams={props.searchParams} />
        </Suspense>
      </div>
    </>
  );
}

async function Body({ searchParams }: { searchParams: PageProps<"/community">["searchParams"] }) {
  const tab = (await searchParams).tab === "clans" ? "clans" : "friends";
  return (
    <>
      <Tabs tab={tab} />
      <div className="mt-5">{tab === "friends" ? <FriendsPanel /> : <ClansSegment />}</div>
    </>
  );
}

function Tabs({ tab }: { tab: "friends" | "clans" }) {
  return (
    <div role="tablist" className="grid grid-cols-2 rounded-full bg-surface p-1 text-caption font-semibold">
      {(["friends", "clans"] as const).map((t) => (
        <Link key={t} role="tab" aria-selected={tab === t} href={t === "friends" ? "/community" : "/community?tab=clans"} replace className={`grid h-9 place-items-center rounded-full capitalize transition-colors ${tab === t ? "bg-text text-bg" : "text-text-secondary"}`}>
          {t}
        </Link>
      ))}
    </div>
  );
}

/** Placeholder until the clans feature lands: this segment is replaced by the clans build. */
function ClansSegment() {
  return (
    <Link href="/clans" className="pressable flex items-center gap-4 rounded-[var(--radius-md)] border border-hairline p-4">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-hairline-strong text-text-secondary">
        <Icon name="users" size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-body font-semibold">Clans</p>
        <p className="text-caption text-text-secondary">Team up with up to 30 players, chat, and win Clan Wars together.</p>
      </div>
      <Icon name="chevronRight" size={18} className="text-text-tertiary" />
    </Link>
  );
}
