import Link from "next/link";
import type { ReactNode } from "react";
import { Jersey } from "@/components/card/Jersey";
import { LOGO_PATHS } from "@/components/card/logos";
import { coins } from "@/lib/format";
import { INVITE_CAP, INVITE_REWARD } from "@/lib/invite/rules";
import "./home.css";

/**
 * The home screen, drawn to Carl's design (design-references/03 and 04). Every
 * size is a distance in that 941 px wide picture: u(24) is 24 px in the picture.
 */
export interface HomeTask {
  id: string;
  title: string;
  progress: number;
  target: number;
  coins: number;
  claimed: boolean;
}

export interface HomeClub {
  name: string;
  code: string;
  colors: [string, string];
}

export interface HomeProps {
  name: string;
  /** Picture in the ring; the first letter of the name without one. */
  photo?: string;
  nameHref: string;
  level: number;
  /** Progress to the next level, 0 to 1. */
  levelShare: number;
  balance: ReactNode;
  gems: ReactNode;
  news: boolean;
  card: { number: number; shirtName: string; shirtNumber: number; jersey: string; logo: string };
  rank: string;
  top: string;
  next: string;
  rankHref: string;
  match: { href: string; when: ReactNode; home: HomeClub; away: HomeClub } | null;
  tasks: HomeTask[];
  claiming?: string | null;
  /** Invited friends who already earned the reward. */
  invited: number;
  cupsHref: string;
  /** A cup needs this player: shows a dot on the Cups picture. */
  cupWaits?: boolean;
  onPlay?: () => void;
  onClaim?: (id: string) => void;
}

const u = (n: number) => `calc(var(--u) * ${n})`;

