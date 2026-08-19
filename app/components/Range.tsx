import { RANGE } from "~/data/content";
import { useRevealGroup, useSplitReveal } from "~/hooks/animations";
import { SplitText } from "./SplitText";

/**
 * Range — AVIF with a WebP fallback, lazy, revealed on scroll. Every still was
 * rendered from the same 3D car (tools/render-shots.mjs in the vanilla repo),
 * with an alpha channel so the page pattern shows through the cards.
 */
export function Range() {
  const sectionRef = useRevealGroup<HTMLElement>();
  const titleRef = useSplitReveal<HTMLHeadingElement>();

  return (
    <section className="range solid" id="range" data-reveal-group ref={sectionRef}>
      <header className="sec__head">
        <p className="eyebrow" data-reveal>
          The full range
        </p>
        <h2 className="sec__title" data-split="word" ref={titleRef}>
          <SplitText text="Every Superio, one page" />
        </h2>
      </header>

      <ul className="range__grid">
        {RANGE.map(({ img, name, spec }) => (
          <li className="range__card" data-reveal key={img}>
            <picture>
              <source srcSet={`/assets/img/${img}.avif`} type="image/avif" />
              <img
                src={`/assets/img/${img}.webp`}
                alt={`Superio ${name}`}
                width={900}
                height={612}
                loading="lazy"
                decoding="async"
              />
            </picture>
            <div className="range__meta">
              <h3>{name}</h3>
              <span>{spec}</span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
