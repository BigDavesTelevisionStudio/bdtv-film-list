// Accepts pending recommendations from the command line: the same result as pressing Accept in
// /admin (full OMDB details, seasons and episodes, end of the list). Safe to run again: a title
// that is not pending, or is already on the list, is left alone.
//
//   npm run db:seed-pending -- tt5071412 tt14688458
//
// Needs TURSO_DATABASE_URL, TURSO_AUTH_TOKEN and OMDB_API_KEY.
import { randomUUID } from "node:crypto";
import { createClient } from "@libsql/client";

const ids = process.argv.slice(2);
const { TURSO_DATABASE_URL: url, TURSO_AUTH_TOKEN: authToken, OMDB_API_KEY: apikey } = process.env;
if (!ids.length || ids.some((id) => !/^tt\d+$/.test(id))) throw new Error("Pass one or more IMDB ids");
if (!url || !apikey) throw new Error("TURSO_DATABASE_URL and OMDB_API_KEY must be set");

const db = createClient({ url, authToken });
const OMDB = process.env.OMDB_BASE ?? "https://www.omdbapi.com/";
const known = (value) => (value && value !== "N/A" ? value : null);

async function omdb(params) {
  const res = await fetch(`${OMDB}?${new URLSearchParams({ apikey, ...params })}`);
  // The URL holds the key, so keep it out of the message
  if (!res.ok) throw new Error(`OMDB answered ${res.status} for ${params.i}`);
  return res.json();
}

for (const imdbId of ids) {
  const pending = await db.execute({
    sql: `SELECT 1 FROM "Recommendation" WHERE "imdbId" = ? AND "status" = 'pending'`,
    args: [imdbId],
  });
  if (!pending.rows.length) {
    console.log(`${imdbId}: not pending, skipped`);
    continue;
  }

  const now = new Date().toISOString();
  const writes = [];
  const onList = await db.execute({ sql: `SELECT 1 FROM "Item" WHERE "imdbId" = ?`, args: [imdbId] });
  let summary = "already on the list";

  if (!onList.rows.length) {
    const d = await omdb({ i: imdbId, plot: "full" });
    if (d.Response === "False") throw new Error(`OMDB has no ${imdbId}: ${d.Error}`);

    const itemId = randomUUID();
    writes.push({
      sql: `INSERT INTO "Item" ("id","imdbId","title","type","poster","year","genre","imdbRating","plot","director","actors","addedAt","sortOrder")
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,(SELECT COALESCE(MAX("sortOrder"), -1) + 1 FROM "Item"))`,
      args: [itemId, d.imdbID, d.Title, d.Type, known(d.Poster), known(d.Year), known(d.Genre), known(d.imdbRating),
        known(d.Plot), known(d.Director), known(d.Actors), now],
    });

    let seasons = 0;
    let episodes = 0;
    const total = d.Type === "series" ? Number.parseInt(d.totalSeasons, 10) || 0 : 0;
    for (let n = 1; n <= total; n++) {
      const s = await omdb({ i: imdbId, Season: String(n) });
      if (s.Response === "False") break;
      const seasonId = randomUUID();
      writes.push({ sql: `INSERT INTO "Season" ("id","itemId","seasonNumber") VALUES (?,?,?)`, args: [seasonId, itemId, n] });
      seasons++;
      const seen = new Set();
      for (const e of s.Episodes ?? []) {
        const number = Number.parseInt(e.Episode, 10);
        if (Number.isNaN(number) || seen.has(number)) continue;
        seen.add(number);
        writes.push({
          sql: `INSERT INTO "Episode" ("id","seasonId","episodeNumber","title","imdbId") VALUES (?,?,?,?,?)`,
          args: [randomUUID(), seasonId, number, e.Title, known(e.imdbID)],
        });
        episodes++;
      }
    }
    summary = `added ${d.Title} (${seasons} seasons, ${episodes} episodes)`;
  }

  writes.push({
    sql: `UPDATE "Recommendation" SET "status" = 'accepted', "reviewedAt" = ? WHERE "imdbId" = ? AND "status" = 'pending'`,
    args: [now, imdbId],
  });
  // One transaction a title, so a failure never leaves half a show behind
  await db.batch(writes, "write");
  console.log(`${imdbId}: ${summary}`);
}
