import { useEffect, useRef, useState } from "react";

import { BENEFITS } from "~/data/content";
import { gsap, prefersReducedMotion, ScrollTrigger } from "~/lib/gsap";

/**
 * Benefits — CSS-sticky stage, four panels crossfaded by one scrubbed timeline.
 *
 * Panels swap instantly (zero-duration set, reversible under scrub) and the
 * CROSSFADE happens on their inner lines: fading a panel while its lines were
 * still at their from-state left the stage looking empty.
 */
export function Benefits() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [count, setCount] = useState("01");
  const [staticMode, setStaticMode] = useState(false);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    // Reduced motion: show the first panel, skip the scrub choreography.
    if (prefersReducedMotion()) {
      setStaticMode(true);
      gsap.set(section.querySelectorAll("[data-benefit]"), { opacity: 1, y: 0, position: "relative" });
      return;
    }

    const ctx = gsap.context(() => {
      const panels = gsap.utils.toArray<HTMLElement>("[data-benefit]");
      if (!panels.length) return;

      gsap.set(panels, { autoAlpha: 0 });
      gsap.set(panels[0], { autoAlpha: 1 });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          // starts before the stage sticks, so panel 01 is already legible
          // by the time the section pins itself to the top of the viewport
          start: "top 75%",
          end: "bottom bottom",
          scrub: 0.6,
        },
      });

      panels.forEach((panel, i) => {
        const bits = panel.querySelectorAll("[data-b-line]");
        if (i > 0) tl.set(panels, { autoAlpha: 0 }).set(panel, { autoAlpha: 1 });
        tl.fromTo(
          bits,
          { autoAlpha: 0, y: 34 },
          { autoAlpha: 1, y: 0, stagger: 0.12, duration: 0.5, ease: "power3.out" },
        );
        tl.to({}, { duration: 1.1 }); // dwell so the copy can be read
        if (i < panels.length - 1) {
          tl.to(bits, { autoAlpha: 0, y: -26, stagger: 0.05, duration: 0.35, ease: "power2.in" });
        }
      });

      ScrollTrigger.create({
        trigger: section,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          const i = Math.min(panels.length - 1, Math.floor(self.progress * panels.length));
          setCount(`0${i + 1}`);
        },
      });
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section
      className={`benefits${staticMode ? " is-static" : ""}`}
      id="benefits"
      data-benefits
      ref={sectionRef}
    >
      <div className="benefits__stage">
        <span className="benefits__count" data-benefit-count>
          {count}
        </span>

        {BENEFITS.map(({ icon, title, body, facts }) => (
          <article className="benefit" data-benefit key={title}>
            <span className="benefit__icon" data-b-line aria-hidden="true">
              {icon}
            </span>
            <h3 className="benefit__title" data-b-line>
              {title}
            </h3>
            <p data-b-line>{body}</p>
            <ul data-b-line>
              {facts.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </section>
  );
}
