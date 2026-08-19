import { HERO_SPECS } from "~/data/content";
import { useMagnetic } from "~/hooks/animations";
import { SplitText } from "./SplitText";

/**
 * Hero — three bands: type on top, the car's own clear band in the middle,
 * copy + CTA at the bottom. Row 2 is deliberately empty; scene.js measures the
 * gap between .hero__head and .hero__foot and fits the car into exactly that.
 *
 * The intro tween lives in StageProvider (it is part of the preloader
 * hand-over), so this component only renders the markup it animates.
 */
export function Hero() {
  const ctaRef = useMagnetic<HTMLAnchorElement>();

  return (
    <section className="hero" data-reveal-group>
      <div className="hero__head">
        <p className="eyebrow" data-hero-fade>
          2026 · mid-engine · twin-turbo V8
        </p>
        <h1 className="hero__title" data-hero-title>
          <SplitText text="Built to bend the horizon" />
        </h1>
      </div>

      {/* middle band stays empty on purpose: it is the car's field */}

      <div className="hero__foot">
        <div className="hero__cta" data-hero-fade>
          <a className="btn" data-magnetic ref={ctaRef} href="#design">
            <span data-magnetic-label>Enter showcase</span>
          </a>
          <a className="link" href="#spec">
            Full spec sheet
          </a>
        </div>

        <div className="hero__meta">
          <ul className="hero__specs" data-hero-fade>
            {HERO_SPECS.map(({ value, unit }) => (
              <li key={unit}>
                <b>{value}</b>
                <span>{unit}</span>
              </li>
            ))}
          </ul>

          <div className="dragcue" data-drag-cue data-hero-fade>
            <span className="dragcue__dial" aria-hidden="true">
              <svg viewBox="0 0 48 48" focusable="false">
                <circle className="dragcue__track" cx="24" cy="24" r="21" />
                <circle className="dragcue__arc" cx="24" cy="24" r="21" />
              </svg>
              <i className="dragcue__grip" />
            </span>
            <span className="dragcue__label">
              Drag<em>to rotate</em>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
