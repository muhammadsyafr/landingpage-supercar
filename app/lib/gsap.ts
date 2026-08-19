/**
 * One place to import gsap from, so ScrollTrigger is registered exactly once
 * and never during SSR (the plugin wants a document to measure).
 */
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger); // idempotent: gsap ignores a repeat registration
}

export { gsap, ScrollTrigger };

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
