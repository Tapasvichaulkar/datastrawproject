// Read-only check. Run from the backend folder: node check-db.mjs 2026-12
import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "./config/db.js";
import Roster from "./models/Roster.js";
import WorkingRule from "./models/WorkingRule.js";
import Assignment from "./models/Assignment.js";

const month = process.argv[2] ?? "2026-12";
await connectDB();

const names = async (collection) =>
  new Map(
    (await mongoose.connection.db.collection(collection).find().toArray()).map(
      (d) => [String(d._id), d.name]
    )
  );
const brands = await names("brands");
const processes = await names("processes");
const brandName = (id) => (id ? brands.get(String(id)) ?? String(id) : "ALL");
const processName = (id) => (id ? processes.get(String(id)) ?? String(id) : "ALL");

console.log("\n=== WORKING RULES ===");
console.table(
  (await WorkingRule.find().lean()).map((r) => ({
    brand: brandName(r.brand),
    process: processName(r.process),
    minimumStaff: r.minimumStaff,
    byDay: JSON.stringify(r.minimumStaffByDay ?? {}),
    active: r.active,
    updated: r.updatedAt?.toISOString().slice(0, 16),
  }))
);

console.log("\n=== PEOPLE ASSIGNED PER BRAND / PROCESS ===");
const people = {};
for (const a of await Assignment.find({ active: true }).lean()) {
  const unit = `${brandName(a.brand)} / ${processName(a.process)}`;
  (people[unit] ??= new Set()).add(String(a.employee));
}
console.table(
  Object.entries(people).map(([unit, set]) => ({ unit, people: set.size }))
);

console.log(`\n=== SAVED ROSTERS FOR ${month} (times are UTC) ===`);
console.table(
  (await Roster.find({ month }).lean()).map((r) => ({
    id: String(r._id),
    entries: r.entries.length,
    manualChanges: r.entries.filter((e) => e.source === "Manual").length,
    savedConflicts: r.conflicts.length,
    updated: r.updatedAt?.toISOString().slice(0, 19),
  }))
);

await mongoose.disconnect();