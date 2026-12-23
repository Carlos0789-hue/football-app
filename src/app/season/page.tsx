import { Header } from "@/components/Header";
import { SeasonPass } from "@/components/SeasonPass";

export const metadata = { title: "Season pass" };

export default function SeasonPage() {
  return (
    <>
      <Header title={<h1 className="text-title font-semibold">Season pass</h1>} />
      <SeasonPass />
    </>
  );
}
