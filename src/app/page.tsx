import { Suspense } from "react";
import { HomeScreen } from "@/components/home/HomeScreen";
import { LocalTime } from "@/components/LocalTime";
import { CLUBS } from "@/lib/data/clubs";
import { upcoming } from "@/lib/data/fixtures";
import { requestTime } from "@/lib/now";

export default function Home() {
  return (
    <Suspense fallback={<HomeScreen match={null} />}>
      <Next />
    </Suspense>
  );
}

/** The next Big Match, or simply the next match. */
async function Next() {
  const next = upcoming(await requestTime());
  const f = next.slice(0, 120).find((x) => x.tier === "big") ?? next[0];
  if (!f) return <HomeScreen match={null} />;
  const [home, away] = [CLUBS[f.homeId], CLUBS[f.awayId]].map(({ name, code, colors }) => ({ name, code, colors }));
  return <HomeScreen match={{ href: `/matches/${f.id}`, when: <LocalTime ms={f.kickoff} format="short" />, home, away }} />;
}
