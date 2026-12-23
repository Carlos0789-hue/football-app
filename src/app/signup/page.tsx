import { Header, Wordmark } from "@/components/Header";
import { SignUpForm } from "./SignUpForm";

export const metadata = { title: "Create account" };

export default function SignUpPage() {
  return (
    <>
      <Header title={<Wordmark />} />
      <div className="mx-auto max-w-[420px] px-5 pt-8">
        <h1 className="font-display text-display font-bold [font-stretch:105%]">Join Futero</h1>
        <p className="mt-1 mb-6 text-body text-text-secondary">Bet with friends using coins. No real money, ever. 18+ only.</p>
        <SignUpForm />
      </div>
    </>
  );
}
