import { Header } from "@/components/Header";
import { Leaderboards } from "@/components/squad/Leaderboards";

export const metadata = { title: "Leaderboard" };

export default function LeaderboardPage() {
  return (
    <>
      <Header title={<h1 className="text-title font-semibold">Leaderboard</h1>} />
      <Leaderboards />
    </>
  );
}
