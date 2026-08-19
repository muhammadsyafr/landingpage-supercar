import type { Route } from "./+types/api.subscribe";

/**
 * Newsletter sink.
 *
 * The vanilla build POSTed straight from the browser to whatever `data-endpoint`
 * said, which meant any provider credential would have had to live in the client
 * bundle. Here the browser only ever talks to this route: the provider URL and
 * key are read from server env, are never serialised into a response, and are
 * never logged. Rotate the key at the provider if it is ever echoed anywhere.
 *
 * With NEWSLETTER_ENDPOINT unset the route answers `{ demo: true }` and stores
 * nothing — same demo behaviour as the static site.
 */

type Payload = { email?: unknown; market?: unknown; consent?: unknown };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function action({ request }: Route.ActionArgs) {
  if (request.method !== "POST") {
    return Response.json({ error: "method not allowed" }, { status: 405 });
  }

  const body = (await request.json().catch(() => ({}))) as Payload;
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const market = typeof body.market === "string" ? body.market : null;

  // Server-side re-check: the client validation is UX, not a control.
  if (!EMAIL.test(email)) {
    return Response.json({ error: "enter a valid email address." }, { status: 400 });
  }
  if (body.consent !== true) {
    return Response.json({ error: "tick the consent box to continue." }, { status: 400 });
  }

  const endpoint = process.env.NEWSLETTER_ENDPOINT;
  const key = process.env.NEWSLETTER_API_KEY;
  if (!endpoint) return Response.json({ demo: true });

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(key ? { Authorization: `Bearer ${key}` } : {}),
    },
    body: JSON.stringify({ email, market, consent: true }),
  });

  // Never forward the provider's body: it can echo request headers back.
  if (!res.ok) return Response.json({ error: "something went wrong. try again." }, { status: 502 });
  return Response.json({ ok: true });
}
