import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { getVisitorCounts, recordVisit } from "@/lib/db/visitors";

const BROWSER_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15";

function migration(name: string): string {
  return readFileSync(new URL(`../../../migrations/${name}`, import.meta.url), "utf8");
}

// Runs the real migration SQL so the trigger and backfill are what get tested.
function createSqlite(options: { counter?: boolean } = {}) {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(migration("0011_add_visitor_counts.sql"));
  if (options.counter ?? true) sqlite.exec(migration("0014_add_daily_visit_counts.sql"));
  return sqlite;
}

// Just the slice of the D1 API the visitor code uses.
function asD1(sqlite: DatabaseSync) {
  return {
    prepare(sql: string) {
      let params: string[] = [];
      const statement = {
        bind(...values: string[]) {
          params = values;
          return statement;
        },
        async first() {
          return sqlite.prepare(sql).get(...params) ?? null;
        },
        async run() {
          sqlite.prepare(sql).run(...params);
          return { meta: {} };
        }
      };
      return statement;
    }
  } as never;
}

function createCookies(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    cookies: {
      get(name: string) {
        const value = values.get(name);
        return value === undefined ? undefined : { value };
      },
      set(name: string, value: string) {
        values.set(name, value);
      }
    } as never
  };
}

function pageRequest() {
  return new Request("https://example.com/", { headers: { "user-agent": BROWSER_UA } });
}

describe("visitor counts", () => {
  it("counts each visitor once per day from the counter row", async () => {
    const sqlite = createSqlite();
    const db = asD1(sqlite);

    const first = createCookies();
    await recordVisit(db, first.cookies, pageRequest());
    // Same visitor without the day-guard cookie takes the upsert's DO UPDATE path.
    const visitorId = first.values.get("l2l_visitor") ?? "";
    await recordVisit(db, createCookies({ l2l_visitor: visitorId }).cookies, pageRequest());
    await recordVisit(db, createCookies().cookies, pageRequest());

    expect(await getVisitorCounts(db)).toEqual({ dailyVisitors: 2, totalVisitors: 2 });
  });

  it("backfills counts for visits recorded before the migration", () => {
    const sqlite = createSqlite({ counter: false });
    const visits = [
      ["a", "2026-11-03"],
      ["b", "2026-11-03"],
      ["a", "2026-11-04"]
    ];
    for (const [visitorId, visitDate] of visits) {
      sqlite.prepare("INSERT OR IGNORE INTO site_visitors (visitor_id) VALUES (?)").run(visitorId);
      sqlite.prepare("INSERT INTO site_daily_visits (visitor_id, visit_date) VALUES (?, ?)").run(visitorId, visitDate);
    }

    sqlite.exec(migration("0014_add_daily_visit_counts.sql"));

    expect(sqlite.prepare("SELECT visit_date, visitors FROM site_daily_visit_counts ORDER BY visit_date").all()).toEqual([
      { visit_date: "2026-11-03", visitors: 2 },
      { visit_date: "2026-11-04", visitors: 1 }
    ]);
  });

  it("reports zero before anyone visits today", async () => {
    expect(await getVisitorCounts(asD1(createSqlite()))).toEqual({ dailyVisitors: 0, totalVisitors: 0 });
  });
});
