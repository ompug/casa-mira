/** ISO date string, e.g. "2026-07-14". All booking math uses these — never Date objects across boundaries. */
export type ISODate = string;

export type RoomId = "casita-sol" | "casita-luna" | "hacienda";

export interface Room {
  id: RoomId;
  name: string;
  tagline: string;
  description: string;
  image: string;
  sleeps: number;
  sqft: number;
  basePrice: number;
  amenities: string[];
  /** Total physical units of this room type at the property. */
  units: number;
}

export interface NightRate {
  date: ISODate;
  /** Price for this room on this night, in whole dollars. */
  price: number;
  /** Units still available. 0 = sold out. */
  unitsLeft: number;
}

/** Availability for one room across a date window. */
export interface RoomAvailability {
  roomId: RoomId;
  nights: Record<ISODate, NightRate>;
}

export interface Extra {
  id: string;
  name: string;
  description: string;
  /** "night" = priced per night, "stay" = one-time. */
  per: "night" | "stay";
  price: number;
}

export interface Quote {
  roomId: RoomId;
  checkIn: ISODate;
  checkOut: ISODate;
  nights: { date: ISODate; price: number }[];
  subtotal: number;
  extras: { id: string; name: string; total: number }[];
  taxesAndFees: number;
  total: number;
}

export interface GuestDetails {
  firstName: string;
  lastName: string;
  email: string;
  notes: string;
}

export interface Confirmation {
  code: string;
  confirmedAt: string;
  quote: Quote;
  guest: GuestDetails;
}

export type ApiErrorCode = "ROOM_SOLD_OUT" | "PAYMENT_DECLINED" | "NETWORK";

export class ApiError extends Error {
  constructor(
    public code: ApiErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
