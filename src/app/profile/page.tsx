import { Header } from "@/components/Header";
import { ProfileView } from "./ProfileView";

export const metadata = { title: "Profile" };

export default function ProfilePage() {
  return (
    <>
      <Header title={<h1 className="text-title font-semibold">Profile</h1>} />
      <div className="mx-auto max-w-[560px] px-5">
        <ProfileView />
      </div>
    </>
  );
}
