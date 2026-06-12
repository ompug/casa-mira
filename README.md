# Casa Mira — a booking flow worth stealing

A fictional desert boutique hotel with a real engineering story: a brand-forward
landing page that funnels into a mobile-first, five-step booking engine. Built as
a portfolio piece to demonstrate both UI craft and front-end architecture — every
hard part of a booking flow (state machine, race conditions, optimistic UI,
session recovery, accessibility) is implemented for real, while the hotel, the
inventory, and the money are convincingly fake.

![Casa Mira at dusk](public/images/hero-dusk.png)

## Quick start

```bash
npm install
npm run dev      # http://localhost:3000
```

No backend, no environment variables, no accounts. Everything is simulated
client-side.

## The tour

1. **Landing page** (`/`) — full-bleed photography, scroll-reveal motion, direct
   pitch into the funnel.
2. **Dates** (`/book`) — a custom range calendar: tap-tap or drag to select,
   per-night prices in every cell, sold-out nights disabled, 14-night max stays
   enforced, fully keyboard-navigable (arrow keys move by day/week).
3. **Room** — offers computed for your exact dates, with scarcity surfaced
   ("Last one for your dates") and sold-out rooms disabled.
4. **Details** — extras with live total recalculation, guest form with inline
   validation and focus management to the first invalid field.
5. **Payment** — express-pay buttons and a card form mock, then an **optimistic
   confirmation**: the UI commits to success the moment you pay and only walks
   it back if the "API" disagrees.
6. **Confirmation** — code, dates, extras, total. All gloriously imaginary.

### The demo for engineers

On the payment step, open **"For the engineers reviewing this demo"** and arm
**Simulate a booking race**. While your payment is in flight, another "guest"
books the last unit of your room. Watch the optimistic confirmation roll back,
the inventory update everywhere (your room is sold out when you return to the
room list), and the flow recover with your dates and details intact. You are,
of course, never charged in fake money.

## Architecture

```
lib/
  types.ts            Domain types + ApiError taxonomy
  dates.ts            ISO-date math (no Date objects across boundaries)
  inventory.ts        Deterministic world: rooms, seeded prices, availability
  api.ts              Simulated backend: latency, quotes, sellout race
  booking-machine.ts  The flow as a pure state machine
  store.ts            Zustand store, persisted to localStorage
components/booking/   One component per step + shared shell pieces
app/book/page.tsx     Step router with AnimatePresence transitions
```

### The state machine (`lib/booking-machine.ts`)

The five steps are an explicit machine, not a chain of `if`s scattered through
components. `maxReachableStep(draft)` derives the furthest legal step from the
draft alone, which gives three properties for free:

- **Back navigation** is always safe — completed steps in the progress bar are
  real buttons.
- **Deep links and stale sessions** are clamped: a persisted `step` from
  localStorage is re-validated against the draft on rehydration
  (`clampStep`), so a half-expired session can never land you on a payment
  screen with no room selected.
- **Rollback is one transition** — the sellout race calls `evictRoom()`, which
  drops the room and lands you on the rooms step. No bespoke recovery paths.

### The simulated API (`lib/api.ts`)

The UI is written exactly as it would be against a network service:

- **Latency with jitter** on every call (calendar ~500ms, confirm ~1.5s), so
  skeletons, spinners, and the optimistic path are load-bearing, not
  decorative.
- **Deterministic inventory** — prices and availability are derived from a
  seeded hash of `(room, date)`: weekend bumps, a seasonal wave, per-date
  noise, sold-out nights, and "1 left" scarcity, identical on every reload
  without a database.
- **A real race condition** — `confirmBooking` can lose the room mid-request.
  The "API" zeroes those nights in a session-scoped override map, so every
  subsequent read agrees the room is gone. The client's optimistic
  confirmation must roll back from the error, not from luck.
- **Stale-response safety** — every fetch effect is cancellable, and room
  offers are keyed to the date range they were fetched for, so a slow response
  can never overwrite a newer one.

### Session persistence

The draft (dates, room, extras, guest details) and current step survive
reloads via `zustand/persist`. Payment input is deliberately **not** persisted.
Hydration is gated with `useSyncExternalStore` so the server render and first
client render always agree (no hydration mismatch), then the persisted step is
clamped to what the restored draft actually supports.

### Accessibility

- Calendar: every day is a real button with a full label ("Fri, June 19, 2026,
  from $295 per night, check-out day"), roving tabindex, arrow-key navigation,
  and an `aria-live` region narrating selection state.
- Focus management: each step moves focus to its heading on entry; invalid
  form submits move focus to the first errored field (`role="alert"` errors,
  `aria-invalid`, `aria-describedby`).
- Live price totals announce via `aria-live="polite"`.
- All motion collapses under `prefers-reduced-motion`.

### Performance

Measured on the production build (`npm run build && npm start`), Chromium,
localhost:

| Page    | TTFB | FCP    | CLS |
| ------- | ---- | ------ | --- |
| `/`     | 16ms | ~640ms | 0   |
| `/book` | 8ms  | ~120ms | 0   |

The structural claims: **zero layout shift** (skeletons reserve exact space),
availability is **prefetched** the moment the flow mounts and cached for the
session, and both routes are statically prerendered.

## Honest limitations

- Inventory resets per session — the "another guest took your room" override
  lives in memory, not storage (by design, so the demo is repeatable).
- Payments are theater. Good theater.
- One property, three room types, 120-day window — enough world to make the
  edge cases real, small enough to read in one sitting.

## Stack

Next.js (App Router) · TypeScript · Tailwind CSS v4 · Framer Motion · Zustand
