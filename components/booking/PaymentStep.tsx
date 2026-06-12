"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import { armSelloutRace, confirmBooking, fetchQuote } from "@/lib/api";
import { formatShort } from "@/lib/dates";
import { getRoom } from "@/lib/inventory";
import { useBookingStore } from "@/lib/store";
import { ApiError, type Quote } from "@/lib/types";
import { StepShell } from "./StepShell";
import { StickyBar, PrimaryButton } from "./StickyBar";

type PayPhase =
  | { kind: "idle" }
  | { kind: "confirming" } // optimistic — we already act like it worked
  | { kind: "failed"; message: string };

interface CardForm {
  name: string;
  number: string;
  expiry: string;
  cvc: string;
}

type CardErrors = Partial<Record<keyof CardForm, string>>;

function validateCard(card: CardForm): CardErrors {
  const errors: CardErrors = {};
  if (!card.name.trim()) errors.name = "Name on card is required";
  if (card.number.replace(/\s/g, "").length !== 16) errors.number = "Enter a 16-digit card number";
  if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(card.expiry)) errors.expiry = "MM/YY";
  if (!/^\d{3,4}$/.test(card.cvc)) errors.cvc = "3–4 digits";
  return errors;
}

function formatCardNumber(value: string): string {
  return value
    .replace(/\D/g, "")
    .slice(0, 16)
    .replace(/(\d{4})(?=\d)/g, "$1 ");
}

