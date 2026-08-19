import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from "react";

import { gsap, ScrollTrigger } from "~/lib/gsap";
import { play } from "~/lib/sound";

/* The 3D stage lives here rather than in a section: the canvas is fixed and
   full-viewport, and every section only ever *talks* to it. */

export type SceneApi = {
  frame(timeSec: number): void;
  resize(): void;
  load(onProgress?: (p: number) => void): Promise<{ loadedGlb: boolean; wheelCount: number }>;
  setScrollProgress(p: number): void;
  setBodyColor(hex: string): void;
  setAccentColor(hex: string): void;
  setRoad(active: boolean, progress?: number): void;
  setFocus(mode: "center" | "right"): void;
  dispose(): void;
};

export type LenisApi = { stop(): void; start(): void; destroy(): void; raf(t: number): void } | null;

type StageValue = {
  /** Null until the model resolves — every caller reads it inside a callback. */
  sceneRef: MutableRefObject<SceneApi | null>;
  lenisRef: MutableRefObject<LenisApi>;
  /** True once the preloader has handed over to the page. */
  ready: boolean;
  reducedMotion: boolean;
};

const StageCtx = createContext<StageValue | null>(null);

export function useStage() {
  const ctx = useContext(StageCtx);
  if (!ctx) throw new Error("useStage must be used inside <StageProvider>");
  return ctx;
}

const ACCENT = 0xa81c1c; // sanguine — the page has ONE accent, see styles/style.css
const MODEL_URL = "/assets/models/supercar.glb";
const SFX_TARGETS = ".btn, .swatch, .circ, .faq__btn, .burger";

