import type { ReactNode } from "react";
import { AccountButton } from "./AccountButton";
import { Balance } from "./Balance";

/** Screen header: one title, the coin balance and the account button. */
export function Header({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <header className="sticky top-0 z-20 border-b border-hairline bg-bg/92 backdrop-blur-xl" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <div className="mx-auto flex h-14 max-w-[560px] items-center gap-3 px-5">
        <div className="min-w-0 flex-1 truncate">{title}</div>
        <Balance />
        <AccountButton />
      </div>
      {children}
    </header>
  );
}

export function Wordmark() {
  return <span className="font-display text-title font-extrabold tracking-[-0.01em] [font-stretch:112%]">FUTERO</span>;
}
