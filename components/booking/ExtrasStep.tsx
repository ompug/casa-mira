"use client";

import { useEffect, useRef, useState } from "react";
import { fetchQuote } from "@/lib/api";
import { diffNights } from "@/lib/dates";
import { EXTRAS, getRoom } from "@/lib/inventory";
import { type GuestErrors, validateGuest } from "@/lib/booking-machine";
import { useBookingStore } from "@/lib/store";
import type { GuestDetails } from "@/lib/types";
import { StepShell } from "./StepShell";
import { StickyBar, PrimaryButton } from "./StickyBar";

export function ExtrasStep() {
  const draft = useBookingStore((s) => s.draft);
  const toggleExtra = useBookingStore((s) => s.toggleExtra);
  const setGuest = useBookingStore((s) => s.setGuest);
  const goNext = useBookingStore((s) => s.goNext);
  const goBack = useBookingStore((s) => s.goBack);

  const { checkIn, checkOut, roomId, extraIds, guest } = draft;

  const [total, setTotal] = useState<number | null>(null);
  const [errors, setErrors] = useState<GuestErrors>({});
  const formRef = useRef<HTMLFormElement>(null);

  // Quote recalculates whenever the extras selection changes. The request is
  // cancellable so a stale (slower) response can never overwrite a newer one.
  useEffect(() => {
    if (!roomId || !checkIn || !checkOut) return;
    let cancelled = false;
    fetchQuote(roomId, checkIn, checkOut, extraIds).then((q) => {
      if (!cancelled) setTotal(q.total);
    });
    return () => {
      cancelled = true;
    };
  }, [roomId, checkIn, checkOut, extraIds]);

  // Guard against the draft being cleared while this step animates out.
  if (!roomId || !checkIn || !checkOut) return null;

  const nights = diffNights(checkIn, checkOut);
  const room = getRoom(roomId);

  function blurValidate(field: keyof GuestDetails) {
    const fieldErrors = validateGuest(guest);
    setErrors((prev) => ({ ...prev, [field]: fieldErrors[field] }));
  }

  function submit() {
    const all = validateGuest(guest);
    setErrors(all);
    const firstError = (Object.keys(all) as (keyof GuestDetails)[])[0];
    if (firstError) {
      formRef.current
        ?.querySelector<HTMLInputElement>(`[name="${firstError}"]`)
        ?.focus();
      return;
    }
    goNext();
  }

  return (
    <StepShell title="Make it yours" subtitle={`${room.name} · ${nights} night${nights === 1 ? "" : "s"}`}>
      <button
        type="button"
        onClick={goBack}
        className="mb-6 text-sm text-clay-600 underline-offset-4 hover:underline"
      >
        ← Change room
      </button>

      <fieldset>
        <legend className="font-serif text-xl text-ink-900">A few extras</legend>
        <div className="mt-4 space-y-3">
          {EXTRAS.map((extra) => {
            const on = extraIds.includes(extra.id);
            const price = extra.per === "night" ? extra.price * nights : extra.price;
            return (
              <label
                key={extra.id}
                className={`flex cursor-pointer items-start gap-4 rounded-xl border-2 p-4 transition-colors ${
                  on ? "border-clay-500 bg-sand-100" : "border-sand-200 hover:border-sand-300"
                }`}
              >
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => toggleExtra(extra.id)}
                  className="mt-1 h-4 w-4 accent-clay-600"
                />
                <span className="flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="font-medium text-ink-900">{extra.name}</span>
                    <span className="shrink-0 text-sm text-ink-700">
                      ${price}
                      {extra.per === "night" ? (
                        <span className="text-ink-500"> (${extra.price}/night)</span>
                      ) : null}
                    </span>
                  </span>
                  <span className="mt-0.5 block text-sm text-ink-500">{extra.description}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <form
        ref={formRef}
        className="mt-10"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <h2 className="font-serif text-xl text-ink-900">Who&rsquo;s coming?</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field
            label="First name"
            name="firstName"
            autoComplete="given-name"
            value={guest.firstName}
            error={errors.firstName}
            onChange={(v) => setGuest({ firstName: v })}
            onBlur={() => blurValidate("firstName")}
          />
          <Field
            label="Last name"
            name="lastName"
            autoComplete="family-name"
            value={guest.lastName}
            error={errors.lastName}
            onChange={(v) => setGuest({ lastName: v })}
            onBlur={() => blurValidate("lastName")}
          />
          <div className="sm:col-span-2">
            <Field
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              value={guest.email}
              error={errors.email}
              onChange={(v) => setGuest({ email: v })}
              onBlur={() => blurValidate("email")}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block">
              <span className="text-sm font-medium text-ink-700">
                Anything we should know? <span className="text-ink-500">(optional)</span>
              </span>
              <textarea
                name="notes"
                rows={3}
                value={guest.notes}
                onChange={(e) => setGuest({ notes: e.target.value })}
                className="mt-1.5 w-full rounded-xl border-2 border-sand-200 bg-sand-50 px-4 py-3 text-ink-900 placeholder:text-ink-500/60 focus:border-clay-500 focus:outline-none"
                placeholder="Allergies, arrival time, a birthday…"
              />
            </label>
          </div>
        </div>
        {/* Submit via the sticky bar; hidden submit keeps Enter-to-submit working. */}
        <button type="submit" className="sr-only">
          Continue to payment
        </button>
      </form>

      <StickyBar>
        <div className="min-w-0">
          <p className="text-sm text-ink-500">Trip total</p>
          <p aria-live="polite" className="text-sm font-medium text-ink-900">
            {total === null ? "Updating…" : `$${total} incl. taxes`}
          </p>
        </div>
        <PrimaryButton onClick={submit}>Continue to payment</PrimaryButton>
      </StickyBar>
    </StepShell>
  );
}

function Field({
  label,
  name,
  value,
  error,
  onChange,
  onBlur,
  type = "text",
  autoComplete,
}: {
  label: string;
  name: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  type?: string;
  autoComplete?: string;
}) {
  const errorId = `${name}-error`;
  return (
    <label className="block">
      <span className="text-sm font-medium text-ink-700">{label}</span>
      <input
        type={type}
        name={name}
        value={value}
        autoComplete={autoComplete}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        className={`mt-1.5 w-full rounded-xl border-2 bg-sand-50 px-4 py-3 text-ink-900 focus:outline-none ${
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
