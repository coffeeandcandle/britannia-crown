// ONE-OFF (requested by the admin, 30 Nov 2026): The Pushkina Family has two child records for the same
// child, Rima Khalil. Keep the older record, move every link (lessons, lesson requests, family notes) from
// the duplicate onto it, copy over a year group if the kept one has none, then delete the duplicate.
// Touches nothing else. Only acts when it finds exactly one family and exactly two matching children;
// otherwise it prints what it found and changes nothing. Safe to run again (it then finds one child).
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url || process.env.VERCEL_ENV !== "production") {
  console.log("Rima merge: skipped (production only).");
  process.exit(0);
}
const local = /localhost|127\.0\.0\.1|\/var\/run/.test(url);
const db = new pg.Client({ connectionString: url, ssl: local ? false : { rejectUnauthorized: true } });
const count = async (sql, id) => (await db.query(sql, [id])).rows[0].n;
const links = async (id) => ({
  lessons: await count("SELECT count(*)::int AS n FROM sessions WHERE child_id = $1", id),
  requests: await count("SELECT count(*)::int AS n FROM lesson_requests WHERE child_id = $1", id),
  notes: await count("SELECT count(*)::int AS n FROM family_notes WHERE child_id = $1", id),
});

try {
  await db.connect();
  const fams = (await db.query("SELECT id, name FROM families WHERE lower(trim(name)) = 'the pushkina family'")).rows;
  if (fams.length !== 1) {
    console.log(`Rima merge: expected one "The Pushkina Family", found ${fams.length}. Nothing changed.`);
  } else {
    const fam = fams[0];
    // Print every child on the family so the log shows exactly what is there.
    const all = (await db.query("SELECT id, name, year_group FROM children WHERE family_id = $1 ORDER BY created_at, id", [fam.id])).rows;
    console.log(`Rima merge: children on ${fam.name} (id ${fam.id}): ${all.map((c) => `#${c.id} "${c.name}"${c.year_group ? ` (${c.year_group})` : ""}`).join(", ") || "none"}`);
    // Both records are Rima, however the name was typed ("Rima", "Rima Khalil", "rima khalil "...).
    const kids = (await db.query(
      "SELECT id, name, year_group, created_at FROM children WHERE family_id = $1 AND lower(name) LIKE '%rima%' ORDER BY created_at, id",
      [fam.id],
    )).rows;
    if (kids.length !== 2) {
      console.log(`Rima merge: found ${kids.length} record(s) with "Rima" in the name on ${fam.name}. Nothing changed.`);
    } else {
      const [keep, dup] = kids;
      const before = { keep: await links(keep.id), dup: await links(dup.id) };
      console.log(`Rima merge: keeping child ${keep.id} (${keep.year_group ?? "no year group"}), removing duplicate ${dup.id} (${dup.year_group ?? "no year group"}).`);
      console.log(`Rima merge: before ${JSON.stringify(before)}`);
      await db.query("BEGIN");
      await db.query("UPDATE sessions SET child_id = $1 WHERE child_id = $2", [keep.id, dup.id]);
      await db.query("UPDATE lesson_requests SET child_id = $1 WHERE child_id = $2", [keep.id, dup.id]);
      await db.query("UPDATE family_notes SET child_id = $1 WHERE child_id = $2", [keep.id, dup.id]);
      await db.query("UPDATE children SET name = 'Rima Khalil', year_group = COALESCE(year_group, $2) WHERE id = $1", [keep.id, dup.year_group]);
      await db.query("DELETE FROM children WHERE id = $1", [dup.id]);
      const after = await links(keep.id);
      const expected = Object.fromEntries(Object.keys(after).map((k) => [k, before.keep[k] + before.dup[k]]));
      if (JSON.stringify(after) !== JSON.stringify(expected)) {
        await db.query("ROLLBACK");
        console.log(`Rima merge: counts didn't add up (${JSON.stringify(after)} vs ${JSON.stringify(expected)}). Rolled back, nothing changed.`);
      } else {
        await db.query("COMMIT");
        console.log(`Rima merge: done. One Rima Khalil (child ${keep.id}) with ${JSON.stringify(after)}.`);
      }
    }
  }
} catch (error) {
  await db.query("ROLLBACK").catch(() => {});
  console.log("Rima merge: failed, nothing changed.", error.message);
} finally {
  await db.end().catch(() => {});
}