export function StageProvider({ children }: { children: ReactNode }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const preloaderRef = useRef<HTMLDivElement | null>(null);
  const countRef = useRef<HTMLSpanElement | null>(null);
  const barRef = useRef<HTMLSpanElement | null>(null);

  const sceneRef = useRef<SceneApi | null>(null);
  const lenisRef = useRef<LenisApi>(null);

  const [ready, setReady] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const preloader = preloaderRef.current;
    if (!canvas || !preloader) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setReducedMotion(reduced);

    let cancelled = false;
    const teardown: Array<() => void> = [];

    /* ---------------------------------------------------------------- *
     * 1. Lenis <-> GSAP / ScrollTrigger — one clock for scroll,
     *    triggers and render. lagSmoothing(0) stops GSAP catching up
     *    after a long frame, which would desync the scrub.
     * ---------------------------------------------------------------- */
    let lenisRaf: ((t: number) => void) | null = null;

    async function boot() {
      if (!reduced) {
        const { default: Lenis } = await import("lenis");
        if (cancelled) return;
        const lenis = new Lenis({
          duration: 1.1,
          lerp: 0.09,
          smoothWheel: true,
          wheelMultiplier: 1,
          touchMultiplier: 1.4,
        });
        lenisRef.current = lenis as unknown as LenisApi;

        lenis.on("scroll", ScrollTrigger.update);
        lenisRaf = (t: number) => lenis.raf(t * 1000); // GSAP seconds → Lenis ms
        gsap.ticker.add(lenisRaf);
        gsap.ticker.lagSmoothing(0);
        teardown.push(() => {
          if (lenisRaf) gsap.ticker.remove(lenisRaf);
          lenis.destroy();
          lenisRef.current = null;
        });
      }

      /* -------------------------------------------------------------- *
       * 2. 3D stage — imported here so three never enters the server
       *    bundle or the initial client chunk.
       * -------------------------------------------------------------- */
      const { createScene } = (await import("~/engine/scene.js")) as unknown as {
        createScene: (opts: Record<string, unknown>) => SceneApi;
      };
      if (cancelled) return;

      const scene = createScene({
        canvas,
        modelUrl: MODEL_URL, // falls back to the procedural car if 404
        accent: ACCENT,
        reducedMotion: reduced,
        // The 3D framing follows the hero's real type bands, so editing the
        // headline can never push the car under the copy.
        getBand: () => {
          const head = document.querySelector(".hero__head");
          const foot = document.querySelector(".hero__foot");
          if (!head || !foot) return null;
          const GUTTER = 9;
          return {
            top: head.getBoundingClientRect().bottom + GUTTER,
            bottom: foot.getBoundingClientRect().top - GUTTER,
          };
        },
      });
      sceneRef.current = scene;
      teardown.push(() => {
        scene.dispose();
        sceneRef.current = null;
      });

      // One render per GSAP tick — same clock as Lenis and ScrollTrigger.
      const render = (time: number) => scene.frame(time);
      gsap.ticker.add(render);
      teardown.push(() => gsap.ticker.remove(render));

      /* -------------------------------------------------------------- *
       * 3. scroll progress -> rotation (the core mapping)
       * -------------------------------------------------------------- */
      const root = document.documentElement;
      const pageTrigger = ScrollTrigger.create({
        trigger: root,
        start: "top top",
        end: "bottom bottom",
        scrub: true,
        onUpdate: (self) => {
          scene.setScrollProgress(self.progress);
          root.style.setProperty("--p", self.progress.toFixed(4));
        },
      });
      teardown.push(() => pageTrigger.kill());

      /* -------------------------------------------------------------- *
       * 4. preloader — the counter never runs ahead of the real load.
       *    Painted straight into the DOM instead of through state: this
       *    ticks at 60fps and re-rendering the page for it is waste.
       * -------------------------------------------------------------- */
      const loadState = { assets: 0, display: 0 };
      const paintCounter = () => {
        const pct = Math.round(loadState.display * 100);
        if (countRef.current) countRef.current.textContent = String(pct).padStart(3, "0");
        if (barRef.current) barRef.current.style.transform = `scaleX(${loadState.display})`;
      };

      const modelReady = scene.load((p) => {
        loadState.assets = p;
      });

      const counterTween = gsap.to(loadState, {
        display: 0.92,
        duration: 1.6,
        ease: "power1.inOut",
        onUpdate: paintCounter,
      });
      teardown.push(() => counterTween.kill());

      await Promise.all([modelReady, document.fonts?.ready ?? Promise.resolve()]);
      if (cancelled) return;

      counterTween.kill();
      gsap.to(loadState, {
        display: 1,
        duration: 0.45,
        ease: "power2.out",
        onUpdate: paintCounter,
        onComplete: reveal,
      });
    }

    /* ------------------------------------------------------------------ *
     * 5. reveal transition + hero intro
     * ------------------------------------------------------------------ */
    function reveal() {
      if (cancelled) return;
      const canvasEl = canvasRef.current;
      const heroTitleWords = document.querySelectorAll("[data-hero-title] .split__i");
      const heroSub = document.querySelectorAll("[data-hero-fade]");

      const tl = gsap.timeline({ defaults: { ease: "power4.out" } });

      // fromTo, not from: `from` parks an element at its start values if the
      // tween is ever interrupted. Explicit end values always land.
      tl.to(preloader, { yPercent: -100, duration: 1.0, ease: "expo.inOut" })
        .set(preloader, { display: "none" })
        .fromTo(canvasEl, { opacity: 0, scale: 1.08 }, { opacity: 1, scale: 1, duration: 1.4, ease: "expo.out" }, 0.35)
        .fromTo(
          heroTitleWords,
          { yPercent: 118, opacity: 0 },
          { yPercent: 0, opacity: 1, duration: 1.1, stagger: 0.075 },
          0.5,
        )
        .fromTo(heroSub, { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.9, stagger: 0.09 }, 0.85);

      document.body.classList.add("is-ready");
      sceneRef.current?.resize(); // webfonts changed the type bands -> refit
      ScrollTrigger.refresh();
      setReady(true);
    }

    void boot();

    /* ------------------------------------------------------------------ *
     * 6. micro-interactions that belong to the stage itself
     * ------------------------------------------------------------------ */
    const onFirstDrag = () => document.querySelector("[data-drag-cue]")?.classList.add("is-used");
    canvas.addEventListener("pointerdown", onFirstDrag, { once: true });

    // Delegated so it keeps working for controls React mounts later.
    let lastSfxTarget: Element | null = null;
    const onPointerOver = (e: PointerEvent) => {
      const hit = (e.target as Element | null)?.closest?.(SFX_TARGETS) ?? null;
      if (hit && hit !== lastSfxTarget) play("tick");
      lastSfxTarget = hit;
    };
    document.addEventListener("pointerover", onPointerOver);

    return () => {
      cancelled = true;
      canvas.removeEventListener("pointerdown", onFirstDrag);
      document.removeEventListener("pointerover", onPointerOver);
      document.body.classList.remove("is-ready");
      teardown.forEach((fn) => fn());
    };
  }, []);

  return (
    <StageCtx.Provider value={{ sceneRef, lenisRef, ready, reducedMotion }}>
      {/* preloader */}
      <div id="preloader" ref={preloaderRef} aria-hidden="true">
        <div className="pre__inner">
          <span className="pre__label">Superio</span>
          <div className="pre__count">
            <span id="preloader-count" ref={countRef}>
              000
            </span>
            <i>%</i>
          </div>
          <div className="pre__track">
            <span id="preloader-bar" ref={barRef} />
          </div>
          <span className="pre__hint">calibrating aero surfaces</span>
        </div>
      </div>

      {/* sticky 3D stage: fills the viewport, text scrolls over it */}
      <canvas
        id="stage"
        ref={canvasRef}
        aria-label="Interactive 3D supercar. Drag to rotate."
        role="img"
      />
      <div className="stage-vignette" aria-hidden="true" />
      <div className="grain" aria-hidden="true" />

      {children}
    </StageCtx.Provider>
  );
}
