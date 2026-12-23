import { DuelsView } from "@/components/DuelsView";
import { Header } from "@/components/Header";

export const metadata = { title: "Ranked Duels" };

export default function DuelsPage() {
  return (
    <>
      <Header title={<h1 className="text-title font-semibold">Ranked Duels</h1>} />
      <DuelsView />
    </>
  );
}
