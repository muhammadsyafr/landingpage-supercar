import { FOOTER_COLS } from "~/data/content";

/**
 * Footer — its own landmark, and the only place the sanguine glow rises from.
 * Figures across the page are illustrative placeholders, not homologated data.
 */
export function Footer() {
  return (
    <footer className="footer">
      <div className="footer__top">
        <div className="footer__brand">
          <a className="footer__logo" href="#top">
            Superio<i aria-hidden="true">®</i>
          </a>
          <p>Mid-engine hybrid GT, hand-assembled in batches of forty.</p>
          <ul className="footer__social">
            <li>
              <a href="#cta">Instagram</a>
            </li>
            <li>
              <a href="#cta">YouTube</a>
            </li>
            <li>
              <a href="#cta">X</a>
            </li>
          </ul>
        </div>

        <nav className="footer__cols" aria-label="Footer">
          {FOOTER_COLS.map(({ title, links }) => (
            <div key={title}>
              <h3>{title}</h3>
              <ul>
                {links.map(({ href, label }) => (
                  <li key={label}>
                    <a href={href}>{label}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <a className="footer__wordmark" href="#top" tabIndex={-1} aria-hidden="true">
        Superio
      </a>

      <div className="footer__bottom">
        <span>© 2026 Superio Automobili</span>
        <span>Figures are illustrative placeholders, not homologated data.</span>
        <span>Jakarta · Maranello</span>
      </div>
    </footer>
  );
}
