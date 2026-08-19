import { useRef, useState } from "react";

import { ALLOC_STEPS } from "~/data/content";
import { useMagnetic, useRevealGroup, useSplitReveal } from "~/hooks/animations";
import { play } from "~/lib/sound";
import { SplitText } from "./SplitText";

/**
 * Allocation — reads top-down: headline, availability bar, then the process
 * itself beside the register-interest form. The form is the actionable end of
 * step 01, not a card competing with the copy.
 *
 * The POST goes to this app's own /api/subscribe action. Provider API keys
 * (Brevo/Mailchimp) live in server env there and never reach this bundle —
 * secrets management.
 */
export function Allocation() {
  const sectionRef = useRevealGroup<HTMLElement>();
  const titleRef = useSplitReveal<HTMLHeadingElement>();
  const submitRef = useMagnetic<HTMLButtonElement>();

  const emailRef = useRef<HTMLInputElement | null>(null);
  const consentRef = useRef<HTMLInputElement | null>(null);
  const [status, setStatus] = useState<{ msg: string; ok: boolean } | null>(null);

  const say = (msg: string, ok = false) => setStatus({ msg, ok });

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const email = emailRef.current?.value.trim() ?? "";

    if (!email || !emailRef.current?.checkValidity()) {
      say("enter a valid email address.");
      emailRef.current?.focus();
      return;
    }
    // Explicit opt-in is collected before anything is sent, not assumed.
    if (consentRef.current && !consentRef.current.checked) {
      say("tick the consent box to continue.");
      consentRef.current.focus();
      return;
    }

    const market = (form.elements.namedItem("market") as HTMLSelectElement | null)?.value ?? null;
    say("sending…");

    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, market, consent: true }),
      });
      const data = (await res.json().catch(() => ({}))) as { demo?: boolean; error?: string };

      if (data.demo) {
        say("demo mode, no endpoint wired yet.", true);
        play("open");
        return;
      }
      if (res.ok) {
        form.reset();
        say("you are on the list. check your inbox.", true);
      } else {
        say(data.error ?? "something went wrong. try again.");
      }
      play(res.ok ? "open" : "tick");
    } catch {
      say("network error. try again.");
    }
  }

  return (
    <section className="cta solid" id="cta" data-reveal-group ref={sectionRef}>
      <header className="alloc__head">
        <p className="eyebrow" data-reveal>
          Allocation · batch 04
        </p>
        <h2 className="cta__title" data-split="char" ref={titleRef}>
          <SplitText text="Take the horizon" mode="char" />
        </h2>
        <p className="alloc__lead" data-reveal>
          Forty cars per batch, released in order of registration. Joining costs nothing and holds your
          place in the queue, not a delivery date.
        </p>
      </header>

      <div className="alloc__bar" data-reveal>
        <div className="alloc__meter" style={{ ["--fill" as string]: 0.7 }}>
          <span className="alloc__meterHead">
            <b>28</b> of 40 claimed
            <i>batch closes when full</i>
          </span>
          <span className="alloc__meterTrack">
            <i />
          </span>
        </div>

        <dl className="alloc__facts">
          <div>
            <dt>Batch</dt>
            <dd>04 / 26</dd>
          </div>
          <div>
            <dt>Opens</dt>
            <dd>Q3 2026</dd>
          </div>
          <div>
            <dt>Deposit</dt>
            <dd>None</dd>
          </div>
        </dl>
      </div>

      <div className="alloc__grid">
        <ol className="alloc__steps" data-reveal>
          {ALLOC_STEPS.map(({ n, title, body }) => (
            <li key={n}>
              <span className="alloc__step">{n}</span>
              <h3>{title}</h3>
              <p>{body}</p>
            </li>
          ))}
        </ol>

        <form className="alloc__form" data-newsletter noValidate data-reveal onSubmit={onSubmit}>
          <h3 className="alloc__formTitle">Register interest</h3>

          <label className="field">
            <span>Email</span>
            <input type="email" name="email" required placeholder="you@domain.com" autoComplete="email" ref={emailRef} />
          </label>

          <label className="field">
            <span>Delivery market</span>
            <select name="market" defaultValue="id">
              <option value="id">Indonesia</option>
              <option value="sg">Singapore</option>
              <option value="my">Malaysia</option>
              <option value="other">Elsewhere</option>
            </select>
          </label>

          <label className="field field--check">
            <input type="checkbox" name="consent" value="yes" ref={consentRef} />
            <span>I agree to be contacted about this allocation. Withdrawable at any time.</span>
          </label>

          <button className="btn btn--full" type="submit" data-magnetic ref={submitRef}>
            <span data-magnetic-label>Join the list</span>
          </button>

          <p className="alloc__status" data-state={status ? (status.ok ? "ok" : "busy") : undefined} role="status" aria-live="polite">
            {status?.msg ?? ""}
          </p>
        </form>
      </div>
    </section>
  );
}
