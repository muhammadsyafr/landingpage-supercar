import { useEffect, useRef, useState } from "react";

import { FAQ } from "~/data/content";
import { useRevealGroup, useSplitReveal } from "~/hooks/animations";
import { gsap, prefersReducedMotion, ScrollTrigger } from "~/lib/gsap";
import { play } from "~/lib/sound";
import { SplitText } from "./SplitText";

/** FAQ — single-open accordion, animated `height: auto`, aria-expanded. */
export function Faq() {
  const sectionRef = useRevealGroup<HTMLElement>();
  const titleRef = useSplitReveal<HTMLHeadingElement>();
  const panelsRef = useRef<Array<HTMLDivElement | null>>([]);
  const [open, setOpen] = useState<number | null>(null);

  // Collapsed is the server-rendered state; set it on the real nodes once.
  useEffect(() => {
    gsap.set(panelsRef.current.filter(Boolean), { height: 0, autoAlpha: 0 });
  }, []);

  useEffect(() => {
    const reduced = prefersReducedMotion();
    panelsRef.current.forEach((panel, i) => {
      if (!panel) return;
      const isOpen = i === open;
      gsap.to(panel, {
        height: isOpen ? "auto" : 0,
        autoAlpha: isOpen ? 1 : 0,
        duration: reduced ? 0 : isOpen ? 0.55 : 0.45,
        ease: "power3.inOut",
        onComplete: () => ScrollTrigger.refresh(),
      });
    });
  }, [open]);

  return (
    <section className="faq solid" id="faq" data-reveal-group ref={sectionRef}>
      <header className="sec__head">
        <p className="eyebrow" data-reveal>
          Questions
        </p>
        <h2 className="sec__title" data-split="word" ref={titleRef}>
          <SplitText text="Before you configure" />
        </h2>
      </header>

      <div className="faq__list">
        {FAQ.map(({ q, a }, i) => {
          const isOpen = i === open;
          return (
            <div className={`faq__item${isOpen ? " is-open" : ""}`} data-faq key={q}>
              <button
                className="faq__btn"
                aria-expanded={isOpen}
                onClick={() => {
                  setOpen(isOpen ? null : i);
                  play(isOpen ? "tick" : "open");
                }}
              >
                <span>{q}</span>
                <i aria-hidden="true" />
              </button>
              <div
                className="faq__panel"
                data-faq-panel
                ref={(el) => {
                  panelsRef.current[i] = el;
                }}
              >
                <p>{a}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
