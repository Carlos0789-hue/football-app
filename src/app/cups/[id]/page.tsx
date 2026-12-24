import Link from "next/link";
import { Suspense } from "react";
import { CupScreen } from "@/components/cups/CupScreen";
import { Header } from "@/components/Header";
import { Icon } from "@/components/icons";

export const metadata = { title: "Cup" };

export default function CupPage(props: PageProps<"/cups/[id]">) {
  return (
    <>
      <Header
        title={
          <Link href="/cups" className="-my-2 inline-flex items-center gap-1 py-2 text-body font-medium text-text-secondary hover:text-text">
            <Icon name="chevronLeft" size={18} /> Cups
          </Link>
        }
      />
      <div className="mx-auto max-w-[560px] px-5">
        <Suspense fallback={<div className="h-60" />}>
          <Cup params={props.params} />
        </Suspense>
      </div>
    </>
  );
}

async function Cup({ params }: { params: PageProps<"/cups/[id]">["params"] }) {
  return <CupScreen id={(await params).id} />;
}
