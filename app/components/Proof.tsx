import { useEffect, useRef, useState } from "react";

import { PROOF } from "~/data/content";
import { useRevealGroup, useSplitReveal } from "~/hooks/animations";
import { prefersReducedMotion } from "~/lib/gsap";
import { SplitText } from "./SplitText";

type MediaState = Record<string, "idle" | "video" | "novideo">;

/**
 * Proof — the <video> plays only while the card is ≥50% in view, and the source
 * is attached lazily on first intersection. The repo ships no MP4s (no encoder
 * on the build machine), so a card whose video 404s keeps the baked WebP loop
 * underneath — that is what `has-no-video` is for.
 */
export function Proof() {
  const sectionRef = useRevealGroup<HTMLElement>();
  const titleRef = useSplitReveal<HTMLHeadingElement>();
  const gridRef = useRef<HTMLDivElement | null>(null);
  const [media, setMedia] = useState<MediaState>({});

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const reduced = prefersReducedMotion();
    const cards = Array.from(grid.querySelectorAll<HTMLElement>("[data-proof]"));

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const card = entry.target as HTMLElement;
          const slug = card.dataset.proof!;
          const video = card.querySelector("video");
          if (!video) return;

          if (entry.isIntersecting) {
            // lazy attach: the source is only fetched once the card is near view
            if (!video.src && video.dataset.src) video.src = video.dataset.src;
            if (!reduced) {
              video.play().catch(() => setMedia((m) => ({ ...m, [slug]: "novideo" })));
            }
          } else {
            video.pause();
          }
        });
      },
      { threshold: 0.5 },
    );

    const offs: Array<() => void> = [];
    cards.forEach((card) => {
      const slug = card.dataset.proof!;
      const video = card.querySelector("video");
      const onError = () => setMedia((m) => ({ ...m, [slug]: "novideo" }));
      const onPlaying = () => setMedia((m) => ({ ...m, [slug]: "video" }));
      video?.addEventListener("error", onError);
      video?.addEventListener("playing", onPlaying);
      offs.push(() => {
        video?.removeEventListener("error", onError);
        video?.removeEventListener("playing", onPlaying);
      });
      io.observe(card);
    });

    return () => {
      io.disconnect();
      offs.forEach((fn) => fn());
    };
  }, []);

  return (
    <section className="proof solid" id="proof" data-reveal-group ref={sectionRef}>
      <header className="sec__head">
        <p className="eyebrow" data-reveal>
          Proof, not adjectives
        </p>
        <h2 className="sec__title" data-split="word" ref={titleRef}>
          <SplitText text="Measured, filmed, repeatable" />
        </h2>
      </header>

      <div className="proof__grid" ref={gridRef}>
        {PROOF.map(({ slug, alt, headline, sub }) => {
          const state = media[slug] ?? "idle";
          const cls = ["proof__card", state === "video" && "has-video", state === "novideo" && "has-no-video"]
            .filter(Boolean)
            .join(" ");
          return (
            <figure className={cls} data-proof={slug} data-reveal key={slug}>
              <div className="proof__media">
                {/* baked loop shows immediately; the video takes over once it can play */}
                <picture>
                  <source
                    media="(prefers-reduced-motion: reduce)"
                    srcSet={`/assets/img/proof-${slug}.avif`}
                    type="image/avif"
                  />
                  <source srcSet={`/assets/img/proof-${slug}.webp`} type="image/webp" />
                  <img
                    src={`/assets/img/proof-${slug}.webp`}
                    alt={alt}
                    width={640}
                    height={440}
                    loading="lazy"
                    decoding="async"
                  />
                </picture>
                <video
                  muted
                  loop
                  playsInline
                  preload="none"
                  data-src={`/assets/video/${slug}.mp4`}
                  poster={`/assets/img/proof-${slug}.avif`}
                />
              </div>
              <figcaption>
                <strong>{headline}</strong>
                <span>{sub}</span>
              </figcaption>
            </figure>
          );
        })}
      </div>
    </section>
  );
}
