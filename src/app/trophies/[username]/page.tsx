import Link from "next/link";
import { Suspense } from "react";
import { Header } from "@/components/Header";
import { Icon } from "@/components/icons";
import { Cabinet } from "@/components/trophies/Cabinet";

export const metadata = { title: "Trophy cabinet" };

export default function FriendTrophiesPage(props: PageProps<"/trophies/[username]">) {
  return (
    <>
      <Header
        title={
          <Link href="/bets" className="inline-flex items-center gap-1 text-body font-medium text-text-secondary hover:text-text">
            <Icon name="chevronLeft" size={18} /> My Bets
          </Link>
        }
      />
      <Suspense fallback={null}>
        <Friend params={props.params} />
      </Suspense>
    </>
  );
}

async function Friend({ params }: { params: PageProps<"/trophies/[username]">["params"] }) {
  const { username } = await params;
  return <Cabinet key={username} username={username} />;
}
