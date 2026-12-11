import type { APIRoute } from "astro";
import { getAdminSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getVisitorCounts, recordVisit } from "@/lib/db/visitors";
import { json } from "@/lib/http";

// Called once per page view by the layout script. Public pages are static files,
// so the visit is recorded here instead of in middleware, and the footer counts
// and admin-only links come back in the same response. Bots are skipped inside
// recordVisit, and repeat views on the same day skip the D1 writes by cookie.
export const POST: APIRoute = async ({ locals, cookies, request }) => {
  const db = getDb(locals);
  await recordVisit(db, cookies, request);
  const [visitorCounts, adminSession] = await Promise.all([getVisitorCounts(db), getAdminSession(db, request)]);
  return json({ ...visitorCounts, admin: Boolean(adminSession) }, { headers: { "cache-control": "no-store" } });
};
