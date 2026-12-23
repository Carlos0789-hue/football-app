import Link from "next/link";
import { Suspense } from "react";
import { ClanScreen } from "@/components/clans/ClanScreen";
import { Header } from "@/components/Header";
import { Icon } from "@/components/icons";

export const metadata = { title: "Clan" };

export default function ClanPage(props: PageProps<"/community/clans/[id]">) {
  return (
    <>
      <Header
        title={
          <Link href="/community?tab=clans" className="-my-2 inline-flex items-center gap-1 py-2 text-body font-medium text-text-secondary hover:text-text">
            <Icon name="chevronLeft" size={18} /> Clans
          </Link>
        }
      />
      <div className="mx-auto max-w-[560px] px-5">
        <Suspense fallback={<div className="h-60" />}>
          <Clan params={props.params} />
        </Suspense>
      </div>
    </>
  );
}

async function Clan({ params }: { params: PageProps<"/community/clans/[id]">["params"] }) {
  return <ClanScreen id={(await params).id} />;
}
