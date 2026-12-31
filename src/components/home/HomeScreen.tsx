"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { loadCups } from "@/app/actions/cups";
import { loadHome, type HomeData } from "@/app/actions/home";
import { claimTask, loadProgress, type Progress, type TaskView } from "@/app/actions/progress";
import { Icon, type IconName } from "@/components/icons";
import { Sheet } from "@/components/squad/Sheet";
import { lastPlace, RANKS } from "@/lib/card/ranks";
import { dayKey } from "@/lib/data/legs";
import { coins } from "@/lib/format";
import { INVITE_REWARD } from "@/lib/invite/rules";
import { dailyTasks } from "@/lib/progress/tasks";
import { useStore } from "@/state/store";
import { HomeView, type HomeProps } from "./HomeView";

/** The home screen with the player's real numbers. */
export function HomeScreen({ match }: { match: HomeProps["match"] }) {
  const { mode, ready, balance, bets, betsToday, betLimit, refresh } = useStore();
  const [home, setHome] = useState<HomeData | null>(null);
  const [cupWaits, setCupWaits] = useState(false);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [preview, setPreview] = useState<TaskView[]>([]);
  const [claiming, setClaiming] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const account = mode === "account";
  const betCount = bets.length;
  const settled = bets.filter((b) => b.status !== "open").length;

  useEffect(() => {
    // Shown until the player's own progress arrives, and to visitors.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the day is only known in the browser
    setPreview(dailyTasks(dayKey(Date.now())).map((t) => ({ id: t.id, title: t.title, coins: t.coins, xp: t.xp, target: t.target, progress: 0, claimed: false })));
  }, []);

  useEffect(() => {
    if (!account) return;
    let live = true;
    loadHome()
      .then((h) => live && setHome(h))
      .catch(() => {});
    // A round to pick, or a clan cup to join for free.
    loadCups()
      .then((c) => live && setCupWaits(!!c?.cups.some((x) => x.toPick || (!x.joined && x.status === "open"))))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [account]);

  useEffect(() => {
    if (!account) return;
    let live = true;
    loadProgress()
      .then((p) => {
        if (!live || !p) return;
        setProgress(p);
        if (p.levelCoins > 0) {
          setToast(`Level ${p.level}! +${coins(p.levelCoins)} coins`);
          void refresh();
        }
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [account, betCount, settled, refresh]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  async function claim(id: string) {
    setClaiming(id);
    const res = await claimTask(id).catch(() => null);
    setClaiming(null);
    if (!res?.ok) {
      setToast("That didn't work. Try again.");
      return;
    }
    const task = res.progress.tasks.find((t) => t.id === id);
    setProgress(res.progress);
    setToast(res.progress.levelCoins > 0 ? `Level ${res.progress.level}! +${coins((task?.coins ?? 0) + res.progress.levelCoins)} coins` : `+${coins(task?.coins ?? 0)} coins · +${task?.xp ?? 0} XP`);
    void refresh();
  }

  const card = account ? (home?.card ?? null) : null;
  const s = card?.standing;
  const left = Math.max(0, betLimit - betsToday);
  const unranked = !s || (s.rank === 0 && s.progress === 0);

  return (
    <>
      <HomeView
        name={mode === "practice" ? "Sign in" : (home?.username ?? "")}
        nameHref={mode === "practice" ? "/login" : "/profile"}
        level={progress?.level ?? 1}
        levelShare={progress ? (progress.need ? progress.into / progress.need : 1) : 0}
        balance={ready ? coins(balance) : ""}
        gems={account ? (home ? coins(home.gems) : "") : "0"}
        news={(home?.news ?? 0) > 0}
        card={card && s ? { number: s.number, shirtName: card.shirtName, shirtNumber: card.shirtNumber, jersey: card.jersey, logo: card.logo } : { number: RANKS[0].number, shirtName: "You", shirtNumber: 10, jersey: "black", logo: "futero" }}
        rank={RANKS[s?.rank ?? 0].name}
        top={s && !unranked ? `Top ${Math.max(1, Math.ceil((s.place / s.total) * 100))}%` : mode === "practice" ? "Join Futero" : account && home && !card ? "New card" : "Unranked"}
        next={s && !unranked ? nextRank(s) : mode === "practice" ? "Get your own card" : account && home && !card ? "Create your card" : "Win bets to climb"}
        rankHref={mode === "practice" ? "/signup" : account && home && !card ? "/card" : "/leaderboard"}
        match={match}
        tasks={progress?.tasks ?? preview}
        claiming={claiming}
        invited={home?.invited ?? 0}
        cupsHref="/cups"
        cupWaits={cupWaits}
        onPlay={() => setPlaying(true)}
        onClaim={claim}
      />
      {playing && (
        <Sheet label="Play" onClose={() => setPlaying(false)}>
          <div className="space-y-2 pb-2">
            <h2 className="mb-3 font-display text-display font-extrabold italic">PLAY</h2>
            <Choice href="/matches" icon="ticket" title={left > 0 ? "Bet on today's matches" : "See today's matches"} main={left > 0}>
              {left > 0 ? `${left} ${left === 1 ? "bet" : "bets"} left today` : "Today's bets are placed. New ones at midnight."}
            </Choice>
            <Choice href={account ? "/community" : "/signup"} icon="users" title="Challenge a friend" main={left === 0}>
              Pick a match together. The winner takes the pot.
            </Choice>
            <Choice href="/duels" icon="swords" title="Ranked Duel">
              Five picks against a player at your level.
            </Choice>
            <Choice href="/team" icon="shirt" title="Pick your eleven">
              Buy footballers and score with their real matches.
            </Choice>
            <Choice href="/invite" icon="plus" title="Invite a friend">
              Send your card. {INVITE_REWARD} coins after their first bet.
            </Choice>
          </div>
        </Sheet>
      )}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[max(1rem,env(safe-area-inset-top))] z-50 flex justify-center px-5">
        {toast && <p className="animate-rise rounded-full bg-accent px-4 py-2 text-caption font-semibold text-on-accent shadow-lg">{toast}</p>}
      </div>
    </>
  );
}

function nextRank({ rank, place, total }: { rank: number; place: number; total: number }): string {
  const next = RANKS[rank + 1];
  if (!next) return `Number ${coins(place)} in the world`;
  const away = Math.max(1, place - lastPlace(rank + 1, total));
  return `${coins(away)} ${away === 1 ? "place" : "places"} to ${next.name}`;
}

function Choice({ href, icon, title, main, children }: { href: string; icon: IconName; title: string; main?: boolean; children: ReactNode }) {
  return (
    <Link href={href} className={`pressable flex items-center gap-4 rounded-[var(--radius-md)] border p-4 ${main ? "border-transparent bg-accent text-on-accent" : "border-hairline-strong bg-surface-raised"}`}>
      <Icon name={icon} size={26} />
      <span className="min-w-0 flex-1">
        <span className="block text-title font-bold">{title}</span>
        <span className={`block text-caption ${main ? "opacity-80" : "text-text-secondary"}`}>{children}</span>
      </span>
      <Icon name="chevronRight" size={18} />
    </Link>
  );
}
