import { Header } from "@/components/Header";
import { AccountView } from "./AccountView";

export const metadata = { title: "Delete your account" };

/** Also the public "delete my account" address that Google Play asks for, so it explains itself when signed out. */
export default function AccountPage() {
  return (
    <>
      <Header title={<h1 className="text-title font-semibold">Your account</h1>} />
      <div className="mx-auto max-w-[560px] px-5 pb-10 pt-6">
        <AccountView />
        <section className="mt-8">
          <h2 className="text-title font-semibold">What happens when you delete your Futero account</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-body text-text-secondary">
            <li>Your email, password, date of birth, username, messages, friends, bets, coins, gems, card and trophies are deleted at once.</li>
            <li>Bets and challenges you already share with other players finish without your name, so nobody else loses out.</li>
            <li>Reports about serious abuse are kept for as long as we need to handle them. Backups are overwritten within 30 days.</li>
            <li>It can&apos;t be undone.</li>
          </ul>
        </section>
      </div>
    </>
  );
}
