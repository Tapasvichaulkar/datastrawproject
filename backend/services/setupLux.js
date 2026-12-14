// Sets up ONLY Lux and Krishna Tembe. Does not touch anyone else.
// Run from your backend folder:  node --env-file=.env scripts/setupLux.js
//
// Lux          -> Sundays + public holidays off. People who are only in Lux get weeklyOffs = [Sunday].
// Krishna Tembe -> 365 days. Rotation week offs on its people are NOT changed.
import mongoose from "mongoose";
import Assignment from "../models/Assignment.js";
import Employee from "../models/Employee.js";
import WorkingRule from "../models/WorkingRule.js";
import Brand from "../models/Brand.js";
import Process from "../models/Process.js";

const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
if (!uri) throw new Error("Set MONGODB_URI in your .env file");

const LUX = "Lux";
const OTHER = "Krishna Tembe";
const byName = (name) => ({ name: new RegExp(`^${name}$`, "i") });

const LUX_CALENDAR = {
  name: "Sundays and holidays off",
  workingDays: [1, 2, 3, 4, 5, 6],
  operatesOnHolidays: false,
};
const OTHER_CALENDAR = {
  name: "365 days",
  workingDays: [0, 1, 2, 3, 4, 5, 6],
  operatesOnHolidays: true,
};

await mongoose.connect(uri);

const lux = await Brand.findOne(byName(LUX));
if (!lux) throw new Error(`Brand "${LUX}" not found`);

// Krishna Tembe can be a brand or a process in your data
const otherBrand = await Brand.findOne(byName(OTHER));
const otherProcess = await Process.findOne(byName(OTHER));
if (!otherBrand && !otherProcess) throw new Error(`"${OTHER}" not found`);

const isOther = (a) =>
  otherBrand
    ? String(a.brand) === String(otherBrand._id)
    : String(a.process) === String(otherProcess._id);

const assignments = await Assignment.find({ active: true }).lean();
const otherAssignments = assignments.filter(isOther);
const luxAssignments = assignments.filter(
  (a) => String(a.brand) === String(lux._id) && !isOther(a)
);

// One rule per brand + process pair (most specific, so it always wins)
const setRules = async (list, calendar) => {
  const pairs = new Map(list.map((a) => [`${a.brand}|${a.process}`, a]));
  for (const a of pairs.values()) {
    await WorkingRule.updateOne(
      { brand: a.brand, process: a.process },
      { ...calendar, minimumStaff: 1, active: true },
      { upsert: true }
    );
  }
  return pairs.size;
};

const luxRules = await setRules(luxAssignments, LUX_CALENDAR);
const otherRules = await setRules(otherAssignments, OTHER_CALENDAR);

// Lux-only people get Sunday off
const luxPeople = new Set(luxAssignments.map((a) => String(a.employee)));
const otherPeople = new Set(otherAssignments.map((a) => String(a.employee)));
const onlyLux = [...luxPeople].filter((id) => !otherPeople.has(id));
const both = [...luxPeople].filter((id) => otherPeople.has(id));

await Employee.updateMany({ _id: { $in: onlyLux } }, { weeklyOffs: [0] });

console.log(`Lux rules set: ${luxRules}. Krishna Tembe rules set: ${otherRules}.`);
console.log(`Sunday off set for ${onlyLux.length} Lux employees.`);
if (both.length) {
  console.log(`Skipped ${both.length} employees in both. Fix by hand:`, both);
}

await mongoose.disconnect();