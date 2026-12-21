import { Header } from "@/components/Header";
import { Icon } from "@/components/icons";

export const metadata = { title: "Leaderboard" };

export default function LeaderboardPage() {
  return (
    <>
      <Header title={<h1 className="text-title font-semibold">Leaderboard</h1>} />
      <div className="mx-auto max-w-[560px] px-5 pt-4">
        <div role="tablist" className="grid grid-cols-3 rounded-full bg-surface p-1 text-caption font-semibold">
          {["World", "Country", "Friends"].map((t, i) => (
            <span key={t} className={`grid h-9 place-items-center rounded-full ${i === 0 ? "bg-text text-bg" : "text-text-secondary"}`}>
              {t}
            </span>
          ))}
        </div>
        <div className="py-20 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-gold/40 text-gold">
            <Icon name="trophy" size={26} />
          </span>
          <p className="mt-4 text-title font-semibold">The first season starts with the beta</p>
          <p className="mx-auto mt-1 max-w-[300px] text-caption text-text-secondary">Rankings go live once players sign in. Every bet you place counts from day one.</p>
        </div>
      </div>
    </>
  );
}
