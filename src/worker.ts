// Worker entry point (astro.config.mjs `workerEntryPoint`), identical to the
// adapter's default except for the seed import below.
import type { SSRManifest } from "astro";
import { App } from "astro/app";
import { handle } from "@astrojs/cloudflare/handler";
// Astro loads middleware and page modules with lazy import(), so without this the
// first request in every new isolate parses and builds the 8k-record seed catalog
// (~86 ms locally), which can count against that request's 10 ms free-plan CPU
// limit. Importing it here evaluates it in the Worker's global scope, under the
// 1 s startup limit instead.
import "@/lib/seed";
import { getCanonicalHostRedirect, getTrailingSlashRedirect } from "@/lib/seo";

type HandleArgs = Parameters<typeof handle>;

export function createExports(manifest: SSRManifest) {
  const app = new App(manifest);
  const fetch = (request: HandleArgs[2], env: HandleArgs[3], context: HandleArgs[4]) => {
    // Prerendered pages skip Astro middleware, so the canonical-URL redirects it
    // does for on-demand pages are repeated here for every request.
    const redirect = getCanonicalUrlRedirect(new URL(request.url));
    if (redirect) return Response.redirect(redirect.toString(), 301);
    return handle(manifest, app, request, env, context);
  };
  return { default: { fetch } };
}

/**
 * www host, a trailing slash, or a `.html` suffix (static pages are built as
 * `/path.html` files) all redirect to the one indexable URL.
 */
function getCanonicalUrlRedirect(url: URL): URL | null {
  if (url.pathname.endsWith(".html")) {
    const redirectUrl = getCanonicalHostRedirect(url) ?? new URL(url);
    redirectUrl.pathname = url.pathname.slice(0, -".html".length).replace(/\/index$/, "") || "/";
    return redirectUrl;
  }
  return getCanonicalHostRedirect(url) ?? getTrailingSlashRedirect(url);
}
