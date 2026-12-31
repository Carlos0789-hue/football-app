import type { Metadata } from "next";
import { Suspense } from "react";
import { Header, Wordmark } from "@/components/Header";
import { CoinMark, Icon } from "@/components/icons";
import { InviteScene } from "@/components/invite/InviteScene";
import { JoinActions } from "@/components/invite/JoinActions";
import { loadInviter } from "@/lib/invite/server";

type Props = PageProps<"/join/[username]">;

const ABOUT = "Football bets against your friends, played for coins. No real money, ever. 18+";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await loadInviter((await params).username);
  const title = username ? `${username} wants to beat you on Futero` : "Join your friends on Futero";
  return { title: { absolute: title }, description: ABOUT, robots: { index: false }, openGraph: { title, description: ABOUT, siteName: "Futero", type: "website" }, twitter: { card: "summary_large_image", title, description: ABOUT } };
}

/** Where an invite link leads: the friend's card, waiting for an opponent. */
export default function JoinPage({ params }: Props) {
  return (
    <>
      <Header title={<Wordmark />} />
      <Suspense fallback={<div className="h-[60dvh]" />}>
        <Body params={params} />
      </Suspense>
    </>
  );
}

async function Body({ params }: Pick<Props, "params">) {
  const { username, face, effect } = await loadInviter((await params).username);
  return (
    <div className="mx-auto max-w-[560px]">
      <InviteScene face={face} effect={effect} rival="You" />
      <div className="px-5">
        <h1 className="text-center font-display text-display font-extrabold text-balance uppercase italic">{username ? <><span className="break-words">{username}</span> wants to beat you</> : "Your friends are waiting"}</h1>
        <p className="mx-auto mt-1 mb-5 max-w-[340px] text-center text-body text-text-secondary">Football bets against your friends, played for coins. No real money, ever.</p>
        <JoinActions username={username} />
        <ul className="mt-6 divide-y divide-hairline border-y border-hairline text-body">
          <li className="flex items-center gap-4 py-3.5"><span className="grid w-7 place-items-center"><CoinMark size={20} /></span>1,000 coins to start with</li>
          <li className="flex items-center gap-4 py-3.5"><span className="grid w-7 place-items-center"><Icon name="shirt" size={24} /></span>Your own player card that climbs ten ranks</li>
          <li className="flex items-center gap-4 py-3.5"><span className="grid w-7 place-items-center"><Icon name="swords" size={24} /></span>Friend bets, duels, clans and cups</li>
        </ul>
        <p className="mt-4 text-center text-caption text-text-tertiary">Only for players aged 18 or older.</p>
      </div>
    </div>
  );
}
