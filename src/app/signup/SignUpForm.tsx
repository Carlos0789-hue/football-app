"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Field, inputClass, PrimaryButton } from "@/components/AuthForm";
import { isAdult, isValidDate, toIso, USERNAME } from "@/lib/auth/age";
import { createClient } from "@/lib/supabase/client";

const BLOCK_KEY = "futero.age.blocked";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

type Stage = "form" | "check-email" | "blocked";

export function SignUpForm() {
  const [stage, setStage] = useState<Stage>("form");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [day, setDay] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [terms, setTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [thisYear, setThisYear] = useState<number | null>(null);
  const [invitedBy, setInvitedBy] = useState<string | null>(null);

  // A device that entered an under-18 birth date stays blocked.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (localStorage.getItem(BLOCK_KEY)) setStage("blocked");
    setThisYear(new Date().getFullYear());
    const ref = new URLSearchParams(window.location.search).get("ref");
    if (ref && USERNAME.test(ref.toLowerCase())) setInvitedBy(ref.toLowerCase());
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const uname = username.trim().toLowerCase();
    if (!USERNAME.test(uname)) return setError("Usernames are 3–20 characters: lowercase letters, numbers and _.");
    if (password.length < 8) return setError("Use at least 8 characters for your password.");
    const birth = { year: Number(year), month: Number(month), day: Number(day) };
    if (!isValidDate(birth)) return setError("Enter your full date of birth.");
    if (!terms) return setError("Please accept the Terms and Privacy Policy.");
    if (!isAdult(birth)) {
      localStorage.setItem(BLOCK_KEY, "1");
      setStage("blocked");
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { data: free, error: rpcError } = await supabase.rpc("username_available", { p_username: uname });
      if (rpcError) throw rpcError;
      if (!free) {
        setError("That username is taken.");
        return;
      }
      const { error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: { username: uname, display_name: uname, birth_date: toIso(birth), ...(invitedBy ? { invited_by: invitedBy } : {}) },
        },
      });
      if (signUpError) {
        setError(/registered|exists/i.test(signUpError.message) ? "There's already an account with this email. Sign in instead." : "Sign-up didn't work. Check your details and try again.");
        return;
      }
      setStage("check-email");
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (stage === "blocked") {
    return (
      <div className="py-10 text-center">
        <p className="text-title font-semibold">Futero is for adults only</p>
        <p className="mx-auto mt-2 max-w-[320px] text-caption text-text-secondary">You need to be 18 or older to create an account.</p>
      </div>
    );
  }

  if (stage === "check-email") {
    return (
      <div className="animate-rise py-10 text-center">
        <p className="text-title font-semibold">Check your email</p>
        <p className="mx-auto mt-2 max-w-[320px] text-caption text-text-secondary">
          We sent a link to <span className="font-semibold text-text">{email.trim()}</span>. Tap it to finish signing up and collect your 1,000 welcome coins.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {invitedBy && <p className="rounded-[var(--radius-sm)] border border-hairline px-3.5 py-2.5 text-caption text-text-secondary">Invited by <span className="font-semibold text-text">@{invitedBy}</span></p>}
      <Field label="Email">
        <input className={inputClass} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Field label="Password" hint="At least 8 characters.">
        <input className={inputClass} type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      <Field label="Username" hint="This is how friends find you.">
        <input className={inputClass} autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={20} required value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} />
      </Field>
      <fieldset>
        <legend className="mb-1.5 block text-caption font-medium text-text-secondary">Date of birth</legend>
        <div className="grid grid-cols-[1fr_1.6fr_1.2fr] gap-2">
          <select aria-label="Day" className={inputClass} value={day} onChange={(e) => setDay(e.target.value)}>
            <option value="">Day</option>
            {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <select aria-label="Month" className={inputClass} value={month} onChange={(e) => setMonth(e.target.value)}>
            <option value="">Month</option>
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>{m}</option>
            ))}
          </select>
          <select aria-label="Year" className={inputClass} value={year} onChange={(e) => setYear(e.target.value)}>
            <option value="">Year</option>
            {(thisYear ? Array.from({ length: 100 }, (_, i) => thisYear - i) : []).map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      </fieldset>
      <label className="flex items-start gap-3 pt-1 text-caption text-text-secondary">
        <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--text)]" />
        <span>
          I accept the <Link href="/legal/terms" className="text-text underline">Terms</Link> and <Link href="/legal/privacy" className="text-text underline">Privacy Policy</Link>.
        </span>
      </label>
      {error && <p className="text-caption text-loss" role="alert">{error}</p>}
      <PrimaryButton busy={busy}>Create account</PrimaryButton>
      <p className="text-center text-caption text-text-secondary">
        Already have an account? <Link href="/login" className="font-semibold text-text">Sign in</Link>
      </p>
    </form>
  );
}
