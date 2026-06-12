import type { Extra, ISODate, NightRate, Room, RoomAvailability, RoomId } from "./types";
import { addDays, parseISO, today } from "./dates";

export const ROOMS: Room[] = [
  {
    id: "casita-sol",
    name: "Casita Sol",
    tagline: "Morning light, garden view",
    description:
      "Our most-loved room. Clay plaster walls, a queen bed in washed linen, and a window that catches the first sun over the garden.",
    image: "/images/room-casita-sol.png",
    sleeps: 2,
    sqft: 320,
    basePrice: 240,
    amenities: ["Queen bed", "Rain shower", "Garden view", "Ceramic fireplace"],
    units: 6,
  },
  {
    id: "casita-luna",
    name: "Casita Luna",
    tagline: "Private patio, open desert",
    description:
      "Glass doors open the whole room onto a private patio facing unbroken desert. Built for slow evenings and the bright band of the Milky Way.",
    image: "/images/room-casita-luna.png",
    sleeps: 2,
    sqft: 410,
    basePrice: 340,
    amenities: ["King bed", "Private patio", "Outdoor shower", "Telescope"],
    units: 4,
  },
  {
    id: "hacienda",
    name: "The Hacienda",
    tagline: "A house of its own",
    description:
      "The original homestead — a living room under beamed ceilings, a soaking tub with a mountain view, and room for four. The whole west wing is yours.",
    image: "/images/room-hacienda.png",
    sleeps: 4,
    sqft: 780,
    basePrice: 520,
    amenities: ["King + day beds", "Soaking tub", "Living room", "Private courtyard"],
    units: 2,
  },
];

export const EXTRAS: Extra[] = [
  {
    id: "breakfast",
    name: "Desert breakfast",
    description: "Blue-corn pancakes, fruit, and coffee delivered to your door.",
    per: "night",
    price: 28,
  },
  {
    id: "late-checkout",
    name: "Late checkout",
    description: "Keep the room until 2 pm on your last day.",
    per: "stay",
    price: 45,
  },
  {
    id: "stargazing",
    name: "Guided stargazing",
    description: "An hour with our astronomer and the 12-inch dobsonian.",
    per: "stay",
    price: 60,
  },
];

export const TAX_RATE = 0.12;

/** How far ahead the calendar opens. */
export const BOOKING_WINDOW_DAYS = 120;
export const MAX_STAY_NIGHTS = 14;

export function getRoom(id: RoomId): Room {
  return ROOMS.find((r) => r.id === id)!;
}

/**
 * Deterministic 32-bit hash → [0, 1). Inventory is fully derived from
 * (roomId, date), so every client sees the same world without a backend.
 */
function seeded(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

/** Nightly price: base × weekend bump × seasonal drift × per-date noise. */
export function nightlyPrice(room: Room, date: ISODate): number {
  const d = parseISO(date);
  const dow = d.getDay();
  const weekend = dow === 5 || dow === 6 ? 1.22 : 1;
  // Gentle seasonal wave over ~3 months
  const dayIndex = Math.floor(d.getTime() / 86_400_000);
  const season = 1 + 0.08 * Math.sin(dayIndex / 14);
  const noise = 0.94 + seeded(`${room.id}:${date}:p`) * 0.12;
  return Math.round((room.basePrice * weekend * season * noise) / 5) * 5;
}

/**
 * Units left for a room on a night. Deterministic: some nights are sold out,
 * some are down to the last unit (which the booking flow surfaces as urgency
 * and the simulated race can steal).
 */
export function unitsLeft(room: Room, date: ISODate): number {
  const r = seeded(`${room.id}:${date}:u`);
  if (r < 0.08) return 0; // sold out
  if (r < 0.24) return 1; // last room
  return 1 + Math.floor(r * room.units);
}

export function nightRate(room: Room, date: ISODate): NightRate {
  return { date, price: nightlyPrice(room, date), unitsLeft: unitsLeft(room, date) };
}

/** Full availability window for one room, starting today. */
export function buildAvailability(roomId: RoomId): RoomAvailability {
  const room = getRoom(roomId);
  const nights: Record<ISODate, NightRate> = {};
  let d = today();
  for (let i = 0; i < BOOKING_WINDOW_DAYS; i++) {
    nights[d] = nightRate(room, d);
    d = addDays(d, 1);
  }
  return { roomId, nights };
}

/** Cheapest nightly price across rooms for a date — used by the calendar. */
export function cheapestPrice(date: ISODate): { price: number; anyAvailable: boolean } {
  let best = Infinity;
  let anyAvailable = false;
  for (const room of ROOMS) {
    const rate = nightRate(room, date);
    if (rate.unitsLeft > 0) {
      anyAvailable = true;
      best = Math.min(best, rate.price);
    }
  }
  return { price: best === Infinity ? 0 : best, anyAvailable };
}
