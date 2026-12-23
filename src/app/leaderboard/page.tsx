import { Header } from "@/components/Header";
import { LeaderboardView } from "@/components/LeaderboardView";

export const metadata = { title: "Leaderboard" };

export default function LeaderboardPage() {
  return (
    <>
      <Header title={<h1 className="text-title font-semibold">Leaderboard</h1>} />
      <LeaderboardView />
    </>
  );
}
