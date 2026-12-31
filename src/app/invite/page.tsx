import { Header } from "@/components/Header";
import { InviteScreen } from "@/components/invite/InviteScreen";

export const metadata = { title: "Invite friends" };

export default function InvitePage() {
  return (
    <>
      <Header title={<h1 className="text-title font-semibold">Invite friends</h1>} />
      <InviteScreen />
    </>
  );
}
