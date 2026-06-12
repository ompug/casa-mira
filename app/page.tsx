import Image from "next/image";
import Link from "next/link";
import { Reveal } from "@/components/landing/Reveal";
import { ROOMS } from "@/lib/inventory";

export default function LandingPage() {
  return (
    <main className="flex-1">
      {/* ---- Nav ---- */}
      <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-6 py-5 sm:px-10">
        <span className="font-serif text-xl tracking-wide text-sand-50">Casa Mira</span>
        <Link
          href="/book"
          className="rounded-full bg-sand-50/95 px-5 py-2.5 text-sm font-medium text-ink-900 transition-colors hover:bg-sand-50"
        >
          Book your stay
        </Link>
      </header>

      {/* ---- Hero ---- */}
      <section className="relative flex min-h-[100svh] items-end">
        <Image
          src="/images/hero-dusk.png"
          alt="Casa Mira's adobe casitas glowing at dusk beneath desert mountains"
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-900/70 via-ink-900/10 to-ink-900/30" />
        <div className="relative z-10 w-full px-6 pb-16 sm:px-10 sm:pb-20">
          <h1 className="max-w-3xl font-serif text-5xl leading-[1.05] text-sand-50 sm:text-7xl">
            Twelve casitas. One quiet stretch of high desert.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-sand-100/90 sm:text-lg">
            Casa Mira is a small hideaway of clay, linen, and open sky — three hours from
            anywhere, ten steps from nothing at all.
          </p>
          <Link
            href="/book"
            className="mt-8 inline-block rounded-full bg-clay-500 px-7 py-3.5 text-sm font-medium text-sand-50 transition-colors hover:bg-clay-600"
          >
            Check availability
          </Link>
        </div>
      </section>

      {/* ---- Intro ---- */}
      <section className="mx-auto max-w-3xl px-6 py-24 text-center sm:py-32">
        <Reveal>
          <p className="font-serif text-2xl leading-snug text-ink-700 sm:text-[2rem]">
            “We built Casa Mira the way the desert builds things — slowly, in earth tones,
            with room for silence. Stay a night and you&rsquo;ll hear it.”
          </p>
          <p className="mt-6 text-sm uppercase tracking-[0.2em] text-ink-500">
            Mira &amp; Tomás, your hosts
          </p>
        </Reveal>
      </section>

      {/* ---- Rooms teaser ---- */}
      <section className="mx-auto max-w-6xl px-6 pb-24 sm:pb-32" aria-labelledby="rooms-heading">
        <Reveal>
          <h2 id="rooms-heading" className="font-serif text-3xl text-ink-900 sm:text-4xl">
            The rooms
          </h2>
          <p className="mt-3 max-w-lg text-ink-500">
            Three ways to stay, all with the same sky. Rates change with the season — the
            calendar always shows tonight&rsquo;s truth.
          </p>
        </Reveal>
        <div className="mt-10 grid gap-6 sm:grid-cols-3">
          {ROOMS.map((room, i) => (
            <Reveal key={room.id} delay={i * 0.08}>
              <Link
                href="/book"
                className="group block overflow-hidden rounded-2xl bg-sand-100 transition-shadow"
              >
                <div className="relative aspect-[4/3] overflow-hidden">
                  <Image
                    src={room.image}
                    alt={`${room.name} — ${room.tagline}`}
                    fill
                    sizes="(min-width: 640px) 33vw, 100vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                  />
                </div>
                <div className="p-5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-serif text-xl text-ink-900">{room.name}</h3>
                    <span className="shrink-0 text-sm text-ink-500">
                      from ${room.basePrice}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-ink-500">{room.tagline}</p>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---- Story / pool ---- */}
      <section className="bg-sand-100">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-6 py-24 sm:grid-cols-2 sm:py-32">
          <Reveal>
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl">
              <Image
                src="/images/story-pool.png"
                alt="The pool at dawn, still water reflecting a pink sky"
                fill
                sizes="(min-width: 640px) 50vw, 100vw"
                className="object-cover"
              />
            </div>
          </Reveal>
          <Reveal delay={0.1}>
            <h2 className="font-serif text-3xl text-ink-900 sm:text-4xl">
              Days here are simple
            </h2>
            <p className="mt-5 leading-relaxed text-ink-700">
              Coffee on your patio while the mountains turn pink. A swim before the heat. Long
              afternoons with a book in the shade of the ramada, and dinners under more stars
              than you remember existing.
            </p>
            <p className="mt-4 leading-relaxed text-ink-700">
              There&rsquo;s no lobby, no schedule, and no minibar markup. Just the desert,
              doing what it&rsquo;s done forever.
            </p>
          </Reveal>
        </div>
      </section>

      {/* ---- Book direct ---- */}
      <section className="mx-auto max-w-4xl px-6 py-24 text-center sm:py-32">
        <Reveal>
          <h2 className="font-serif text-3xl text-ink-900 sm:text-4xl">Book direct, stay easy</h2>
          <p className="mx-auto mt-4 max-w-md text-ink-500">
            Booking with us — not a travel site — always gets you the best rate, plus:
          </p>
          <ul className="mx-auto mt-8 grid max-w-2xl gap-4 text-left sm:grid-cols-3">
            {[
              ["Best rate, always", "We never undercut our own site."],
              ["Flexible checkout", "Leave at noon, no questions."],
              ["A welcome mezcal", "Poured the moment you arrive."],
            ].map(([title, body]) => (
              <li key={title} className="rounded-xl bg-sand-100 p-5">
                <p className="font-medium text-ink-900">{title}</p>
                <p className="mt-1 text-sm text-ink-500">{body}</p>
              </li>
            ))}
          </ul>
          <Link
            href="/book"
            className="mt-10 inline-block rounded-full bg-clay-500 px-8 py-4 text-sm font-medium text-sand-50 transition-colors hover:bg-clay-600"
          >
            Book your stay
          </Link>
        </Reveal>
      </section>

      {/* ---- Footer ---- */}
      <footer className="border-t border-sand-200 px-6 py-10 text-center text-sm text-ink-500">
        <p className="font-serif text-lg text-ink-700">Casa Mira</p>
        <p className="mt-2">
          A fictional hotel, built as a UI engineering portfolio piece. Every booking is
          gloriously imaginary.
        </p>
      </footer>
    </main>
  );
}
