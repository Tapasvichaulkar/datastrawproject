import Employee from "../models/Employee.js";
import Assignment from "../models/Assignment.js";
import Leave from "../models/Leave.js";
import WorkingRule from "../models/WorkingRule.js";
import Holiday from "../models/Holiday.js";

import { validateEntries } from "./rosterValidator.js";

// Generate all dates for a selected month
function getMonthDates(month) {
  const [year, monthNumber] = month.split("-").map(Number);
  const daysInMonth = new Date(year, monthNumber, 0).getDate();

  return Array.from({ length: daysInMonth }, (_, index) => {
    return new Date(Date.UTC(year, monthNumber - 1, index + 1, 12));
  });
}

// Generate monthly roster
export const generateRoster = async (month) => {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new Error("Month must be in YYYY-MM format");
  }

  const employees = await Employee.find({ status: "Active" }).lean();
  const assignments = await Assignment.find({ active: true }).lean();
  const leaves = await Leave.find({ status: "Approved" }).lean();
  const rules = await WorkingRule.find({ active: { $ne: false } }).lean();
  const holidays = await Holiday.find().lean();

  const dates = getMonthDates(month);
  const entries = [];

  const DAY = 86400000;
  const SHIFTS = ["Morning", "General", "Night"];
  const key = (date) => new Date(date).toISOString().slice(0, 10);

  // Build whole Monday-Sunday weeks, so a week split by the month end still works
  const weeks = [];
  const first = dates[0].getTime();
  const last = dates[dates.length - 1].getTime();
  const firstMonday = first - ((dates[0].getUTCDay() + 6) % 7) * DAY;

  for (let start = firstMonday; start <= last; start += 7 * DAY) {
    weeks.push(Array.from({ length: 7 }, (_, i) => new Date(start + i * DAY)));
  }

  // Most specific rule wins: brand + process, brand, process, global
  const ruleFor = (assignment) => {
    const score = (r) => (r.brand ? 2 : 0) + (r.process ? 1 : 0);

    return rules
      .filter(
        (r) =>
          (!r.brand || String(r.brand) === String(assignment?.brand)) &&
          (!r.process || String(r.process) === String(assignment?.process))
      )
      .sort(
        (a, b) =>
          score(b) - score(a) ||
          new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0)
      )[0];
  };

  const holidayKeys = new Set(holidays.map((h) => key(h.date)));

  // Is this brand/process open on this date? (working days + holiday setting)
  const isOpen = (assignment, date) => {
    const rule = ruleFor(assignment);
    if (!rule) return true;
    if (rule.operatesOnHolidays === false && holidayKeys.has(key(date))) return false;
    return rule.workingDays.includes(date.getUTCDay());
  };

  for (const [employeeIndex, employee] of employees.entries()) {
    const own = assignments.filter(
      (item) =>
        String(item.employee) === String(employee._id) &&
        key(item.effectiveFrom) <= key(last) &&
        (!item.effectiveTo || key(item.effectiveTo) >= key(first))
    );

    const onLeave = (date) =>
      leaves.some(
        (leave) =>
          String(leave.employee) === String(employee._id) &&
          key(leave.startDate) <= key(date) &&
          key(leave.endDate) >= key(date)
      );

    const isWeeklyOff = (date) =>
      (employee.weeklyOffs ?? []).includes(date.getUTCDay());

    // If any of their processes is closed on Sundays and holidays (like Lux),
    // the employee is off completely on those days
    const closedForAll = (date) =>
      own.some((item) => {
        const rule = ruleFor(item);
        return (
          rule?.operatesOnHolidays === false &&
          !rule.workingDays.includes(0) &&
          !isOpen(item, date)
        );
      });

    for (const week of weeks) {
      const open = week.filter(
        (date) => !own.length || own.some((item) => isOpen(item, date))
      );

      // FIX: work only on days the brand/process is open (Sundays and closed
      // holidays are skipped), minus weekly offs and leave
      const working = new Set(
        week
          .filter((d) => !onLeave(d) && !isWeeklyOff(d) && !closedForAll(d))
          .filter((d) => open.includes(d))
          .map(key)
      );

      const weekNumber = Math.floor(week[0].getTime() / (7 * DAY));

      for (const date of week) {
        if (date.getTime() < first || date.getTime() > last) continue;

        const assignment = own.find((item) => isOpen(item, date)) ?? own[0];
        const rule = ruleFor(assignment);
        const ruleShifts = rule?.allowedShifts ?? [];
        const rotation = SHIFTS.filter(
          (s) => !ruleShifts.length || ruleShifts.includes(s)
        );
        const allowed = rotation.length ? rotation : ruleShifts;

        let shift = "OFF";

        if (working.has(key(date))) {
          const preferred = employee.shiftPreference;

          // Keep a Morning/Afternoon/Night preference, otherwise rotate weekly
          shift =
            preferred !== "General" && allowed.includes(preferred)
              ? preferred
              : allowed[(employeeIndex + weekNumber) % allowed.length];
        }

        entries.push({
          employee: employee._id,
          date,
          shift,
          brand: assignment?.brand,
          process: assignment?.process,
          pod: assignment?.pod,
          source: "Generated",
        });
      }
    }
  }

  // Validate generated roster
  const conflicts = await validateEntries(entries, employees);

  return {
    month,
    entries,
    conflicts,
    status: conflicts.some((conflict) => conflict.severity === "critical")
      ? "Draft"
      : "Validated",
    generatedAt: new Date(),
  };
};