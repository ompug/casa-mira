import {
  ApiError,
  type Confirmation,
  type GuestDetails,
  type ISODate,
  type NightRate,
  type Quote,
  type RoomId,
} from "./types";
import { EXTRAS, TAX_RATE, buildAvailability, cheapestPrice, getRoom } from "./inventory";
import { diffNights, nightsOf, today, addDays } from "./dates";
import { BOOKING_WINDOW_DAYS } from "./inventory";

/**
 * Simulated inventory API.
 *
 * Everything a real booking engine's backend would do is modeled here with
 * realistic latency and failure modes, so the UI layer is written exactly as
 * it would be against a network service: async, cancellable, and never
 * trusting that what it rendered a second ago is still true.
 */

const LATENCY: Record<string, [number, number]> = {
  calendar: [350, 700],
  rooms: [450, 900],
  quote: [200, 450],
  confirm: [1100, 1800],
};

function sleep(range: [number, number]): Promise<void> {
  const ms = range[0] + Math.random() * (range[1] - range[0]);
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Session-scoped inventory overrides — when the simulated "other guest" takes
 * a room, these nights are zeroed so every later read agrees the room is gone.
 */
const stolenNights = new Set<string>();

function applyOverrides(roomId: RoomId, night: NightRate): NightRate {
  if (stolenNights.has(`${roomId}:${night.date}`)) return { ...night, unitsLeft: 0 };
  return night;
}

/**
 * Race simulation switch. Armed from the payment step's demo control: the
 * next confirm attempt will lose the last unit to a concurrent "guest"
 * mid-request, exercising the optimistic-UI rollback path.
 */
let raceArmed = false;

export function armSelloutRace(on: boolean) {
  raceArmed = on;
}

export function isRaceArmed() {
  return raceArmed;
}

export interface CalendarDay {
  date: ISODate;
  cheapest: number;
  available: boolean;
}

/** Calendar heat-map data for the whole booking window. */
export async function fetchCalendar(): Promise<CalendarDay[]> {
  await sleep(LATENCY.calendar);
  const out: CalendarDay[] = [];
  let d = today();
  for (let i = 0; i < BOOKING_WINDOW_DAYS; i++) {
    const { price, anyAvailable } = cheapestPrice(d);
    out.push({ date: d, cheapest: price, available: anyAvailable });
    d = addDays(d, 1);
  }
  return out;
}

export interface RoomOffer {
  roomId: RoomId;
  /** Average nightly price for the requested stay. */
  avgNightly: number;
  total: number;
  /** Lowest unitsLeft across the stay; 0 = not bookable. */
  unitsLeft: number;
}

/** Offers for every room for a date range. */
export async function fetchRoomOffers(checkIn: ISODate, checkOut: ISODate): Promise<RoomOffer[]> {
  await sleep(LATENCY.rooms);
  const nights = nightsOf(checkIn, checkOut);
  return ["casita-sol", "casita-luna", "hacienda"].map((id) => {
    const roomId = id as RoomId;
    const availability = buildAvailability(roomId);
    let total = 0;
    let minUnits = Infinity;
    for (const n of nights) {
      const rate = applyOverrides(roomId, availability.nights[n]);
      total += rate.price;
      minUnits = Math.min(minUnits, rate.unitsLeft);
    }
    return {
      roomId,
      avgNightly: Math.round(total / nights.length),
      total,
      unitsLeft: minUnits === Infinity ? 0 : minUnits,
    };
  });
}

export async function fetchQuote(
  roomId: RoomId,
  checkIn: ISODate,
  checkOut: ISODate,
  extraIds: string[],
): Promise<Quote> {
  await sleep(LATENCY.quote);
  const availability = buildAvailability(roomId);
  const nights = nightsOf(checkIn, checkOut).map((date) => ({
    date,
    price: applyOverrides(roomId, availability.nights[date]).price,
  }));
  const subtotal = nights.reduce((s, n) => s + n.price, 0);
  const nightCount = diffNights(checkIn, checkOut);
  const extras = extraIds
    .map((id) => EXTRAS.find((e) => e.id === id))
    .filter((e) => e !== undefined)
    .map((e) => ({
      id: e.id,
      name: e.name,
      total: e.per === "night" ? e.price * nightCount : e.price,
    }));
  const extrasTotal = extras.reduce((s, e) => s + e.total, 0);
  const taxesAndFees = Math.round((subtotal + extrasTotal) * TAX_RATE);
  return {
    roomId,
    checkIn,
    checkOut,
    nights,
    subtotal,
    extras,
    taxesAndFees,
    total: subtotal + extrasTotal + taxesAndFees,
  };
}

/**
 * Confirm the booking. Latency is intentionally long enough that the UI must
 * show an optimistic confirmation state. If the sellout race is armed, a
 * concurrent "guest" takes the last unit mid-request: the API zeroes the
 * inventory for those nights and rejects, forcing the client to roll back.
 */
export async function confirmBooking(quote: Quote, guest: GuestDetails): Promise<Confirmation> {
  await sleep(LATENCY.confirm);

  if (raceArmed) {
    raceArmed = false;
    for (const n of quote.nights) stolenNights.add(`${quote.roomId}:${n.date}`);
    throw new ApiError(
      "ROOM_SOLD_OUT",
      `${getRoom(quote.roomId).name} was just booked by another guest for your dates.`,
    );
  }

  const code = `CM-${quote.checkIn.replaceAll("-", "").slice(2)}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;
  return {
    code,
    confirmedAt: new Date().toISOString(),
    quote,
    guest,
  };
}
