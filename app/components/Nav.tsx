import { useEffect, useRef, useState } from "react";

import { NAV_LINKS } from "~/data/content";
import { ScrollTrigger } from "~/lib/gsap";
import { isEnabled, setEnabled } from "~/lib/sound";
import { useStage } from "~/showcase/StageProvider";

/**
 * Nav — three scroll states plus the mobile panel.
 *   1. stuck     — transparent over the hero, frosted bar once scrolled
 *   2. auto-hide — slides away scrolling down, returns scrolling up
 *   3. active    — aria-current follows the section in view
 * All three run on ScrollTrigger, i.e. on the Lenis clock.
 */
export function Nav() {
  const { lenisRef } = useStage();

  const [stuck, setStuck] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [sound, setSound] = useState(false);

  // The auto-hide trigger reads `open` from a ref: recreating the trigger on
  // every toggle would drop its scroll state mid-gesture.
  const openRef = useRef(open);
  openRef.current = open;

  useEffect(() => {
    setSound(isEnabled());
  }, []);

  /* 1 + 2. stuck + auto-hide */
  useEffect(() => {
    const st = ScrollTrigger.create({
      start: "top -90", // ~one nav height past the top
      end: 99999,
      onUpdate: (self) => {
        setStuck(true);
        // Never hide while the mobile panel is open, or the links vanish mid-tap.
        setHidden(self.direction === 1 && !openRef.current);
      },
      onLeaveBack: () => {
        setStuck(false);
        setHidden(false);
      },
    });
    return () => st.kill();
  }, []);

  /* 3. active link */
  useEffect(() => {
    const triggers = NAV_LINKS.map(({ href }) => {
      const id = href.slice(1);
      const section = document.getElementById(id);
      if (!section) return null;
      return ScrollTrigger.create({
        trigger: section,
        start: "top 45%",
        end: "bottom 45%",
        onToggle: (self) => self.isActive && setActive(id),
      });
    });
    return () => triggers.forEach((t) => t?.kill());
  }, []);

  /* mobile panel: Lenis would keep scrolling the page behind it */
  useEffect(() => {
    document.body.classList.toggle("has-nav-open", open);
    if (open) lenisRef.current?.stop();
    else lenisRef.current?.start();
  }, [open, lenisRef]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const mq = window.matchMedia("(min-width: 861px)");
    const onWide = (e: MediaQueryListEvent) => e.matches && setOpen(false);
    document.addEventListener("keydown", onKey);
    mq.addEventListener("change", onWide);
    return () => {
      document.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onWide);
      document.body.classList.remove("has-nav-open");
    };
  }, []);

  const toggleSound = () => {
    const next = !sound;
    setEnabled(next);
    setSound(next);
  };

  const cls = ["nav", stuck && "is-stuck", hidden && "is-hidden", open && "is-open"]
    .filter(Boolean)
    .join(" ");

  return (
    <header className={cls} data-nav>
      <a className="nav__brand" href="#top" aria-label="Superio, back to top">
        Superio<i aria-hidden="true">®</i>
      </a>

      <nav className="nav__panel" data-nav-panel id="nav-panel" aria-label="Sections">
        {NAV_LINKS.map(({ href, label }) => (
          <a
            key={href}
            href={href}
            data-nav-link
            aria-current={active === href.slice(1) ? "true" : undefined}
            onClick={() => setOpen(false)}
          >
            {label}
          </a>
        ))}
      </nav>

      <div className="nav__actions">
        <button className="sound" data-sound-toggle data-on={String(sound)} aria-pressed={sound} onClick={toggleSound}>
          <i aria-hidden="true" />
          <span data-sound-label>{sound ? "sound on" : "sound off"}</span>
        </button>

        <button
          className="burger"
          data-nav-toggle
          aria-expanded={open}
          aria-controls="nav-panel"
          onClick={() => setOpen((v) => !v)}
        >
          <span className="sr-only">Menu</span>
          <i aria-hidden="true" />
          <i aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
