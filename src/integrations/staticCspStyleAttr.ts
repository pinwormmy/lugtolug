import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";

// Prerendered pages get their Content-Security-Policy from a <meta> tag that
// Astro writes at build time. Server responses get `style-src-attr
// 'unsafe-inline'` appended by src/middleware.ts (the templates use inline style
// attributes, which a hash-based style-src blocks), but static files never pass
// through the middleware and Astro's csp config does not accept that directive,
// so the same directive is appended to each built page's meta tag here.

const CSP_META = /(<meta http-equiv="content-security-policy" content=")([^"]*)(")/i;
const DIRECTIVE = "style-src-attr 'unsafe-inline'";

async function* htmlFiles(dir: string): AsyncGenerator<string> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* htmlFiles(path);
    else if (entry.name.endsWith(".html")) yield path;
  }
}

export function addStyleAttrToStaticCsp(html: string): string {
  return html.replace(CSP_META, (match, start: string, policy: string, end: string) => {
    if (/style-src-attr/i.test(policy)) return match;
    const trimmed = policy.trim().replace(/;$/, "");
    return `${start}${trimmed}; ${DIRECTIVE.replace(/'/g, "&#39;")}${end}`;
  });
}

export function staticCspStyleAttr(): AstroIntegration {
  return {
    name: "static-csp-style-attr",
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        let updated = 0;
        for await (const file of htmlFiles(fileURLToPath(dir))) {
          const html = await readFile(file, "utf8");
          const next = addStyleAttrToStaticCsp(html);
          if (next !== html) {
            await writeFile(file, next);
            updated += 1;
          }
        }
        logger.info(`Added style-src-attr to the CSP of ${updated} prerendered pages.`);
      }
    }
  };
}
