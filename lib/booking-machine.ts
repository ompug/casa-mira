import type { Confirmation, GuestDetails, ISODate, RoomId } from "./types";
import { diffNights, isBefore, today } from "./dates";
import { MAX_STAY_NIGHTS } from "./inventory";

/**
 * The booking flow as an explicit state machine. Components never decide
 * "what comes next" — they ask the machine. This keeps back-navigation,
 * deep-link guards, and rollback (e.g. after a sellout) in one place.
 */

export const STEPS = ["dates", "rooms", "extras", "payment", "confirmation"] as const;
export type Step = (typeof STEPS)[number];

export const STEP_LABELS: Record<Step, string> = {
  dates: "Dates",
  rooms: "Room",
  extras: "Details",
  payment: "Payment",
  confirmation: "Confirmed",
};

export interface BookingDraft {
  checkIn: ISODate | null;
  checkOut: ISODate | null;
  roomId: RoomId | null;
  extraIds: string[];
  guest: GuestDetails;
  confirmation: Confirmation | null;
}

export const emptyDraft: BookingDraft = {
  checkIn: null,
  checkOut: null,
  roomId: null,
  extraIds: [],
  guest: { firstName: "", lastName: "", email: "", notes: "" },
  confirmation: null,
};

export function hasValidDates(draft: BookingDraft): boolean {
  if (!draft.checkIn || !draft.checkOut) return false;
  if (!isBefore(draft.checkIn, draft.checkOut)) return false;
  if (isBefore(draft.checkIn, today())) return false;
  return diffNights(draft.checkIn, draft.checkOut) <= MAX_STAY_NIGHTS;
}

export type GuestErrors = Partial<Record<keyof GuestDetails, string>>;

export function validateGuest(guest: GuestDetails): GuestErrors {
  const errors: GuestErrors = {};
  if (!guest.firstName.trim()) errors.firstName = "First name is required";
  if (!guest.lastName.trim()) errors.lastName = "Last name is required";
  if (!guest.email.trim()) {
    errors.email = "Email is required";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guest.email)) {
    errors.email = "Enter a valid email address";
  }
  return errors;
}

/** The furthest step the draft is allowed to be on. */
export function maxReachableStep(draft: BookingDraft): Step {
  if (draft.confirmation) return "confirmation";
  if (!hasValidDates(draft)) return "dates";
  if (!draft.roomId) return "rooms";
  if (Object.keys(validateGuest(draft.guest)).length > 0) return "extras";
  return "payment";
}

export function canEnter(step: Step, draft: BookingDraft): boolean {
  return STEPS.indexOf(step) <= STEPS.indexOf(maxReachableStep(draft));
}

export function nextStep(step: Step): Step {
  return STEPS[Math.min(STEPS.indexOf(step) + 1, STEPS.length - 1)];
}

export function prevStep(step: Step): Step {
  return STEPS[Math.max(STEPS.indexOf(step) - 1, 0)];
}

/** Clamp a (possibly stale, persisted) step to what the draft supports. */
export function clampStep(step: Step, draft: BookingDraft): Step {
  return canEnter(step, draft) ? step : maxReachableStep(draft);
}
