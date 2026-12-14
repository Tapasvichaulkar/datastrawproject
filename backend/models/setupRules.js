// Sets up sample data for section B. Run from your backend folder:
//   node --env-file=.env scripts/setupRules.js
// It OVERWRITES employee weekly offs and the rule for each assigned brand + process.
import mongoose from "mongoose";
import Assignment from "../models/Assignment.js";
import Employee from "../models/Employee.js";
import WorkingRule from "../models/WorkingRule.js";
import Holiday from "../models/Holiday.js";

const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
if (!uri) throw new Error("Set MONGODB_URI in your .env file");

const CALENDARS = [
  { label: "365 days", workingDays: [0, 1, 2, 3, 4, 5, 6], operatesOnHolidays: true },
  { label: "Daily, holidays off", workingDays: [0, 1, 2, 3, 4, 5, 6], operatesOnHolidays: false },
  { label: "Sundays and holidays off", workingDays: [1, 2, 3, 4, 5, 6], operatesOnHolidays: false },
];

const HOLIDAYS = [
  ["2026-12-25", "Christmas"],
  ["2027-01-01", "New Year"],
  ["2027-01-26", "Republic Day"],
];

await mongoose.connect(uri);

for (const [date, name] of HOLIDAYS) {
  await Holiday.updateOne({ date: new Date(date) }, { name }, { upsert: true });
}

const assignments = await Assignment.find({ active: true }).lean();

// brand -> process -> employees
const brands = new Map();
for (const a of assignments) {
  const brand = String(a.brand);
  const process = String(a.process);
  if (!brands.has(brand)) brands.set(brand, new Map());
  const processes = brands.get(brand);
  if (!processes.has(process)) processes.set(process, new Set());
  processes.get(process).add(String(a.employee));
}

const sevenDay = new Set(); // employees who serve a brand that runs on Sundays
let brandIndex = 0;

for (const [brand, processes] of [...brands].sort()) {
  let processIndex = 0;

  for (const [process, people] of [...processes].sort()) {
    // Processes of the same brand get different calendars
    const { label, ...calendar } = CALENDARS[(brandIndex + processIndex) % CALENDARS.length];

    await WorkingRule.updateOne(
      { brand, process },
      {
        ...calendar,
        name: label,
        minimumStaff: 1,
        allowedShifts: ["Morning", "General", "Night"],
        active: true,
      },
      { upsert: true }
    );

    if (calendar.workingDays.includes(0)) people.forEach((id) => sevenDay.add(id));
    processIndex++;
  }
  brandIndex++;
}

// Different days off for people in the same process (0 = Sunday)
const SEVEN_DAY_OFFS = [[0, 1], [2, 3], [4, 5], [5, 6], [1, 2], [3, 4], [6, 0]];
// Teams closed on Sunday: Sunday plus a different second day each
const SUNDAY_CLOSED_OFFS = [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [6, 0]];

const employees = await Employee.find({ status: "Active" }).sort({ name: 1 }).lean();
const active = new Set(employees.map((e) => String(e._id)));
const offs = new Map(); // employee -> weekly offs
const counters = new Map(); // process -> next pattern

const ordered = [...assignments].sort((x, y) =>
  `${x.process}|${x.brand}|${x.employee}`.localeCompare(`${y.process}|${y.brand}|${y.employee}`)
);

for (const item of ordered) {
  const id = String(item.employee);
  if (!active.has(id) || offs.has(id)) continue;

  const patterns = sevenDay.has(id) ? SEVEN_DAY_OFFS : SUNDAY_CLOSED_OFFS;
  const next = counters.get(String(item.process)) ?? 0;
  offs.set(id, patterns[next % patterns.length]);
  counters.set(String(item.process), next + 1);
}

for (const [id, weeklyOffs] of offs) {
  await Employee.updateOne({ _id: id }, { weeklyOffs, maxConsecutiveWorkDays: 6 });
}

// Shared processes need 2 people on one day when the whole team is normally in
for (const [brand, processes] of brands) {
  for (const [process, people] of processes) {
    if (people.size < 2) continue;

    const rule = await WorkingRule.findOne({ brand, process }).lean();
    const day = rule.workingDays.find((d) =>
      [...people].every((id) => !offs.get(id)?.includes(d))
    );

    await WorkingRule.updateOne(
      { brand, process },
      { minimumStaffByDay: day === undefined ? {} : { [day]: 2 } }
    );
  }
}

console.log(`Updated ${offs.size} employees and ${brands.size} brands.`);
await mongoose.disconnect();