"use client";

import type { ReactNode } from "react";

/** Fixed bottom action bar — the one-thumb zone on mobile. */
export function StickyBar({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-sand-200 bg-sand-50/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-4 px-6 py-4">
        {children}
      </div>
    </div>
  );
}

export function PrimaryButton({
  children,
  onClick,
  disabled,
  busy,
  type = "button",
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  busy?: boolean;
  type?: "button" | "submit";
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || busy}
      className="relative shrink-0 rounded-full bg-clay-500 px-7 py-3.5 text-sm font-medium text-sand-50 transition-all enabled:hover:bg-clay-600 enabled:active:scale-[0.98] disabled:opacity-40"
    >
      <span className={busy ? "invisible" : undefined}>{children}</span>
      {busy ? (
        <span className="absolute inset-0 grid place-items-center" aria-hidden>
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-sand-50/40 border-t-sand-50" />
        </span>
      ) : null}
    </button>
  );
}
