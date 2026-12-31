import Link from "next/link";
import { Suspense } from "react";
import { ClansPanel } from "@/components/clans/ClansPanel";
import { Header } from "@/components/Header";
import { FriendsPanel } from "@/components/social/FriendsPanel";

export const metadata = { title: "Clan and friends" };

export default function CommunityPage(props: PageProps<"/community">) {
  return (
    <>
      <Header title={<h1 className="text-title font-semibold">Clan &amp; friends</h1>} />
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
      <div className="mt-5">{tab === "friends" ? <FriendsPanel /> : <ClansPanel />}</div>
    </>
  );
}

function Tabs({ tab }: { tab: "friends" | "clans" }) {
  return (
    <div role="tablist" className="grid grid-cols-2 rounded-full bg-surface p-1 text-caption font-semibold">
      {(["clans", "friends"] as const).map((t) => (
        <Link key={t} role="tab" aria-selected={tab === t} href={t === "friends" ? "/community" : "/community?tab=clans"} replace className={`grid h-9 place-items-center rounded-full capitalize transition-colors ${tab === t ? "bg-accent text-on-accent" : "text-text-secondary"}`}>
          {t}
        </Link>
      ))}
    </div>
  );
}
