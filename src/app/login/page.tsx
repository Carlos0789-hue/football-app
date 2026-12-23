import { Suspense } from "react";
import { Header, Wordmark } from "@/components/Header";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Sign in" };

export default function LoginPage(props: PageProps<"/login">) {
  return (
    <>
      <Header title={<Wordmark />} />
      <div className="mx-auto max-w-[420px] px-5 pt-8">
        <h1 className="font-display text-display font-bold [font-stretch:105%]">Welcome back</h1>
        <p className="mt-1 mb-6 text-body text-text-secondary">Sign in to see your bets, coins and friends.</p>
        <Suspense fallback={<LoginForm linkError={false} />}>
          <WithParams searchParams={props.searchParams} />
        </Suspense>
      </div>
    </>
  );
}

async function WithParams({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const sp = await searchParams;
  return <LoginForm linkError={sp.error === "link"} />;
}
