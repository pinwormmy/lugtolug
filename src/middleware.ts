import { defineMiddleware } from "astro:middleware";
import { applySecurityHeaders, exceedsBodyLimit } from "@/lib/securityHeaders";
import { getCanonicalHostRedirect, getTrailingSlashRedirect } from "@/lib/seo";

// Astro only emits its hash-based CSP for built output; the dev server injects
// un-hashed inline scripts, so the policy is skipped there.
const HEADER_OPTIONS = { csp: import.meta.env.PROD };

export const onRequest = defineMiddleware(async (context, next) => {
  // Prerendered pages run through here at build time only; their headers come
  // from public/_headers when Cloudflare Pages serves the static file.
  if (context.isPrerendered) return next();

  const harden = (response: Response) => applySecurityHeaders(response, context.url, HEADER_OPTIONS);

  const canonicalRedirect = getCanonicalHostRedirect(context.url) ?? getTrailingSlashRedirect(context.url);
  if (canonicalRedirect) return harden(Response.redirect(canonicalRedirect, 301));

  // Reject oversized uploads before any handler buffers them with formData().
  if (exceedsBodyLimit(context.request)) {
    return harden(new Response("Request body too large.", { status: 413 }));
  }

  return harden(await next());
});
