import { Header } from "@/components/Header";
import { MatchTabs } from "@/components/MatchTabs";
import { MyBets } from "@/components/MyBets";

export const metadata = { title: "My Bets" };

export default function BetsPage() {
  return (
    <>
      <Header title={<h1 className="text-title font-semibold">My Bets</h1>} />
      <MatchTabs on="bets" />
      <MyBets />
    </>
  );
}
