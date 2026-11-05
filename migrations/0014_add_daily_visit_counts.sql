-- The layout shows today's visitor count on every page render. Counting
-- site_daily_visits rows reads every visit row of the day (the D1 free tier
-- bills scanned rows), and with per-colo edge caches that grew to ~60% of the
-- daily read quota. A per-day counter row turns it into one primary-key read.
CREATE TABLE IF NOT EXISTS site_daily_visit_counts (
  visit_date TEXT PRIMARY KEY,
  visitors INTEGER NOT NULL DEFAULT 0
);

-- AFTER INSERT does not fire when recordVisit's upsert takes its DO UPDATE
-- path, so each visitor is counted once per day.
CREATE TRIGGER IF NOT EXISTS trg_site_daily_visits_count
AFTER INSERT ON site_daily_visits
BEGIN
  INSERT INTO site_daily_visit_counts (visit_date, visitors) VALUES (NEW.visit_date, 1)
  ON CONFLICT(visit_date) DO UPDATE SET visitors = visitors + 1;
END;

-- Backfill after the trigger exists so no visit recorded in between is missed;
-- overwriting with the full count also absorbs any the trigger already added.
INSERT INTO site_daily_visit_counts (visit_date, visitors)
SELECT visit_date, COUNT(*) FROM site_daily_visits WHERE true GROUP BY visit_date
ON CONFLICT(visit_date) DO UPDATE SET visitors = excluded.visitors;
