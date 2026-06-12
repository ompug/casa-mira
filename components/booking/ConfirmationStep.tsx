"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { formatLong } from "@/lib/dates";
import { getRoom } from "@/lib/inventory";
import { useBookingStore } from "@/lib/store";
import { StepShell } from "./StepShell";

export function ConfirmationStep() {
  const confirmation = useBookingStore((s) => s.draft.confirmation);
  const reset = useBookingStore((s) => s.reset);
  const reduce = useReducedMotion();

  // Cleared by reset() while this step animates out.
  if (!confirmation) return null;

  const { quote, guest, code } = confirmation;
  const room = getRoom(quote.roomId);

  return (
    <StepShell title="You're booked" subtitle="We just poured your welcome mezcal. Metaphorically.">
      <motion.div
        initial={reduce ? false : { opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, delay: 0.1 }}
        className="overflow-hidden rounded-2xl bg-ink-900 text-sand-50"
      >
        <div className="border-b border-sand-50/10 p-6">
          <p className="text-xs uppercase tracking-[0.2em] text-sand-300">Confirmation</p>
          <p className="mt-1 font-serif text-3xl">{code}</p>
        </div>
        <dl className="space-y-4 p-6 text-sm">
          <div>
            <dt className="text-sand-300">Room</dt>
            <dd className="mt-0.5 font-serif text-xl">{room.name}</dd>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <dt className="text-sand-300">Check-in</dt>
              <dd className="mt-0.5">{formatLong(quote.checkIn)}</dd>
              <dd className="text-sand-300">from 3 pm</dd>
            </div>
            <div>
              <dt className="text-sand-300">Check-out</dt>
              <dd className="mt-0.5">{formatLong(quote.checkOut)}</dd>
              <dd className="text-sand-300">
                {quote.extras.some((e) => e.id === "late-checkout") ? "by 2 pm (late checkout)" : "by noon"}
              </dd>
            </div>
          </div>
          {quote.extras.length > 0 ? (
            <div>
              <dt className="text-sand-300">Extras</dt>
              <dd className="mt-0.5">{quote.extras.map((e) => e.name).join(" · ")}</dd>
            </div>
          ) : null}
          <div className="flex items-baseline justify-between border-t border-sand-50/10 pt-4">
            <dt className="text-sand-300">Charged to your imaginary card</dt>
            <dd className="font-serif text-2xl">${quote.total}</dd>
          </div>
        </dl>
      </motion.div>

      <p className="mt-6 text-sm text-ink-500">
        A confirmation is on its way to <span className="font-medium text-ink-700">{guest.email}</span>
        {" "}— or it would be, if any of this were real. Directions, a packing list, and the
        stargazing forecast arrive a week before your stay.
      </p>

      <div className="mt-10 flex flex-wrap items-center gap-4">
        <Link
          href="/"
          className="rounded-full bg-clay-500 px-7 py-3.5 text-sm font-medium text-sand-50 transition-colors hover:bg-clay-600"
        >
          Back to Casa Mira
        </Link>
        <button
          type="button"
          onClick={reset}
          className="text-sm text-clay-600 underline-offset-4 hover:underline"
        >
          Book another stay
        </button>
      </div>
    </StepShell>
  );
}
