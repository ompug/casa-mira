"use client";

import Link from "next/link";
import { AnimatePresence } from "framer-motion";
import { useEffect, useSyncExternalStore } from "react";
import type { Step } from "@/lib/booking-machine";
import { useBookingStore } from "@/lib/store";
import { Stepper } from "@/components/booking/Stepper";
import { StepDirectionContext } from "@/components/booking/StepShell";
import { DatesStep, prefetchCalendar } from "@/components/booking/DatesStep";
import { RoomsStep } from "@/components/booking/RoomsStep";
import { ExtrasStep } from "@/components/booking/ExtrasStep";
import { PaymentStep } from "@/components/booking/PaymentStep";
import { ConfirmationStep } from "@/components/booking/ConfirmationStep";

const STEP_COMPONENTS: Record<Step, React.ComponentType> = {
  dates: DatesStep,
  rooms: RoomsStep,
  extras: ExtrasStep,
  payment: PaymentStep,
  confirmation: ConfirmationStep,
};

const emptySubscribe = () => () => {};

export default function BookPage() {
  const step = useBookingStore((s) => s.step);
  const direction = useBookingStore((s) => s.direction);
  const hydrated = useBookingStore((s) => s.hydrated);

  // The store rehydrates from localStorage synchronously on the client, so
  // the first client render would mismatch the server-rendered skeleton.
  // useSyncExternalStore gives us an SSR-consistent "mounted" signal.
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const ready = mounted && hydrated;

  // Warm the availability cache the moment the flow mounts, so the calendar
  // is usually ready before the user finishes reading the heading.
  useEffect(() => {
    void prefetchCalendar();
  }, []);

  const StepComponent = STEP_COMPONENTS[step];

  return (
    <main className="flex-1">
      <header className="flex items-center justify-between px-6 py-5 sm:px-10">
        <Link href="/" className="font-serif text-xl tracking-wide text-ink-900">
          Casa Mira
        </Link>
        <Link href="/" className="text-sm text-ink-500 underline-offset-4 hover:underline">
          Exit booking
        </Link>
      </header>

      {ready ? (
        <StepDirectionContext.Provider value={direction}>
          <Stepper />
          <AnimatePresence mode="wait">
            <StepComponent key={step} />
          </AnimatePresence>
        </StepDirectionContext.Provider>
      ) : (
        <div aria-hidden className="mx-auto w-full max-w-2xl space-y-4 px-6 pt-12">
          <div className="skeleton h-9 w-64" />
          <div className="skeleton h-4 w-80" />
          <div className="skeleton h-72 w-full" />
        </div>
      )}
    </main>
  );
}
