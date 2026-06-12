"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchCalendar, type CalendarDay } from "@/lib/api";
import { addDays, diffNights, formatLong, formatShort, monthLabel, parseISO } from "@/lib/dates";
import { MAX_STAY_NIGHTS } from "@/lib/inventory";
import type { ISODate } from "@/lib/types";
import { useBookingStore } from "@/lib/store";
import { StepShell } from "./StepShell";
import { StickyBar, PrimaryButton } from "./StickyBar";

/**
 * Module-level cache: the calendar is prefetched once per session (see
 * prefetchCalendar) so the grid renders instantly on subsequent visits.
 */
let calendarPromise: Promise<CalendarDay[]> | null = null;

export function prefetchCalendar() {
  calendarPromise ??= fetchCalendar();
  return calendarPromise;
}

interface Month {
  key: string;
  label: string;
  /** Leading blanks so day 1 lands on its weekday column. */
  offset: number;
  days: CalendarDay[];
}

function groupMonths(days: CalendarDay[]): Month[] {
  const months: Month[] = [];
  for (const day of days) {
    const d = parseISO(day.date);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    let month = months[months.length - 1];
    if (!month || month.key !== key) {
      month = {
        key,
        label: monthLabel(d.getFullYear(), d.getMonth()),
        // Weekday of the first *rendered* day — the window starts today, so
        // the first month rarely begins on the 1st.
        offset: d.getDay(),
        days: [],
      };
      months.push(month);
    }
    month.days.push(day);
  }
  return months;
}

