import { useEffect, useRef, useState } from "react";

import { useSplitReveal } from "~/hooks/animations";
import { ScrollTrigger } from "~/lib/gsap";
import { useStage } from "~/showcase/StageProvider";
import { SplitText } from "./SplitText";

/**
 * Drive-by — a 320vh sticky stage whose scroll progress is published to the
 * scene. The scene locks the car to a profile yaw, slides it along the camera's
 * right vector and fades in the road plane; leaving hands control back to the
 * page-wide scroll → rotation mapping.
 */
export function Road() {
  const { sceneRef } = useStage();
  const sectionRef = useRef<HTMLElement | null>(null);
  const gaugeRef = useRef<HTMLDivElement | null>(null);
  const titleRef = useSplitReveal<HTMLHeadingElement>();
  const [speed, setSpeed] = useState(0);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const st = ScrollTrigger.create({
      trigger: section,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onToggle: (self) => sceneRef.current?.setRoad(self.isActive, self.progress),
      onUpdate: (self) => {
        sceneRef.current?.setRoad(true, self.progress);
        // Readout: a bell curve, quickest in the middle of the pass.
        setSpeed(Math.round(Math.sin(self.progress * Math.PI) * 328));
        gaugeRef.current?.style.setProperty("--run", self.progress.toFixed(3));
      },
    });

    return () => {
      st.kill();
      sceneRef.current?.setRoad(false, 0);
    };
  }, [sceneRef]);

  return (
    <section className="road" id="road" data-road ref={sectionRef}>
      <div className="road__stage">
        <header className="road__head">
          <p className="eyebrow" data-reveal>
            Proving ground
          </p>
          <h2 className="sec__title" data-split="word" ref={titleRef}>
            <SplitText text="Two thousand km before sign-off" />
          </h2>
        </header>

        <div className="road__meta">
          <p>
            Nardò, Idiada, Nürburgring. Every car in the batch drives the same loop before it is signed
            off — scroll to run it.
          </p>
          <div className="road__gauge" aria-hidden="true" ref={gaugeRef}>
            <span className="road__gaugeBar">
              <i />
            </span>
            <span className="road__gaugeLabel" data-road-readout>
              {speed} km/h
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
