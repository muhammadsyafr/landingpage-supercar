import { Fragment } from "react";

/**
 * Per-word / per-char spans for stagger reveals (no SplitText licence needed).
 *
 * Port note: the vanilla build rewrote textContent at runtime. Here React
 * renders the spans, so the server HTML already contains them — no layout
 * shift on hydration, and hooks only ever animate `.split__i`.
 */
export function SplitText({ text, mode = "word" }: { text: string; mode?: "word" | "char" }) {
  const units = mode === "char" ? [...text] : text.trim().split(/\s+/);

  return (
    <>
      {units.map((u, i) => (
        <Fragment key={`${u}-${i}`}>
          <span className="split__o">
            {/* char mode: a plain space in an inline-block collapses */}
            <span className="split__i">{u === " " ? " " : u}</span>
          </span>
          {mode === "word" && i < units.length - 1 ? " " : null}
        </Fragment>
      ))}
    </>
  );
}