export function DatesStep() {
  const checkIn = useBookingStore((s) => s.draft.checkIn);
  const checkOut = useBookingStore((s) => s.draft.checkOut);
  const setDates = useBookingStore((s) => s.setDates);
  const goNext = useBookingStore((s) => s.goNext);

  const [days, setDays] = useState<CalendarDay[] | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [focusedDate, setFocusedDate] = useState<ISODate | null>(null);

  // Drag selection. State drives the visuals; the ref mirror is read/written
  // exclusively inside pointer event handlers so listeners stay current
  // without rebinding on every cell crossed.
  interface DragState {
    anchor: ISODate;
    end: ISODate | null;
    moved: boolean;
  }
  const [drag, setDrag] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null);

  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    prefetchCalendar().then((data) => {
      if (!cancelled) setDays(data);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const byDate = useMemo(() => {
    const m = new Map<ISODate, CalendarDay>();
    for (const d of days ?? []) m.set(d.date, d);
    return m;
  }, [days]);

  const months = useMemo(() => (days ? groupMonths(days) : []), [days]);

  const isAvailable = useCallback(
    (date: ISODate) => byDate.get(date)?.available ?? false,
    [byDate],
  );

  /** A stay [start, end) is valid if short enough and every night has rooms. */
  const rangeValid = useCallback(
    (start: ISODate, end: ISODate) => {
      const nights = diffNights(start, end);
      if (nights < 1 || nights > MAX_STAY_NIGHTS) return false;
      for (let d = start; d < end; d = addDays(d, 1)) {
        if (!isAvailable(d)) return false;
      }
      return true;
    },
    [isAvailable],
  );

  const announce = useCallback((msg: string) => setAnnouncement(msg), []);

  const selectDate = useCallback(
    (date: ISODate) => {
      if (!isAvailable(date)) {
        announce(`${formatLong(date)} is sold out.`);
        return;
      }
      if (checkIn && !checkOut && date > checkIn) {
        if (rangeValid(checkIn, date)) {
          setDates(checkIn, date);
          announce(
            `Stay selected: ${formatLong(checkIn)} to ${formatLong(date)}, ${diffNights(checkIn, date)} nights.`,
          );
        } else {
          const nights = diffNights(checkIn, date);
          if (nights > MAX_STAY_NIGHTS) {
            announce(`Stays are limited to ${MAX_STAY_NIGHTS} nights. Check-in moved to ${formatLong(date)}.`);
          } else {
            announce(`Some nights in that range are sold out. Check-in moved to ${formatLong(date)}.`);
          }
          setDates(date, null);
        }
      } else {
        setDates(date, null);
        announce(`Check-in ${formatLong(date)}. Now choose your check-out day.`);
      }
    },
    [checkIn, checkOut, isAvailable, rangeValid, setDates, announce],
  );

  const commitDrag = useCallback(
    (anchor: ISODate, end: ISODate) => {
      const [start, stop] = anchor < end ? [anchor, end] : [end, anchor];
      if (rangeValid(start, stop)) {
        setDates(start, stop);
        announce(
          `Stay selected: ${formatLong(start)} to ${formatLong(stop)}, ${diffNights(start, stop)} nights.`,
        );
      } else {
        setDates(start, null);
        announce(`That range isn't available. Check-in set to ${formatLong(start)}.`);
      }
    },
    [rangeValid, setDates, announce],
  );

  // ---- Pointer (drag) selection -------------------------------------------
  const onPointerDown = useCallback(
    (e: React.PointerEvent, date: ISODate) => {
      if (!isAvailable(date)) return;
      const next: DragState = { anchor: date, end: null, moved: false };
      dragRef.current = next;
      setDrag(next);
      // Don't capture: we read elementFromPoint on window-level moves so the
      // drag can cross cells, and pan-y still lets vertical scroll win.
      e.preventDefault();
    },
    [isAvailable],
  );

  useEffect(() => {
    function onMove(e: PointerEvent) {
      const current = dragRef.current;
      if (!current) return;
      const el = document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest<HTMLElement>("[data-date]");
      const date = el?.dataset.date as ISODate | undefined;
      if (date && date !== current.anchor && date !== current.end) {
        const next: DragState = { ...current, end: date, moved: true };
        dragRef.current = next;
        setDrag(next);
      }
    }
    function onUp() {
      const current = dragRef.current;
      if (!current) return;
      if (current.moved && current.end) {
        commitDrag(current.anchor, current.end);
      } else {
        selectDate(current.anchor);
      }
      dragRef.current = null;
      setDrag(null);
    }
    function onCancel() {
      dragRef.current = null;
      setDrag(null);
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
    };
  }, [commitDrag, selectDate]);

  // ---- Keyboard navigation -------------------------------------------------
  const moveFocus = useCallback(
    (from: ISODate, delta: number) => {
      const target = addDays(from, delta);
      if (!byDate.has(target)) return;
      setFocusedDate(target);
      requestAnimationFrame(() => {
        gridRef.current
          ?.querySelector<HTMLButtonElement>(`[data-date="${target}"]`)
          ?.focus();
      });
    },
    [byDate],
  );

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent, date: ISODate) => {
      const deltas: Record<string, number> = {
        ArrowRight: 1,
        ArrowLeft: -1,
        ArrowDown: 7,
        ArrowUp: -7,
      };
      if (e.key in deltas) {
        e.preventDefault();
        moveFocus(date, deltas[e.key]);
      }
    },
    [moveFocus],
  );

  // ---- Range visuals ---------------------------------------------------------
  const visualRange = useMemo((): [ISODate, ISODate] | null => {
    if (drag?.end) {
      return drag.anchor < drag.end ? [drag.anchor, drag.end] : [drag.end, drag.anchor];
    }
    if (checkIn && checkOut) return [checkIn, checkOut];
    return null;
  }, [drag, checkIn, checkOut]);

  const nights = checkIn && checkOut ? diffNights(checkIn, checkOut) : 0;
  const defaultFocus = focusedDate ?? checkIn ?? days?.find((d) => d.available)?.date;

  return (
    <StepShell
      title="When are you coming?"
      subtitle={`Tap a check-in and check-out day, or drag across the calendar. Prices are per night, all rooms from. Stays up to ${MAX_STAY_NIGHTS} nights.`}
    >
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>

      {!days ? <CalendarSkeleton /> : null}

      {days ? (
        <div ref={gridRef} className="space-y-10" style={{ touchAction: "pan-y" }}>
          {months.map((month) => (
            <div key={month.key}>
              <h2 className="sticky top-0 z-10 -mx-2 bg-sand-50/95 px-2 py-2 font-serif text-lg text-ink-900 backdrop-blur-sm">
                {month.label}
              </h2>
              <div className="mt-1 grid grid-cols-7 text-center text-[11px] font-medium uppercase tracking-wide text-ink-500">
                {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
                  <span key={i} className="py-1" aria-hidden>
                    {d}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {Array.from({ length: month.offset }).map((_, i) => (
                  <span key={`pad-${i}`} aria-hidden />
                ))}
                {month.days.map((day) => (
                  <DayCell
                    key={day.date}
                    day={day}
                    checkIn={checkIn}
                    checkOut={checkOut}
                    range={visualRange}
                    isFocusable={day.date === defaultFocus}
                    onPointerDown={onPointerDown}
                    onKeyDown={onKeyDown}
                    onSelect={selectDate}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      <StickyBar>
        <div className="min-w-0">
          {checkIn && checkOut ? (
            <>
              <p className="truncate text-sm font-medium text-ink-900">
                {formatShort(checkIn)} → {formatShort(checkOut)}
              </p>
              <p className="text-sm text-ink-500">
                {nights} night{nights === 1 ? "" : "s"}
              </p>
            </>
          ) : (
            <p className="text-sm text-ink-500">
              {checkIn ? `Check-in ${formatShort(checkIn)} — pick check-out` : "Select your dates"}
            </p>
          )}
        </div>
        <PrimaryButton onClick={goNext} disabled={!(checkIn && checkOut)}>
          Choose a room
        </PrimaryButton>
      </StickyBar>
    </StepShell>
  );
}

function DayCell({
  day,
  checkIn,
  checkOut,
  range,
  isFocusable,
  onPointerDown,
  onKeyDown,
  onSelect,
}: {
  day: CalendarDay;
  checkIn: ISODate | null;
  checkOut: ISODate | null;
  range: [ISODate, ISODate] | null;
  isFocusable: boolean;
  onPointerDown: (e: React.PointerEvent, date: ISODate) => void;
  onKeyDown: (e: React.KeyboardEvent, date: ISODate) => void;
  onSelect: (date: ISODate) => void;
}) {
  const { date, cheapest, available } = day;
  const dayNum = Number(date.slice(8));
  const isStart = date === (range?.[0] ?? checkIn);
  const isEnd = date === (range?.[1] ?? checkOut);
  const inRange = range ? date > range[0] && date < range[1] : false;
  const isEndpoint = isStart || isEnd;

  const label = available
    ? `${formatLong(date)}, from $${cheapest} per night${isStart ? ", check-in day" : ""}${isEnd ? ", check-out day" : ""}`
    : `${formatLong(date)}, sold out`;

  return (
    <button
      type="button"
      data-date={date}
      disabled={!available}
      tabIndex={isFocusable ? 0 : -1}
      aria-label={label}
      aria-pressed={isEndpoint || inRange}
      onPointerDown={(e) => onPointerDown(e, date)}
      onKeyDown={(e) => onKeyDown(e, date)}
      onClick={(e) => {
        // Pointer flows commit on pointerup; this handles keyboard activation.
        if (e.detail === 0) onSelect(date);
      }}
      className={`relative flex aspect-square select-none flex-col items-center justify-center gap-0.5 text-sm transition-colors duration-150 ${
        isEndpoint
          ? "z-10 rounded-xl bg-clay-500 text-sand-50"
          : inRange
            ? "bg-sand-200 text-ink-900"
            : available
              ? "text-ink-900 hover:bg-sand-100"
              : "text-sand-300 line-through"
      } ${isStart && (range || checkOut) ? "rounded-r-none" : ""} ${isEnd ? "rounded-l-none" : ""}`}
    >
      <span className="font-medium leading-none">{dayNum}</span>
      {available ? (
        <span
          aria-hidden
          className={`text-[10px] leading-none ${isEndpoint ? "text-sand-100" : "text-ink-500"}`}
        >
          ${cheapest}
        </span>
      ) : null}
    </button>
  );
}

function CalendarSkeleton() {
  return (
    <div aria-hidden className="space-y-3">
      <div className="skeleton h-6 w-32" />
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: 35 }).map((_, i) => (
          <div key={i} className="skeleton aspect-square" />
        ))}
      </div>
    </div>
  );
}
