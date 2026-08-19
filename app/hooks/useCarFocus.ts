import { useEffect } from "react";

import { ScrollTrigger } from "~/lib/gsap";
import { useStage } from "~/showcase/StageProvider";

/**
 * The hero car is large, so left-aligned overlay copy would sit on top of it.
 * While one of these sections is in view the scene eases the car right
 * (FOCUS_X in scene.js); everywhere else it returns to centre. Portrait ignores
 * the request — copy is full width there and the car stays centred.
 */
const RIGHT_ALIGNED = ["#design", "#power", "#spec", ".benefits"];

export function useCarFocus() {
  const { sceneRef } = useStage();

  useEffect(() => {
    const triggers = RIGHT_ALIGNED.map((sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      return ScrollTrigger.create({
        trigger: el,
        start: "top 70%",
        end: "bottom 30%",
        onToggle: (self) => sceneRef.current?.setFocus(self.isActive ? "right" : "center"),
      });
    });
    return () => triggers.forEach((t) => t?.kill());
  }, [sceneRef]);
}
