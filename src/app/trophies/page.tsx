import Link from "next/link";
import { Header } from "@/components/Header";
import { Icon } from "@/components/icons";
import { Cabinet } from "@/components/trophies/Cabinet";

export const metadata = { title: "Trophy cabinet" };

export default function TrophiesPage() {
  return (
    <>
      <Header
        title={
          <Link href="/profile" className="inline-flex items-center gap-1 text-body font-medium text-text-secondary hover:text-text">
            <Icon name="chevronLeft" size={18} /> Profile
          </Link>
        }
      />
      <Cabinet />
    </>
  );
}