export function HomeView(p: HomeProps) {
  const done = p.tasks.filter((t) => t.progress >= t.target).length;
  const own = p.card.jersey !== "black";
  return (
    <div className="hm">
      <section className="hm-top">
        <div className="hm-hero" aria-hidden />
        <h1 className="hm-logo">
          <svg viewBox="3 3.8 19.8 12.9" aria-hidden>
            <path d={LOGO_PATHS.futero} fill="currentColor" fillRule="evenodd" />
          </svg>
          <span>FUTERO</span>
        </h1>
        <Link href="/shop" className="hm-pill hm-coins" aria-label="Your coins, and how to earn more">
          <i className="hm-coin" />
          <b>{p.balance}</b>
          <Plus />
        </Link>
        <Link href="/shop" className="hm-pill hm-gems" aria-label="Your gems and the gem shop">
          <i className="hm-gem" />
          <b>{p.gems}</b>
          <Plus />
        </Link>
        <Link href="/community" className="hm-bell" aria-label={p.news ? "News from friends" : "Friends and messages"}>
          <svg viewBox="0 0 38 42" fill="none" stroke="currentColor" strokeWidth="2.9" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
            <path d="M19 5.2c-6.6 0-11 4.700-11 11.200 0 8.300-2.300 11.600-5.600 16.200h33.200C32.300 28 30 24.700 30 16.400 30 9.900 25.600 5.200 19 5.200ZM19 5V2M14.700 37.300c1 1.700 2.500 2.500 4.300 2.500s3.300-.8 4.300-2.500" />
          </svg>
          {p.news && <i />}
        </Link>

        <Link href={p.nameHref} className="hm-me">
          <span className="hm-photo" style={p.photo ? { backgroundImage: `url(${p.photo})` } : undefined}>{!p.photo && p.name.charAt(0).toUpperCase()}</span>
          <span className="hm-name">{p.name}</span>
        </Link>
        <Link href="/season" className="hm-level" aria-label={`Level ${p.level}. Season pass`}>
          <span>Level {p.level}</span>
          <span className="hm-bar">
            <i style={{ width: `${Math.round(Math.max(0.03, Math.min(1, p.levelShare)) * 100)}%` }} />
          </span>
        </Link>

        <Link href="/card" className={`hm-card${own ? " hm-own" : ""}`} aria-label={`Your card: ${p.rank}, ${p.card.number}`}>
          <svg className="hm-clublogo" viewBox={p.card.logo === "futero" ? "3 3.8 19.8 12.9" : "0 0 24 24"} aria-hidden>
            <path d={LOGO_PATHS[p.card.logo] ?? LOGO_PATHS.futero} fill="currentColor" fillRule="evenodd" />
          </svg>
          <span className="hm-number">{p.card.number}</span>
          {own ? (
            <span className="hm-jersey">
              <Jersey id={p.card.jersey} name={p.card.shirtName} number={p.card.shirtNumber} />
            </span>
          ) : (
            <>
              <span className="hm-shirtname" style={p.card.shirtName.length > 7 ? { fontSize: u((26.5 * 7.4) / p.card.shirtName.length) } : undefined}>
                {p.card.shirtName}
              </span>
              <span className="hm-shirtnumber">{p.card.shirtNumber}</span>
            </>
          )}
        </Link>

        <Link href={p.rankHref} className="hm-rank">
          <span className="hm-rank-label">MY RANK</span>
          <span className="hm-rank-name" style={p.rank.length > 6 ? { fontSize: u((64 * 6.4) / p.rank.length) } : undefined}>
            {p.rank}
          </span>
          <i className="hm-dash" />
          <span className="hm-rank-top">
            {p.top}
            {p.top.startsWith("Top") && (
              <svg viewBox="0 0 22 15" aria-hidden>
                <path d="M11 0 22 15H0Z" fill="currentColor" />
              </svg>
            )}
          </span>
          <span className="hm-rank-next">{p.next}</span>
        </Link>

        <button type="button" className="hm-play" onClick={p.onPlay}>
          <svg viewBox="0 0 48 56" aria-hidden>
            <path d="M0 3.500Q0-1.200 4.200 1.200L46 25.500Q49 28 46 30.500L4.200 54.800Q0 57.200 0 52.500Z" fill="currentColor" />
          </svg>
          <span>PLAY</span>
        </button>
      </section>

      {p.match && (
        <Link href={p.match.href} className="hm-panel hm-match">
          <span className="hm-head">
            <h2>NEXT MATCH</h2>
            <span className="hm-when">{p.match.when}</span>
          </span>
          <span className="hm-field">
            <Shirt club={p.match.home} />
            <b>VS</b>
            <Shirt club={p.match.away} />
          </span>
        </Link>
      )}

      {p.tasks.length > 0 && (
        <section className="hm-panel hm-tasks">
          <div className="hm-head">
            <svg viewBox="0 0 28 27" aria-hidden>
              <path d="M1 3h20.500L26.500 0 27 26H1Z" fill="var(--hm-accent)" />
              <path d="m6.500 10.500 6 4.500L23.500 5M6.500 15.500l6 5 11-11" fill="none" stroke="var(--hm-mark)" strokeWidth="2.500" />
            </svg>
            <h2>OBJECTIVES</h2>
            <span className="hm-count">
              {done} / {p.tasks.length} COMPLETED
            </span>
          </div>
          <ul>
            {p.tasks.map((t) => {
              const full = t.progress >= t.target;
              return (
                <li key={t.id} className={full ? "hm-full" : undefined}>
                  <span className="hm-box">
                    {full && (
                      <svg viewBox="0 0 20 16" fill="none" stroke="#fff" strokeWidth="3.600" aria-hidden>
                        <path d="m1.500 8 5.500 5.500L18.500 2" />
                      </svg>
                    )}
                  </span>
                  <span className="hm-task">
                    {t.title}
                    <span className="hm-bar">
                      <i style={{ width: `${Math.round((t.progress / t.target) * 100)}%` }} />
                    </span>
                  </span>
                  <span className="hm-of">
                    {coins(t.progress)} / {coins(t.target)}
                  </span>
                  {full && !t.claimed && p.onClaim ? (
                    <button type="button" className="hm-claim" disabled={p.claiming === t.id} onClick={() => p.onClaim?.(t.id)}>
                      <i className="hm-coin" />+{t.coins}
                    </button>
                  ) : (
                    <span className="hm-reward">
                      <i className="hm-coin" />+{t.coins}
                    </span>
                  )}
                </li>
              );
            })}
            {p.invited < INVITE_CAP && (
              <li>
                <Link href="/invite" className="hm-invite" aria-label={`Invite a friend. ${INVITE_REWARD} coins for each, ${p.invited} of ${INVITE_CAP} earned`}>
                  <span className="hm-box">
                    <Plus />
                  </span>
                  <span className="hm-task">
                    Invite a friend
                    <span className="hm-bar">
                      <i style={{ width: `${(p.invited / INVITE_CAP) * 100}%` }} />
                    </span>
                  </span>
                  <span className="hm-of">
                    {p.invited} / {INVITE_CAP}
                  </span>
                  <span className="hm-reward">
                    <i className="hm-coin" />+{INVITE_REWARD}
                  </span>
                </Link>
              </li>
            )}
          </ul>
        </section>
      )}

      <nav className="hm-tiles" aria-label="More to play">
        <Link href={p.cupsHref} className="hm-cups" aria-label={p.cupWaits ? "Cups. One is waiting for you" : undefined}>
          CUPS
          {p.cupWaits && <i />}
        </Link>
        <Link href="/community?tab=clans" className="hm-clan">CLAN</Link>
        <Link href="/shop" className="hm-shop">SHOP</Link>
      </nav>
    </div>
  );
}

function Plus() {
  return (
    <svg viewBox="0 0 18 18" aria-hidden>
      <path d="M9 0v18M0 9h18" stroke="currentColor" strokeWidth="3" />
    </svg>
  );
}

/** The plain shirt from the design in a club's colours, with its code where a sponsor would be. */
function Shirt({ club }: { club: HomeClub }) {
  const [main, trim] = club.colors;
  return (
    <span className="hm-shirt" role="img" aria-label={club.name}>
      <i style={{ background: main }} />
      <i className="hm-trim" style={{ background: trim }} />
      <i className="hm-shade" />
      <i className="hm-fold" />
      <em style={{ color: light(main) ? "#0b0f18" : "#fff" }}>{club.code}</em>
    </span>
  );
}

function light(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 150;
}
