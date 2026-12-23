import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Header } from "@/components/Header";
import { LEGAL_DOCS } from "@/lib/legal/docs";

export function generateStaticParams() {
  return Object.keys(LEGAL_DOCS).map((doc) => ({ doc }));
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
  const d = LEGAL_DOCS[doc];
  if (!d) notFound();
  return (
    <>
      <Header title={<h1 className="text-title font-semibold">{d.title}</h1>} />
      <article className="mx-auto max-w-[620px] px-5 pb-10 pt-6 text-body text-text-secondary">
        <p className="text-caption text-text-tertiary">Last updated {d.updated} · beta version</p>
        <p className="mt-4 text-text">{d.intro}</p>
        {d.sections.map((s) => (
          <section key={s.heading} className="mt-8">
            <h2 className="text-body font-semibold text-text">{s.heading}</h2>
            {s.body.map((b, i) =>
              Array.isArray(b) ? (
                <ul key={i} className="mt-3 list-disc space-y-2 pl-5">
                  {b.map((li) => (
                    <li key={li}>{li}</li>
                  ))}
                </ul>
              ) : (
                <p key={i} className="mt-3 leading-relaxed">{b}</p>
              ),
            )}
          </section>
        ))}
        <nav className="mt-10 flex gap-5 border-t border-hairline pt-5 text-caption">
          {Object.entries(LEGAL_DOCS)
            .filter(([k]) => k !== doc)
            .map(([k, v]) => (
              <Link key={k} href={`/legal/${k}`} className="font-medium text-text underline underline-offset-2">
                {v.title}
              </Link>
            ))}
        </nav>
      </article>
    </>
  );
}
