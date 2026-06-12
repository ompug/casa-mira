"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { fetchRoomOffers, type RoomOffer } from "@/lib/api";
import { diffNights, formatShort } from "@/lib/dates";
import { ROOMS, getRoom } from "@/lib/inventory";
import { useBookingStore } from "@/lib/store";
import { StepShell } from "./StepShell";
import { StickyBar, PrimaryButton } from "./StickyBar";

export function RoomsStep() {
  const checkIn = useBookingStore((s) => s.draft.checkIn);
  const checkOut = useBookingStore((s) => s.draft.checkOut);
  const roomId = useBookingStore((s) => s.draft.roomId);
  const setRoom = useBookingStore((s) => s.setRoom);
  const goNext = useBookingStore((s) => s.goNext);
  const goBack = useBookingStore((s) => s.goBack);

  // Offers are keyed to the date range they were fetched for, so a stale
  // result is simply ignored at render time — no "clear then refill" state.
  const [result, setResult] = useState<{ key: string; offers: RoomOffer[] } | null>(null);

  useEffect(() => {
    if (!checkIn || !checkOut) return;
    let cancelled = false;
    const key = `${checkIn}:${checkOut}`;
    fetchRoomOffers(checkIn, checkOut).then((data) => {
      if (!cancelled) setResult({ key, offers: data });
    });
    return () => {
      cancelled = true;
    };
  }, [checkIn, checkOut]);

  // The draft can lose its dates while this step plays its exit animation
  // (e.g. a reset) — render nothing rather than dereferencing missing state.
  if (!checkIn || !checkOut) return null;

  const offers = result?.key === `${checkIn}:${checkOut}` ? result.offers : null;
  const nights = diffNights(checkIn, checkOut);
  const selected = offers?.find((o) => o.roomId === roomId);

  return (
    <StepShell
      title="Choose your room"
      subtitle={`${formatShort(checkIn)} → ${formatShort(checkOut)} · ${nights} night${nights === 1 ? "" : "s"}`}
    >
      <button
        type="button"
        onClick={goBack}
        className="mb-6 text-sm text-clay-600 underline-offset-4 hover:underline"
      >
        ← Change dates
      </button>

      <div role="radiogroup" aria-label="Room type" className="space-y-5">
        {!offers
          ? ROOMS.map((r) => <RoomSkeleton key={r.id} />)
          : offers.map((offer) => {
              const room = getRoom(offer.roomId);
              const soldOut = offer.unitsLeft === 0;
              const isSelected = roomId === offer.roomId;
              return (
                <button
                  key={offer.roomId}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={soldOut}
                  onClick={() => setRoom(offer.roomId)}
                  className={`block w-full overflow-hidden rounded-2xl border-2 text-left transition-all duration-200 ${
                    isSelected
                      ? "border-clay-500 bg-sand-100"
                      : soldOut
                        ? "border-transparent bg-sand-100 opacity-55"
                        : "border-transparent bg-sand-100 hover:border-sand-300"
                  }`}
                >
                  <div className="relative aspect-[5/3] sm:aspect-[3/1]">
                    <Image
                      src={room.image}
                      alt={`${room.name} — ${room.tagline}`}
                      fill
                      sizes="(min-width: 640px) 640px, 100vw"
                      className="object-cover"
                    />
                    {offer.unitsLeft === 1 && !soldOut ? (
                      <span className="absolute left-3 top-3 rounded-full bg-ink-900/85 px-3 py-1 text-xs font-medium text-sand-50">
                        Last one for your dates
                      </span>
                    ) : null}
                    {soldOut ? (
                      <span className="absolute left-3 top-3 rounded-full bg-ink-900/85 px-3 py-1 text-xs font-medium text-sand-50">
                        Sold out for your dates
                      </span>
                    ) : null}
                  </div>
                  <div className="p-5">
                    <div className="flex items-baseline justify-between gap-3">
                      <h2 className="font-serif text-2xl text-ink-900">{room.name}</h2>
                      {!soldOut ? (
                        <p className="shrink-0 text-right">
                          <span className="font-medium text-ink-900">${offer.avgNightly}</span>
                          <span className="text-sm text-ink-500"> / night</span>
                        </p>
                      ) : null}
                    </div>
                    <p className="mt-1 text-sm text-ink-500">
                      Sleeps {room.sleeps} · {room.sqft} sq ft
                    </p>
                    <p className="mt-3 text-sm leading-relaxed text-ink-700">{room.description}</p>
                    <ul className="mt-4 flex flex-wrap gap-2">
                      {room.amenities.map((a) => (
                        <li
                          key={a}
                          className="rounded-full bg-sand-50 px-3 py-1 text-xs text-ink-700"
                        >
                          {a}
                        </li>
                      ))}
                    </ul>
                    {!soldOut ? (
                      <p className="mt-4 text-sm font-medium text-clay-600">
                        ${offer.total} total for {nights} night{nights === 1 ? "" : "s"}
                      </p>
                    ) : null}
                  </div>
                </button>
              );
            })}
      </div>

      <StickyBar>
        <div className="min-w-0" aria-live="polite">
          {selected ? (
            <>
              <p className="truncate text-sm font-medium text-ink-900">
                {getRoom(selected.roomId).name}
              </p>
              <p className="text-sm text-ink-500">
                ${selected.total} · {nights} night{nights === 1 ? "" : "s"}
              </p>
            </>
          ) : (
            <p className="text-sm text-ink-500">Select a room</p>
          )}
        </div>
        <PrimaryButton onClick={goNext} disabled={!selected}>
          Continue
        </PrimaryButton>
      </StickyBar>
    </StepShell>
  );
}

function RoomSkeleton() {
  return (
    <div aria-hidden className="overflow-hidden rounded-2xl bg-sand-100">
      <div className="skeleton aspect-[5/3] rounded-none sm:aspect-[3/1]" />
      <div className="space-y-3 p-5">
        <div className="skeleton h-6 w-40" />
        <div className="skeleton h-4 w-24" />
        <div className="skeleton h-4 w-full" />
      </div>
    </div>
  );
}
