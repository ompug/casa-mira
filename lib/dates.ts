import type { ISODate } from "./types";

/** Parse "YYYY-MM-DD" as a local-time Date (avoids UTC off-by-one). */
export function parseISO(date: ISODate): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function toISO(date: Date): ISODate {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function today(): ISODate {
  return toISO(new Date());
}

export function addDays(date: ISODate, days: number): ISODate {
  const d = parseISO(date);
  d.setDate(d.getDate() + days);
  return toISO(d);
}

export function diffNights(checkIn: ISODate, checkOut: ISODate): number {
  const ms = parseISO(checkOut).getTime() - parseISO(checkIn).getTime();
  return Math.round(ms / 86_400_000);
}

/** Every night of a stay: [checkIn, checkOut). */
export function nightsOf(checkIn: ISODate, checkOut: ISODate): ISODate[] {
  const out: ISODate[] = [];
  for (let d = checkIn; d < checkOut; d = addDays(d, 1)) out.push(d);
  return out;
}

export function isBefore(a: ISODate, b: ISODate): boolean {
  return a < b; // ISO strings sort lexicographically
}

export function formatShort(date: ISODate): string {
  return parseISO(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function formatLong(date: ISODate): string {
  return parseISO(date).toLocaleDateString("en-US", {
    weekday: "short",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function monthLabel(year: number, month: number): string {
  return new Date(year, month, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}
