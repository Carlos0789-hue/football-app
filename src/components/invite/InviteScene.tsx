import { PlayerCard, type CardFace } from "@/components/card/PlayerCard";
import { GemCard } from "@/components/gems/GemCard";
import { RANKS } from "@/lib/card/ranks";
import "./invite.css";

const newcomer = (name: string): CardFace => ({ rank: 0, number: RANKS[0].number, shirtName: name, shirtNumber: 10, jersey: "white", logo: "futero" });

/** The inviter's card against the friend's future card. */
export function InviteScene({ face, effect, rival }: { face: CardFace; effect: string | null; rival: string }) {
  return (
    <div className="inv-scene px-5 pt-7 pb-3">
      <div className="mx-auto flex max-w-[400px] items-center justify-center">
        <div className="inv-left w-[47%]">
          <GemCard face={face} effect={effect} still full />
        </div>
        <span className="relative z-10 -mx-3 font-play text-heading font-bold italic [text-shadow:0_2px_12px_#000]" aria-label="against">VS</span>
        <div className="inv-right w-[47%]">
          <PlayerCard face={newcomer(rival)} full />
        </div>
      </div>
    </div>
  );
}
