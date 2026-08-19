import { useEffect, useLayoutEffect, useRef } from "react";

import { gsap, prefersReducedMotion, ScrollTrigger } from "~/lib/gsap";

/** useLayoutEffect warns during SSR; effects here are client-only anyway. */
export const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Magnetic hover: element leans toward the cursor, springs back on leave.
 * Returns the ref to spread onto the button/link.
 */
export function useMagnetic<T extends HTMLElement>(strength = 0.28) {
  const ref = useRef<T | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion() || window.matchMedia("(hover: none)").matches) return;
    const label = el.querySelector<HTMLElement>("[data-magnetic-label]") ?? el;

    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - (r.left + r.width / 2)) * strength;
      const y = (e.clientY - (r.top + r.height / 2)) * strength;
      gsap.to(el, { x, y, duration: 0.4, ease: "power3.out" });
      gsap.to(label, { x: x * 0.35, y: y * 0.35, duration: 0.4, ease: "power3.out" });
    };
    const leave = () => {
      gsap.to([el, label], { x: 0, y: 0, duration: 0.7, ease: "elastic.out(1, 0.4)" });
    };

    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      gsap.set([el, label], { x: 0, y: 0 });
    };
  }, [strength]);

  return ref;
}

/**
 * Generic reveal: every [data-reveal] inside `scope` fades + rises, staggered,
 * when the section enters the viewport. gsap.context() scopes the selector and
 * reverts every tween (and its ScrollTrigger) when the section unmounts.
 */
export function useRevealGroup<T extends HTMLElement>(y = 34, stagger = 0.08) {
  const ref = useRef<T | null>(null);

  useIsoLayoutEffect(() => {
    const scope = ref.current;
    if (!scope) return;
    const ctx = gsap.context(() => {
      const items = gsap.utils.toArray<HTMLElement>("[data-reveal]");
      if (!items.length) return;
      gsap.from(items, {
        opacity: 0,
        y,
        duration: 0.9,
        ease: "power3.out",
        stagger,
        scrollTrigger: { trigger: scope, start: "top 78%", once: true },
      });
    }, scope);
    return () => ctx.revert();
  }, [y, stagger]);

  return ref;
}

/**
 * Per-unit headline stagger for <SplitText>. `.split__i` spans are rendered by
 * React, so nothing rewrites the DOM here — the hook only animates them.
 */
export function useSplitReveal<T extends HTMLElement>(enabled = true) {
  const ref = useRef<T | null>(null);

  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    const ctx = gsap.context(() => {
      const units = gsap.utils.toArray<HTMLElement>(".split__i");
      if (!units.length) return;
      gsap.from(units, {
        yPercent: 110,
        opacity: 0,
        duration: 0.9,
        ease: "power4.out",
        stagger: 0.05,
        scrollTrigger: { trigger: el, start: "top 85%", once: true },
      });
    }, el);
    return () => ctx.revert();
  }, [enabled]);

  return ref;
}

/** ScrollTrigger.refresh() once the surrounding markup has settled. */
export function useRefreshTriggers(deps: unknown[] = []) {
  useEffect(() => {
    ScrollTrigger.refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
