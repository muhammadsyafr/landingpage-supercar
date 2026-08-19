import { useEffect, useRef } from "react";

import { BEATS } from "~/data/content";
import { gsap } from "~/lib/gsap";

/**
 * Beats — copy crossing over the rotating car, scrubbed in and back out.
 * Two triggers per beat: one fades it up on approach, one fades it away as the
 * section leaves, both on scrub so the copy tracks the scroll exactly.
 */
export function Beats() {
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const scope = rootRef.current;
    if (!scope) return;
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>("[data-beat]").forEach((beat) => {
        gsap.fromTo(
          beat,
          { opacity: 0, y: 40 },
          {
            opacity: 1,
            y: 0,
            ease: "none",
            scrollTrigger: { trigger: beat, start: "top 82%", end: "top 38%", scrub: true },
          },
        );
        gsap.to(beat, {
          opacity: 0,
          y: -40,
          ease: "none",
          scrollTrigger: { trigger: beat, start: "bottom 52%", end: "bottom 12%", scrub: true },
        });
      });
    }, scope);
    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef}>
      {BEATS.map(({ id, side, idx, title, body }) => (
        <section className={`beat beat--${side}`} id={id} key={id}>
          <div data-beat>
            <span className="beat__idx">{idx}</span>
            <h2 className="beat__title">{title}</h2>
            <p>{body}</p>
          </div>
        </section>
      ))}
    </div>
  );
}
