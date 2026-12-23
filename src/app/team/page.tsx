import { Header } from "@/components/Header";
import { TeamScreen } from "@/components/squad/TeamScreen";

export const metadata = { title: "Team" };

export default function TeamPage() {
  return (
    <>
      <Header title={<h1 className="text-title font-semibold">Team</h1>} />
      <div className="mx-auto max-w-[560px] px-5 pb-8">
        <TeamScreen />
      </div>
    </>
  );
}
