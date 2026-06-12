"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { Confirmation, GuestDetails, ISODate, RoomId } from "./types";
import {
  type BookingDraft,
  type Step,
  STEPS,
  clampStep,
  emptyDraft,
  maxReachableStep,
  nextStep,
  prevStep,
} from "./booking-machine";

interface BookingState {
  step: Step;
  /** Travel direction of the latest step change: 1 = forward, -1 = back. */
  direction: 1 | -1;
  draft: BookingDraft;
  /** True once the persisted session has been restored on the client. */
  hydrated: boolean;

  setDates: (checkIn: ISODate | null, checkOut: ISODate | null) => void;
  setRoom: (roomId: RoomId) => void;
  toggleExtra: (id: string) => void;
  setGuest: (guest: Partial<GuestDetails>) => void;
  setConfirmation: (confirmation: Confirmation) => void;
  goNext: () => void;
  goBack: () => void;
  goTo: (step: Step) => void;
  /** Sellout rollback: drop the room, return to the rooms step. */
  evictRoom: () => void;
  reset: () => void;
  markHydrated: () => void;
}

function withDirection(from: Step, to: Step): { step: Step; direction: 1 | -1 } {
  return { step: to, direction: STEPS.indexOf(to) >= STEPS.indexOf(from) ? 1 : -1 };
}

export const useBookingStore = create<BookingState>()(
  persist(
    (set) => ({
      step: "dates",
      direction: 1,
      draft: emptyDraft,
      hydrated: false,

      setDates: (checkIn, checkOut) =>
        set((s) => ({
          // Changing dates invalidates the chosen room — availability differs.
          draft: { ...s.draft, checkIn, checkOut, roomId: null },
        })),

      setRoom: (roomId) => set((s) => ({ draft: { ...s.draft, roomId } })),

      toggleExtra: (id) =>
        set((s) => ({
          draft: {
            ...s.draft,
            extraIds: s.draft.extraIds.includes(id)
              ? s.draft.extraIds.filter((e) => e !== id)
              : [...s.draft.extraIds, id],
          },
        })),

      setGuest: (guest) => set((s) => ({ draft: { ...s.draft, guest: { ...s.draft.guest, ...guest } } })),

      setConfirmation: (confirmation) =>
        set((s) => ({
          draft: { ...s.draft, confirmation },
          ...withDirection(s.step, "confirmation"),
        })),

      goNext: () =>
        set((s) => {
          const draft = s.draft;
          return withDirection(s.step, clampStep(nextStep(s.step), draft));
        }),

      goBack: () => set((s) => withDirection(s.step, prevStep(s.step))),

      goTo: (step) => set((s) => withDirection(s.step, clampStep(step, s.draft))),

      evictRoom: () =>
        set((s) => ({
          draft: { ...s.draft, roomId: null },
          ...withDirection(s.step, "rooms"),
        })),

      reset: () => set((s) => ({ draft: emptyDraft, ...withDirection(s.step, "dates") })),

      markHydrated: () =>
        set((s) => ({
          hydrated: true,
          // A persisted step may be stale relative to the draft — clamp it.
          step: clampStep(s.step, s.draft),
        })),
    }),
    {
      name: "casa-mira-booking",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ step: s.step, draft: s.draft }),
      onRehydrateStorage: () => (state) => {
        state?.markHydrated();
      },
    },
  ),
);

export { maxReachableStep };
