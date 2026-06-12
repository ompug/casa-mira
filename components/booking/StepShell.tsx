"use client";

import { motion, useReducedMotion } from "framer-motion";
import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";

/** Travel direction of the current step change: 1 = forward, -1 = back. */
export const StepDirectionContext = createContext<1 | -1>(1);

/**
 * Animated wrapper for each flow step. Slides in from the travel direction
 * and moves keyboard focus to the step heading so screen-reader and keyboard
 * users land at the top of the new step, not wherever focus happened to be.
 */
export function StepShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const reduce = useReducedMotion();
  const direction = useContext(StepDirectionContext);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, []);

  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, x: 32 * direction }}
      animate={{ opacity: 1, x: 0 }}
      exit={reduce ? undefined : { opacity: 0, x: -24 * direction }}
      transition={{ duration: 0.32, ease: [0.21, 0.47, 0.32, 0.98] }}
      className="mx-auto w-full max-w-2xl px-6 pb-40 pt-8"
    >
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="font-serif text-3xl text-ink-900 outline-none sm:text-4xl"
      >
        {title}
      </h1>
      {subtitle ? <p className="mt-2 text-ink-500">{subtitle}</p> : null}
      <div className="mt-8">{children}</div>
    </motion.section>
  );
}