function formatExpiry(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

export function PaymentStep() {
  const draft = useBookingStore((s) => s.draft);
  const setConfirmation = useBookingStore((s) => s.setConfirmation);
  const evictRoom = useBookingStore((s) => s.evictRoom);
  const goBack = useBookingStore((s) => s.goBack);
  const reduce = useReducedMotion();

  const { checkIn, checkOut, roomId, extraIds, guest } = draft;

  const [quote, setQuote] = useState<Quote | null>(null);
  const [phase, setPhase] = useState<PayPhase>({ kind: "idle" });
  const [raceOn, setRaceOn] = useState(false);
  const [showCard, setShowCard] = useState(false);
  const [card, setCard] = useState<CardForm>({ name: "", number: "", expiry: "", cvc: "" });
  const [cardErrors, setCardErrors] = useState<CardErrors>({});
  const [nightsOpen, setNightsOpen] = useState(false);

  useEffect(() => {
    if (!roomId || !checkIn || !checkOut) return;
    let cancelled = false;
    fetchQuote(roomId, checkIn, checkOut, extraIds).then((q) => {
      if (!cancelled) setQuote(q);
    });
    return () => {
      cancelled = true;
    };
  }, [roomId, checkIn, checkOut, extraIds]);

  // Guard against the draft losing its room mid-exit (sellout rollback
  // clears roomId while this step is still animating out).
  if (!roomId) return null;

  const room = getRoom(roomId);

  async function pay() {
    if (!quote) return;
    // Optimistic: flip to the confirming state immediately — the UI commits
    // to success and only walks it back if the API disagrees.
    setPhase({ kind: "confirming" });
    armSelloutRace(raceOn);
    try {
      const confirmation = await confirmBooking(quote, guest);
      setConfirmation(confirmation);
    } catch (err) {
      if (err instanceof ApiError && err.code === "ROOM_SOLD_OUT") {
        setPhase({ kind: "failed", message: err.message });
      } else {
        setPhase({ kind: "failed", message: "Something went wrong. You have not been charged." });
      }
    }
  }

  function payWithCard() {
    const errors = validateCard(card);
    setCardErrors(errors);
    if (Object.keys(errors).length > 0) return;
    void pay();
  }

  const busy = phase.kind === "confirming";

  return (
    <StepShell title="Almost there" subtitle="You won't be charged — this is a demo. Even the money is fictional.">
      <button
        type="button"
        onClick={goBack}
        disabled={busy}
        className="mb-6 text-sm text-clay-600 underline-offset-4 hover:underline disabled:opacity-40"
      >
        ← Back to details
      </button>

      {/* ---- Trip summary ---- */}
      {!quote ? (
        <div aria-hidden className="space-y-3">
          <div className="skeleton h-5 w-48" />
          <div className="skeleton h-24 w-full" />
        </div>
      ) : (
        <div className="rounded-2xl bg-sand-100 p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="font-serif text-xl text-ink-900">{room.name}</h2>
            <p className="text-sm text-ink-500">
              {formatShort(quote.checkIn)} → {formatShort(quote.checkOut)}
            </p>
          </div>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt>
                <button
                  type="button"
                  onClick={() => setNightsOpen((v) => !v)}
                  aria-expanded={nightsOpen}
                  className="text-ink-700 underline decoration-sand-300 underline-offset-4 hover:decoration-clay-500"
                >
                  {quote.nights.length} night{quote.nights.length === 1 ? "" : "s"}
                </button>
              </dt>
              <dd className="text-ink-900">${quote.subtotal}</dd>
            </div>
            <AnimatePresence initial={false}>
              {nightsOpen ? (
                <motion.div
                  initial={reduce ? false : { height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={reduce ? undefined : { height: 0, opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="overflow-hidden"
                >
                  <ul className="space-y-1 border-l-2 border-sand-200 pl-3 text-ink-500">
                    {quote.nights.map((n) => (
                      <li key={n.date} className="flex justify-between">
                        <span>{formatShort(n.date)}</span>
                        <span>${n.price}</span>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              ) : null}
            </AnimatePresence>
            {quote.extras.map((e) => (
              <div key={e.id} className="flex justify-between">
                <dt className="text-ink-700">{e.name}</dt>
                <dd className="text-ink-900">${e.total}</dd>
              </div>
            ))}
            <div className="flex justify-between">
              <dt className="text-ink-700">Taxes &amp; fees</dt>
              <dd className="text-ink-900">${quote.taxesAndFees}</dd>
            </div>
            <div className="flex justify-between border-t border-sand-200 pt-2 text-base font-medium">
              <dt className="text-ink-900">Total</dt>
              <dd className="text-ink-900">${quote.total}</dd>
            </div>
          </dl>
        </div>
      )}

      {/* ---- Failure / rollback ---- */}
      <AnimatePresence>
        {phase.kind === "failed" ? (
          <motion.div
            role="alert"
            initial={reduce ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0 }}
            className="mt-6 rounded-2xl border-2 border-error-600/30 bg-error-600/5 p-5"
          >
            <p className="font-medium text-error-600">We couldn&rsquo;t complete your booking</p>
            <p className="mt-1 text-sm text-ink-700">{phase.message}</p>
            <p className="mt-1 text-sm text-ink-500">
              You haven&rsquo;t been charged. Your dates are still held in this session.
            </p>
            <button
              type="button"
              onClick={evictRoom}
              className="mt-4 rounded-full bg-ink-900 px-5 py-2.5 text-sm font-medium text-sand-50 transition-colors hover:bg-ink-700"
            >
              Choose another room
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* ---- Payment methods ---- */}
      <div className="mt-8 space-y-3" aria-busy={busy}>
        <button
          type="button"
          disabled={!quote || busy}
          onClick={() => void pay()}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-ink-900 py-4 text-sand-50 transition-all enabled:hover:bg-ink-700 enabled:active:scale-[0.99] disabled:opacity-40"
        >
          <AppleMark />
          <span className="font-medium">Pay</span>
        </button>
        <button
          type="button"
          disabled={!quote || busy}
          onClick={() => void pay()}
          className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-sand-200 bg-white py-4 text-ink-900 transition-all enabled:hover:border-sand-300 enabled:active:scale-[0.99] disabled:opacity-40"
        >
          <GoogleMark />
          <span className="font-medium">Pay</span>
        </button>

        <div className="flex items-center gap-3 py-1 text-xs uppercase tracking-wider text-ink-500">
          <span className="h-px flex-1 bg-sand-200" aria-hidden />
          or pay with card
          <span className="h-px flex-1 bg-sand-200" aria-hidden />
        </div>

        {!showCard ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => setShowCard(true)}
            className="w-full rounded-xl border-2 border-dashed border-sand-300 py-4 text-sm text-ink-700 transition-colors hover:border-clay-500 hover:text-clay-600"
          >
            Enter card details
          </button>
        ) : (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              payWithCard();
            }}
            className="space-y-4 rounded-2xl border-2 border-sand-200 p-5"
          >
            <CardField
              label="Name on card"
              name="cc-name"
              value={card.name}
              error={cardErrors.name}
              autoComplete="cc-name"
              onChange={(v) => setCard((c) => ({ ...c, name: v }))}
            />
            <CardField
              label="Card number"
              name="cc-number"
              value={card.number}
              error={cardErrors.number}
              autoComplete="cc-number"
              inputMode="numeric"
              placeholder="4242 4242 4242 4242"
              onChange={(v) => setCard((c) => ({ ...c, number: formatCardNumber(v) }))}
            />
            <div className="grid grid-cols-2 gap-4">
              <CardField
                label="Expiry"
                name="cc-exp"
                value={card.expiry}
                error={cardErrors.expiry}
                autoComplete="cc-exp"
                inputMode="numeric"
                placeholder="MM/YY"
                onChange={(v) => setCard((c) => ({ ...c, expiry: formatExpiry(v) }))}
              />
              <CardField
                label="CVC"
                name="cc-csc"
                value={card.cvc}
                error={cardErrors.cvc}
                autoComplete="cc-csc"
                inputMode="numeric"
                placeholder="123"
                onChange={(v) => setCard((c) => ({ ...c, cvc: v.replace(/\D/g, "").slice(0, 4) }))}
              />
            </div>
            <button
              type="button"
              onClick={() =>
                setCard({ name: "Mira Demo", number: "4242 4242 4242 4242", expiry: "12/28", cvc: "123" })
              }
              className="text-xs text-clay-600 underline-offset-4 hover:underline"
            >
              Fill with demo card
            </button>
          </form>
        )}
      </div>

      {/* ---- Engineering demo control ---- */}
      <details className="mt-10 rounded-xl border border-sand-200 p-4 text-sm">
        <summary className="cursor-pointer font-medium text-ink-700">
          For the engineers reviewing this demo
        </summary>
        <label className="mt-3 flex items-start gap-3">
          <input
            type="checkbox"
            checked={raceOn}
            onChange={(e) => setRaceOn(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-clay-600"
          />
          <span className="text-ink-700">
            <span className="font-medium">Simulate a booking race.</span> While your payment is in
            flight, another &ldquo;guest&rdquo; books the last {room.name} for your dates. The
            optimistic confirmation rolls back, the room is gone when you return to the room list,
            and you are never charged.
          </span>
        </label>
      </details>

      <StickyBar>
        <div className="min-w-0">
          <p className="text-sm text-ink-500">Total</p>
          <p className="text-sm font-medium text-ink-900" aria-live="polite">
            {quote ? `$${quote.total}` : "Updating…"}
          </p>
        </div>
        <PrimaryButton onClick={showCard ? payWithCard : () => void pay()} disabled={!quote} busy={busy}>
          {busy ? "Confirming…" : "Confirm & pay"}
        </PrimaryButton>
      </StickyBar>

      {/* Optimistic confirming veil */}
      <AnimatePresence>
        {busy ? (
          <motion.div
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduce ? undefined : { opacity: 0 }}
            className="fixed inset-0 z-40 grid place-items-center bg-sand-50/85 backdrop-blur-sm"
          >
            <div role="status" className="text-center">
              <span
                aria-hidden
                className="mx-auto block h-8 w-8 animate-spin rounded-full border-[3px] border-sand-300 border-t-clay-500"
              />
              <p className="mt-4 font-serif text-xl text-ink-900">Confirming your stay…</p>
              <p className="mt-1 text-sm text-ink-500">Holding {room.name} for you</p>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </StepShell>
  );
}

function CardField({
  label,
  name,
  value,
  error,
  onChange,
  autoComplete,
  inputMode,
  placeholder,
}: {
  label: string;
  name: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
  autoComplete?: string;
  inputMode?: "numeric";
  placeholder?: string;
}) {
  const errorId = `${name}-error`;
  return (
    <label className="block">
      <span className="text-sm font-medium text-ink-700">{label}</span>
      <input
        type="text"
        name={name}
        value={value}
        autoComplete={autoComplete}
        inputMode={inputMode}
        placeholder={placeholder}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(e) => onChange(e.target.value)}
        className={`mt-1.5 w-full rounded-xl border-2 bg-sand-50 px-4 py-3 text-ink-900 placeholder:text-ink-500/50 focus:outline-none ${
          error ? "border-error-600" : "border-sand-200 focus:border-clay-500"
        }`}
      />
      {error ? (
        <span id={errorId} role="alert" className="mt-1 block text-sm text-error-600">
          {error}
        </span>
      ) : null}
    </label>
  );
}

function AppleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
      <path d="M11.18 8.52c.02 2.06 1.81 2.75 1.83 2.76-.01.05-.28.98-.94 1.93-.57.83-1.16 1.65-2.09 1.67-.91.02-1.21-.54-2.25-.54s-1.37.52-2.23.56c-.9.03-1.58-.89-2.16-1.71C2.18 11.5 1.3 8.4 2.51 6.34c.6-1.02 1.67-1.67 2.83-1.69.88-.02 1.72.6 2.26.6.54 0 1.55-.74 2.62-.63.45.02 1.7.18 2.5 1.36-.06.04-1.5.88-1.54 2.54zM9.52 3.5c.48-.58.8-1.39.71-2.2-.69.03-1.52.46-2.02 1.04-.44.51-.83 1.34-.73 2.13.77.06 1.56-.39 2.04-.97z" />
    </svg>
  );
}

function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden>
      <path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.8-2.1 5.1-4.4 6.7v5.5h7.1c4.2-3.9 6.6-9.6 6.6-16.2z" />
      <path fill="#34A853" d="M24 46c6 0 11-2 14.6-5.3l-7.1-5.5c-2 1.3-4.5 2.1-7.5 2.1-5.8 0-10.7-3.9-12.4-9.2H4.3v5.7C7.9 41 15.4 46 24 46z" />
      <path fill="#FBBC05" d="M11.6 28.1c-.4-1.3-.7-2.7-.7-4.1s.3-2.8.7-4.1v-5.7H4.3C2.9 17 2 20.4 2 24s.9 7 2.3 9.8l7.3-5.7z" />
      <path fill="#EA4335" d="M24 10.8c3.3 0 6.2 1.1 8.5 3.3l6.3-6.3C35 4.1 30 2 24 2 15.4 2 7.9 7 4.3 14.2l7.3 5.7c1.7-5.2 6.6-9.1 12.4-9.1z" />
    </svg>
  );
}
