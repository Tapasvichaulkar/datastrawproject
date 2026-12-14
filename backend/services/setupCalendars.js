// Sets two calendars. Run from your backend folder:
//   node --env-file=.env scripts/setupCalendars.js
// Lux     : everyone off on Sunday and public holidays
// Krishna : open every day, each employee takes their own week off
import mongoose from "mongoose";
import Assignment from "../models/Assignment.js";
import Employee from "../models/Employee.js";
import Process from "../models/Process.js";
import WorkingRule from "../models/WorkingRule.js";

const CALENDARS = {
  "lux": { workingDays: [1, 2, 3, 4, 5, 6], operatesOnHolidays: false },
  "krishnatembe shop": { workingDays: [0, 1, 2, 3, 4, 5, 6], operatesOnHolidays: true },
};

const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
if (!uri) throw new Error("Set MONGODB_URI in your .env file");

await mongoose.connect(uri);

try {
  const all = await Process.find().lean();
  const processId = {};

  // Check both names before changing anything
  for (const name of Object.keys(CALENDARS)) {
    const found = all.filter((p) => p.name.trim().toLowerCase() === name.toLowerCase());
    if (!found.length) {
      throw new Error(
        `Process "${name}" not found. Your processes: ${all.map((p) => p.name).join(", ")}`
      );
    }
    processId[name] = found.map((p) => p._id); // same name may exist under several brands
  }

  for (const [name, calendar] of Object.entries(CALENDARS)) {
    const process = { $in: processId[name] };

    // Update rules that already exist for this process
    await WorkingRule.updateMany({ process }, calendar);

    // Create a rule for any assigned brand + process that has none
    const assigned = await Assignment.find({ process, active: true }).lean();
    for (const a of assigned) {
      await WorkingRule.updateOne(
        { brand: a.brand, process: a.process },
        { $setOnInsert: { name: `${name} calendar`, minimumStaff: 1, ...calendar } },
        { upsert: true }
      );
    }
    console.log(`${name}: calendar set (${assigned.length} assignment(s))`);
  }

  // Lux-only employees get Sunday as their one week off
  const luxPeople = await Assignment.distinct("employee", { process: { $in: processId.Lux }, active: true });
  const shared = await Assignment.distinct("employee", {
    employee: { $in: luxPeople },
    process: { $nin: processId.Lux },
    active: true,
  });
  const sharedIds = new Set(shared.map(String));
  const luxOnly = luxPeople.filter((id) => !sharedIds.has(String(id)));

  await Employee.updateMany({ _id: { $in: luxOnly } }, { weeklyOffs: [0] });
  console.log(`Sunday week off set for ${luxOnly.length} Lux employee(s)`);

  if (shared.length) {
    const names = await Employee.find({ _id: { $in: shared } }).lean();
    console.log(
      `Not changed (also work for another process): ${names.map((e) => e.name).join(", ")}`
    );
  }
} finally {
  await mongoose.disconnect();
}