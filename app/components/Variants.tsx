import { useEffect, useRef, useState } from "react";

import { VARIANTS } from "~/data/content";
import { useRevealGroup, useSplitReveal } from "~/hooks/animations";
import { gsap, prefersReducedMotion } from "~/lib/gsap";
import { play } from "~/lib/sound";
import { useStage } from "~/showcase/StageProvider";
import { SplitText } from "./SplitText";

/**
 * Variants — six swatches that repaint the 3D CAR only.
 *
 * The site accent stays sanguine: one accent on the page, so `--accent` and the
 * rim light are deliberately never touched (scene.setAccentColor exists but is
 * unused). The body material lerps toward the new colour inside scene.frame().
 */
export function Variants() {
  const { sceneRef, ready } = useStage();
  const sectionRef = useRevealGroup<HTMLElement>();
  const titleRef = useSplitReveal<HTMLHeadingElement>();

  const [active, setActive] = useState(3); // gt-orange · GT Ignition
  const trackRef = useRef<HTMLUListElement | null>(null);
  const readoutRef = useRef<HTMLDivElement | null>(null);
  const firstRun = useRef(true);

  const variant = VARIANTS[active];
  const step = (delta: number) => setActive((i) => (i + delta + VARIANTS.length) % VARIANTS.length);

  useEffect(() => {
    const reduced = prefersReducedMotion();
    sceneRef.current?.setBodyColor(variant.hex);

    const track = trackRef.current;
    const rail = track?.parentElement;
    const target = track?.querySelectorAll<HTMLElement>("[data-variant]")[active];

    // Slide the track so the active swatch lands on the rail's left edge.
    // Measured from rects + the track's CURRENT x — offsetLeft is unreliable
    // here because the buttons' offsetParent is the <ul>, not the rail.
    if (track && rail && target) {
      const currentX = Number(gsap.getProperty(track, "x")) || 0;
      const delta = target.getBoundingClientRect().left - rail.getBoundingClientRect().left;
      gsap.to(track, { x: currentX - delta, duration: reduced ? 0 : 0.8, ease: "expo.out" });
    }

    if (readoutRef.current) {
      gsap.fromTo(
        readoutRef.current.querySelectorAll("[data-variant-line]"),
        { opacity: 0, y: 14 },
        { opacity: 1, y: 0, duration: reduced ? 0 : 0.5, stagger: 0.06, ease: "power3.out" },
      );
    }

    if (firstRun.current) firstRun.current = false;
    else play("swipe");
  }, [active, variant.hex, sceneRef]);

  // sceneRef.current is still null on mount (the 3D stage loads async) so the
  // effect above misses the initial paint. Repaint once the stage reports ready.
  useEffect(() => {
    if (ready) sceneRef.current?.setBodyColor(variant.hex);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  return (
    <section className="variants" id="variants" data-reveal-group ref={sectionRef}>
      <header className="sec__head">
        <p className="eyebrow" data-reveal>
          Paint &amp; trim
        </p>
        <h2 className="sec__title" data-split="word" ref={titleRef}>
          <SplitText text="Six ways to be recognised" />
        </h2>
      </header>

      <div className="variants__body">
        <div className="variants__readout" ref={readoutRef}>
          <span className="variants__index" data-variant-index>
            {String(active + 1).padStart(2, "0")} / {String(VARIANTS.length).padStart(2, "0")}
          </span>
          <h3 className="variants__name" data-variant-line>
            {variant.name}
          </h3>
          <p className="variants__copy" data-variant-line>
            {variant.copy}
          </p>
          <span className="variants__stat" data-variant-line>
            {variant.stat}
          </span>
          <div className="variants__nav">
            <button className="circ" aria-label="Previous variant" onClick={() => step(-1)}>
              ←
            </button>
            <button className="circ" aria-label="Next variant" onClick={() => step(1)}>
              →
            </button>
          </div>
        </div>

        <div className="variants__rail">
          <ul
            className="variants__track"
            ref={trackRef}
            tabIndex={0}
            aria-label="Paint variants"
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") step(1);
              if (e.key === "ArrowLeft") step(-1);
            }}
          >
            {VARIANTS.map((v, i) => (
              <li key={v.slug}>
                <button
                  className={`swatch${i === active ? " is-active" : ""}`}
                  data-variant
                  aria-label={v.name}
                  style={{ ["--swatch" as string]: v.hex }}
                  onClick={() => setActive(i)}
                >
                  <i />
                  <span>{v.name.replace(/^GT /, "")}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
