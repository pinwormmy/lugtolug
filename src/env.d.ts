/// <reference path="../.astro/types.d.ts" />
/// <reference types="astro/client" />
/// <reference types="@cloudflare/workers-types" />

interface RuntimeEnv {
  DB?: D1Database;
}

declare namespace App {
  interface Locals {
    runtime?: {
      env: RuntimeEnv;
    };
    /** Set by 404.astro before it rewrites to a catalog fallback page. */
    catalogFallback?:
      | { kind: "watch"; watch: import("@/types").WatchWithSources; similarWatches: import("@/lib/watchGroups").WatchDisplayGroup[] }
      | { kind: "brand"; brandSlug: string; brandWatches: import("@/types").WatchWithSources[] };
  }
}
