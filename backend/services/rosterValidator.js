import mongoose from "mongoose";

import Assignment from "../models/Assignment.js";
import Leave from "../models/Leave.js";
import Holiday from "../models/Holiday.js";
import WorkingRule from "../models/WorkingRule.js";

const dateKey = (date) =>
  new Date(date).toISOString().slice(0, 10);

export const validateEntries = async (entries, employees = []) => {
  const conflicts = [];

  const employeeMap = new Map(
    employees.map((employee) => [
      String(employee._id),
      employee,
    ])
  );

  const leaves = await Leave.find({
    status: "Approved",
  }).lean();

  const rules = await WorkingRule.find({
    active: { $ne: false },
  }).lean();

  const holidays = new Set(
    (await Holiday.find().lean()).map((h) => dateKey(h.date))
  );

  const assignedPerDay = new Set();

  // Validate individual roster entries
  for (const entry of entries) {
    const employeeId = String(
      entry.employee?._id || entry.employee
    );

    const employee = employeeMap.get(employeeId);

    if (!employee) continue;

    const day = new Date(entry.date);
    const dayString = dateKey(day);
    const dayOfWeek = day.getUTCDay();

    if (entry.shift === "OFF") continue;

    // Weekly off conflict
    if (employee.weeklyOffs?.includes(dayOfWeek)) {
      conflicts.push({
        code: "WEEKLY_OFF_ASSIGNMENT",
        severity: "warning",
        message: `${employee.name} assigned on weekly off ${dayString}`,
        date: entry.date,
        employee: employee._id,
      });
    }

    // Approved leave conflict
    const onLeave = leaves.some((leave) => {
      return (
        String(leave.employee) === employeeId &&
        dateKey(leave.startDate) <= dayString &&
        dateKey(leave.endDate) >= dayString
      );
    });

    if (onLeave) {
      conflicts.push({
        code: "LEAVE_CONFLICT",
        severity: "critical",
        message: `${employee.name} assigned during approved leave ${dayString}`,
        date: entry.date,
        employee: employee._id,
      });
    }

    // Double booking
    const bookingKey = `${dayString}|${employeeId}`;

    if (assignedPerDay.has(bookingKey)) {
      conflicts.push({
        code: "DOUBLE_BOOKING",
        severity: "critical",
        message: `${employee.name} has multiple shifts on ${dayString}`,
        date: entry.date,
        employee: employee._id,
      });
    }

    assignedPerDay.add(bookingKey);

    // Non-operating day check
    const rule = findRule(rules, idOf(entry.brand), idOf(entry.process));

    if (rule?.operatesOnHolidays === false && holidays.has(dayString)) {
      conflicts.push({
        code: "NON_OPERATING_DAY",
        severity: "warning",
        message: `${employee.name} assigned on a holiday the brand is closed: ${dayString}`,
        date: entry.date,
        employee: employee._id,
      });
    }
  }

  // Consecutive workday validation
  const grouped = new Map();

  for (const entry of entries) {
    const id = String(entry.employee?._id || entry.employee);

    if (!grouped.has(id)) {
      grouped.set(id, []);
    }

    grouped.get(id).push(entry);
  }

  for (const [id, employeeEntries] of grouped) {
    const employee = employeeMap.get(id);

    if (!employee) continue;

    employeeEntries.sort(
      (a, b) => new Date(a.date) - new Date(b.date)
    );

    let streak = 0;
    let previousDate = null;

    for (const entry of employeeEntries) {
      const currentDate = new Date(entry.date);

      if (entry.shift === "OFF") {
        streak = 0;
        previousDate = currentDate;
        continue;
      }

      if (
        previousDate &&
        (currentDate - previousDate) / 86400000 === 1
      ) {
        streak++;
      } else {
        streak = 1;
      }

      if (streak > employee.maxConsecutiveWorkDays) {
        conflicts.push({
          code: "CONSECUTIVE_DAYS",
          severity: "warning",
          message: `${employee.name} exceeds consecutive workday limit`,
          date: entry.date,
          employee: employee._id,
        });
      }

      previousDate = currentDate;
    }
  }

  conflicts.push(
    ...(await findCoverageGaps(entries, employeeMap, leaves, rules, holidays))
  );

  return conflicts;
};

const idOf = (ref) => String(ref?._id || ref || "");

// Most specific rule wins: brand + process, brand, process, global
function findRule(rules, brand, process) {
  const score = (r) => (r.brand ? 2 : 0) + (r.process ? 1 : 0);

  return rules
    .filter(
      (r) =>
        (!r.brand || idOf(r.brand) === brand) &&
        (!r.process || idOf(r.process) === process)
    )
    .sort((a, b) => score(b) - score(a) ||
      new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0))[0];
}

function isClosed(rule, day, holidays) {
  return (
    !rule.workingDays.includes(new Date(day).getUTCDay()) ||
    (rule.operatesOnHolidays === false && holidays.has(day))
  );
}

// Brand/process names for readable messages
const loadNames = async (modelName) => {
  const docs = (await mongoose.models[modelName]?.find().lean()) ?? [];
  return new Map(docs.map((doc) => [String(doc._id), doc.name]));
};

// Every brand + process must have enough people on each operating day
async function findCoverageGaps(entries, employeeMap, leaves, rules, holidays) {
  const assignments = await Assignment.find({ active: true }).lean();
  const brandNames = await loadNames("Brand");
  const processNames = await loadNames("Process");

  const isActiveOn = (a, day) =>
    (!a.effectiveFrom || dateKey(a.effectiveFrom) <= day) &&
    (!a.effectiveTo || dateKey(a.effectiveTo) >= day);

  const units = new Map();
  for (const item of [...assignments, ...rules]) {
    const brand = idOf(item.brand);
    const process = idOf(item.process);
    if (brand && process) units.set(`${brand}|${process}`, { brand, process });
  }

  const days = new Map();
  for (const entry of entries) {
    const day = dateKey(entry.date);
    if (!days.has(day)) days.set(day, []);
    days.get(day).push(entry);
  }

  const gaps = [];

  for (const { brand, process } of units.values()) {
    const rule = findRule(rules, brand, process);

    const label = `${brandNames.get(brand) ?? brand} / ${processNames.get(process) ?? process}`;

    for (const [day, dayEntries] of [...days].sort()) {
      const weekday = new Date(day).getUTCDay();
      if (rule && isClosed(rule, day, holidays)) continue;

      const need = rule
        ? rule.minimumStaffByDay?.[weekday] ?? rule.minimumStaff
        : 1;
      const covering = new Set();

      for (const entry of dayEntries) {
        const id = idOf(entry.employee);

        if (!employeeMap.has(id) || entry.shift === "OFF") continue;
        if (rule?.allowedShifts?.length && !rule.allowedShifts.includes(entry.shift)) continue;

        const onLeave = leaves.some(
          (l) =>
            idOf(l.employee) === id &&
            dateKey(l.startDate) <= day &&
            dateKey(l.endDate) >= day
        );
        if (onLeave) continue;

        const assigned = assignments.some(
          (a) =>
            idOf(a.employee) === id &&
            idOf(a.brand) === brand &&
            idOf(a.process) === process &&
            isActiveOn(a, day)
        );

        if (assigned || (idOf(entry.brand) === brand && idOf(entry.process) === process)) {
          covering.add(id);
        }
      }

      if (covering.size < need) {
        gaps.push({
          code: "COVERAGE_GAP",
          severity: "critical",
          message: `${label}: ${covering.size} of ${need} staff on ${day}`,
          date: new Date(day),
          brand,
          process,
        });
      }
    }
  }

  return gaps;
}