import { CupsView } from "@/components/cups/CupsView";
import { Header } from "@/components/Header";

export const metadata = { title: "Cups" };

export default function CupsPage() {
  return (
    <>
      <Header title={<h1 className="text-title font-semibold">Cups</h1>} />
      <CupsView />
    </>
  );
}
