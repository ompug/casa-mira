"use client";

import { STEPS, STEP_LABELS, canEnter } from "@/lib/booking-machine";
import { useBookingStore } from "@/lib/store";

/**
 * Step indicator. Completed steps are real buttons (you can go back);
 * future steps are inert. The current step is announced via aria-current.
 */
export function Stepper() {
  const step = useBookingStore((s) => s.step);
  const draft = useBookingStore((s) => s.draft);
  const goTo = useBookingStore((s) => s.goTo);

  const currentIdx = STEPS.indexOf(step);
  const visible = STEPS.filter((s) => s !== "confirmation");
  if (step === "confirmation") return null;

  return (
    <nav aria-label="Booking progress" className="px-6 pt-5">
      <ol className="mx-auto flex max-w-2xl items-center gap-2">
        {visible.map((s, i) => {
          const isCurrent = s === step;
          const isPast = i < currentIdx;
          const reachable = canEnter(s, draft) && !isCurrent;
          return (
            <li key={s} className="flex flex-1 flex-col gap-1.5">
              <button
                type="button"
                disabled={!reachable}
                onClick={() => goTo(s)}
                aria-current={isCurrent ? "step" : undefined}
                className={`group flex flex-col gap-1.5 text-left ${
                  reachable ? "cursor-pointer" : "cursor-default"
                }`}
              >
                <span
                  aria-hidden
                  className={`h-1 w-full rounded-full transition-colors duration-300 ${
                    isCurrent || isPast ? "bg-clay-500" : "bg-sand-200"
                  } ${reachable ? "group-hover:bg-clay-600" : ""}`}
                />
                <span
                  className={`text-[11px] font-medium uppercase tracking-wider ${
                    isCurrent ? "text-ink-900" : "text-ink-500"
                  }`}
                >
                  {STEP_LABELS[s]}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
