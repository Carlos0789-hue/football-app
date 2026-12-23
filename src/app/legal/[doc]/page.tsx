import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Header } from "@/components/Header";

const DOCS: Record<string, string> = {
  terms: "Terms of Use",
  privacy: "Privacy Policy",
  imprint: "Legal notice",
};

export function generateStaticParams() {
  return Object.keys(DOCS).map((doc) => ({ doc }));
}

export default function LegalPage(props: PageProps<"/legal/[doc]">) {
  return (
    <Suspense fallback={null}>
      <Doc params={props.params} />
    </Suspense>
  );
}

async function Doc({ params }: { params: PageProps<"/legal/[doc]">["params"] }) {
  const { doc } = await params;
  const title = DOCS[doc];
  if (!title) notFound();
  return (
    <>
      <Header title={<h1 className="text-title font-semibold">{title}</h1>} />
      <div className="mx-auto max-w-[560px] px-5 pt-6 text-body text-text-secondary">
        <p>The full {title} is being finalised with our lawyer and will appear here before the public launch.</p>
        <p className="mt-4">The short version: Futero is for people aged 18 and over. Coins have no money value. They can never be bought, sold or cashed out.</p>
      </div>
    </>
  );
}
