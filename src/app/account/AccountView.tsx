"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { deleteAccount, loadAccountInfo, unblockPlayer, type AccountInfo } from "@/app/actions/safety";
import { Field, inputClass } from "@/components/AuthForm";
import { ErrorLine, lineButton, smallLine } from "@/components/clans/ui";

export function AccountView() {
  const [info, setInfo] = useState<AccountInfo | null | undefined>(undefined);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    loadAccountInfo().then(setInfo).catch(() => setInfo(null));
  }, []);

  if (gone)
    return (
      <div className="py-8 text-center" role="status">
        <p className="text-title font-semibold">Your account is deleted</p>
        <p className="mt-2 text-caption text-text-secondary">Thanks for playing.</p>
      </div>
    );
  if (info === undefined) return <div className="h-40" />;
  if (info === null)
    return (
      <div>
        <p className="text-body text-text-secondary">Sign in to delete your account.</p>
        <Link href="/login" className={`mt-4 ${lineButton}`}>Sign in</Link>
      </div>
    );

  return (
    <div>
      {info.blocked.length > 0 && (
        <section className="mb-8">
          <h2 className="text-title font-semibold">Blocked players</h2>
          <ul className="mt-2 divide-y divide-hairline">
            {info.blocked.map((b) => (
              <li key={b.id} className="flex items-center justify-between py-3 text-body">
                @{b.username}
                <button
                  type="button"
                  className={smallLine}
                  onClick={async () => {
                    if (await unblockPlayer(b.id).catch(() => false)) setInfo({ ...info, blocked: info.blocked.filter((x) => x.id !== b.id) });
                  }}
                >
                  Unblock
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          const r = await deleteAccount(name).catch(() => "failed" as const);
          setBusy(false);
          if (r === "deleted") {
            setGone(true);
            // A full load clears everything the pages still remember.
            setTimeout(() => window.location.replace("/"), 2500);
          } else setError(r === "wrong_name" ? "That isn't your username." : "That didn't work. Please try again.");
        }}
      >
        <h2 className="text-title font-semibold">Delete account</h2>
        <Field label={`Type your username (${info.username}) to confirm`}>
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
        </Field>
        <button type="submit" disabled={busy || !name.trim()} className={`${lineButton} text-loss`}>{busy ? "One moment…" : "Delete my account for good"}</button>
        <ErrorLine>{error}</ErrorLine>
      </form>
    </div>
  );
}
