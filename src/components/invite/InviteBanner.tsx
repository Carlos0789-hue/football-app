import Link from "next/link";
import { CardFrame } from "@/components/card/CardFrame";
import { CoinMark, Icon } from "@/components/icons";
import { RANKS } from "@/lib/card/ranks";
import { INVITE_REWARD } from "@/lib/invite/rules";
import "./invite.css";

/** The way to the invite page from other screens. */
export function InviteBanner({ title = "Invite a friend", children }: { title?: string; children?: string }) {
  return (
    <Link href="/invite" className="inv-scene pressable flex h-[104px] items-center rounded-[var(--radius-md)] border border-hairline-strong pr-4 pl-3">
      <span className="flex w-[116px] shrink-0 items-center" aria-hidden>
        <span className="w-[66px] -rotate-6">
          <CardFrame look={RANKS[6]} number={84} jersey={{ id: "navy", name: "", number: 7 }} corner={null} label="" small />
        </span>
        <span className="-ml-3 w-[66px] rotate-6">
          <CardFrame look={RANKS[2]} number={66} jersey={{ id: "white", name: "", number: 10 }} corner={null} label="" small />
        </span>
      </span>
      <span className="min-w-0 flex-1 pl-3">
        <span className="block font-display text-heading leading-6 font-extrabold uppercase italic">{title}</span>
        <span className="mt-0.5 block text-caption text-text-secondary">
          {children ?? (
            <>
              <CoinMark size={12} /> <span className="font-semibold text-text">+{INVITE_REWARD}</span> when they get playing
            </>
          )}
        </span>
      </span>
      <Icon name="chevronRight" size={18} />
    </Link>
  );
}
