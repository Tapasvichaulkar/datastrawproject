import Roster from "../models/Roster.js";
import Employee from "../models/Employee.js";
import Leave from "../models/Leave.js";
import Assignment from "../models/Assignment.js";
import Notification from "../models/Notification.js";

import { generateRoster as generateRosterService } from "../services/rosterGenerator.js";
import { validateEntries } from "../services/rosterValidator.js";
import { coverageByDay } from "../services/coverageService.js";

// Save a notification for every shift that changed in a published roster
const notifyChanges = async (month, before, after) => {
  try {
    const key = (e) => `${e.employee}|${new Date(e.date).toISOString().slice(0, 10)}`;
    const old = new Map(before.map((e) => [key(e), e.shift]));
    const changed = after.filter((e) => (old.get(key(e)) ?? "OFF") !== e.shift);

    if (!changed.length) return;

    const employees = await Employee.find().lean();
    const names = new Map(employees.map((e) => [String(e._id), e.name]));

    await Notification.insertMany(
      changed.map((e) => ({
        month,
        employee: e.employee,
        date: e.date,
        message: `${names.get(String(e.employee)) ?? "Employee"}: shift on ${new Date(e.date)
          .toISOString()
          .slice(0, 10)} changed from ${old.get(key(e)) ?? "OFF"} to ${e.shift}`,
      }))
    );
  } catch (error) {
    // A failed notification must not undo a saved roster
    console.error("Notification:", error.message);
  }
};

// GET all rosters
export const getRosters = async (req, res, next) => {
  try {
    const filter = {};

    if (req.query.month) {
      filter.month = req.query.month;
    }

    const rosters = await Roster.find(filter)
      .populate("entries.employee entries.brand entries.process entries.pod")
      .sort({ month: -1 });

    // Replace old saved conflicts with a live check + suggestions
    const employees = await Employee.find({ status: "Active" }).lean();

    const data = await Promise.all(
      rosters.map(async (roster) => {
        const raw = await Roster.findById(roster._id).lean();
        const conflicts = await validateEntries(raw.entries, employees);

        // Save the fresh list, so resolved conflicts leave the database
        await Roster.updateOne({ _id: roster._id }, { conflicts }, { timestamps: false });

        return {
          ...roster.toObject(),
          conflicts: await addSuggestions(conflicts, raw.entries, employees),
        };
      })
    );

    res.json({
      success: true,
      count: data.length,
      data,
    });
  } catch (error) {
    next(error);
  }
};

// GET single roster
export const getRoster = async (req, res, next) => {
  try {
    const roster = await Roster.findById(req.params.id)
      .populate("entries.employee entries.brand entries.process entries.pod");

    if (!roster) {
      return res.status(404).json({
        success: false,
        message: "Roster not found",
      });
    }

    res.json({
      success: true,
      data: roster,
    });
  } catch (error) {
    next(error);
  }
};

// GENERATE roster
export const generateRoster = async (req, res, next) => {
  try {
    const { month } = req.body;

    if (!month) {
      return res.status(400).json({
        success: false,
        message: "Month is required in YYYY-MM format",
      });
    }

    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      return res.status(400).json({
        success: false,
        message: "Invalid month format. Use YYYY-MM",
      });
    }

    const generated = await generateRosterService(month);

    // Keep manual changes made in the calendar
    const previous = await Roster.findOne({ month }).sort({ updatedAt: -1 }).lean();
    const entryKey = (e) => `${e.employee}|${dateKey(e.date)}`;

    const manual = new Map(
      (previous?.entries ?? [])
        .filter((e) => e.source === "Manual")
        .map((e) => [entryKey(e), e])
    );

    if (manual.size) {
      generated.entries = generated.entries.map(
        (e) => manual.get(entryKey(e)) ?? e
      );

      const employees = await Employee.find({ status: "Active" }).lean();
      generated.conflicts = await validateEntries(generated.entries, employees);
      generated.status = generated.conflicts.some((x) => x.severity === "critical")
        ? "Draft"
        : "Validated";
    }

    const published = previous?.status === "Published";
    if (published) generated.status = "Published";

    const savedRoster = await Roster.findOneAndUpdate(
      { month },
      generated,
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    );

    if (published) {
      await notifyChanges(month, previous.entries, savedRoster.toObject().entries);
    }

    res.status(201).json({
      success: true,
      data: savedRoster,
    });
  } catch (error) {
    next(error);
  }
};

// UPDATE or ADD roster entry
export const updateRosterEntry = async (req, res, next) => {
  try {
    const roster = await Roster.findById(req.params.id);

    if (!roster) {
      return res.status(404).json({
        success: false,
        message: "Roster not found",
      });
    }

    const {
      employee,
      date,
      shift,
      brand,
      process,
      pod,
    } = req.body;

    if (!employee || !date || !shift) {
      return res.status(400).json({
        success: false,
        message: "Employee, date and shift are required",
      });
    }

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid date",
      });
    }

    const dateString = parsedDate.toISOString().slice(0, 10);

    const index = roster.entries.findIndex((entry) => {
      return (
        String(entry.employee?._id || entry.employee) === String(employee) &&
        new Date(entry.date).toISOString().slice(0, 10) === dateString
      );
    });

    const updatedEntry = {
      employee,
      date: parsedDate,
      shift,
      brand,
      process,
      pod,
      source: "Manual",
    };

    const published = roster.status === "Published";
    const oldShift = index >= 0 ? roster.entries[index].shift : "OFF";

    if (index >= 0) {
      roster.entries[index] = updatedEntry;
    } else {
      roster.entries.push(updatedEntry);
    }

    const employees = await Employee.find({
      status: "Active",
    }).lean();

    roster.conflicts = await validateEntries(
      roster.entries,
      employees
    );

    // A published roster stays published after a change
    if (!published) {
      roster.status = roster.conflicts.some(
        (conflict) => conflict.severity === "critical"
      )
        ? "Draft"
        : "Validated";
    }

    await roster.save();

    if (published) {
      await notifyChanges(
        roster.month,
        [{ employee, date: parsedDate, shift: oldShift }],
        [{ employee, date: parsedDate, shift }]
      );
    }

    res.json({
      success: true,
      data: roster,
    });
  } catch (error) {
    next(error);
  }
};

// VALIDATE roster
export const validateRoster = async (req, res, next) => {
  try {
    const roster = await Roster.findById(req.params.id);

    if (!roster) {
      return res.status(404).json({
        success: false,
        message: "Roster not found",
      });
    }

    const employees = await Employee.find({
      status: "Active",
    }).lean();

    roster.conflicts = await validateEntries(
      roster.entries,
      employees
    );

    if (roster.status !== "Published") {
      roster.status = roster.conflicts.some(
        (conflict) => conflict.severity === "critical"
      )
        ? "Draft"
        : "Validated";
    }

    await roster.save();

    res.json({
      success: true,
      conflicts: roster.conflicts,
      status: roster.status,
    });
  } catch (error) {
    next(error);
  }
};

// GET coverage
export const getCoverage = async (req, res, next) => {
  try {
    const roster = await Roster.findById(req.params.id);

    if (!roster) {
      return res.status(404).json({
        success: false,
        message: "Roster not found",
      });
    }

    res.json({
      success: true,
      data: coverageByDay(roster.entries),
    });
  } catch (error) {
    next(error);
  }
};

// PUBLISH roster
export const publishRoster = async (req, res, next) => {
  try {
    const roster = await Roster.findById(req.params.id);

    if (!roster) {
      return res.status(404).json({
        success: false,
        message: "Roster not found",
      });
    }

    const employees = await Employee.find({
      status: "Active",
    }).lean();

    roster.conflicts = await validateEntries(
      roster.entries,
      employees
    );

    if (
      roster.conflicts.some(
        (conflict) => conflict.severity === "critical"
      )
    ) {
      return res.status(409).json({
        success: false,
        message: "Resolve critical conflicts before publishing",
        conflicts: roster.conflicts,
      });
    }

    roster.status = "Published";

    await roster.save();

    res.json({
      success: true,
      data: roster,
    });
  } catch (error) {
    next(error);
  }
};

const DAY = 86400000;
const dateKey = (date) => new Date(date).toISOString().slice(0, 10);

// Who can cover each critical conflict on that date
const addSuggestions = async (conflicts, entries, employees) => {
  const leaves = await Leave.find({ status: "Approved" }).lean();
  const assignments = await Assignment.find({ active: true }).lean();

  const working = new Set(
    entries
      .filter((e) => e.shift !== "OFF")
      .map((e) => `${e.employee}|${dateKey(e.date)}`)
  );

  return conflicts.map((conflict) => {
    if (!["COVERAGE_GAP", "LEAVE_CONFLICT"].includes(conflict.code)) return conflict;

    const day = dateKey(conflict.date);
    const time = new Date(day).getTime();

    const suggestions = employees
      .filter((emp) => {
        const id = String(emp._id);
        const onLeave = leaves.some(
          (l) =>
            String(l.employee) === id &&
            dateKey(l.startDate) <= day &&
            dateKey(l.endDate) >= day
        );
        return !onLeave && !working.has(`${id}|${day}`);
      })
      .map((emp) => {
        const id = String(emp._id);
        const worksOn = (offset) => working.has(`${id}|${dateKey(time + offset * DAY)}`);

        // Working days in a row if this person takes the shift
        let streak = 1;
        for (let i = -1; worksOn(i); i--) streak++;
        for (let i = 1; worksOn(i); i++) streak++;

        const sameProcess = assignments.some(
          (a) =>
            String(a.employee) === id &&
            String(a.brand) === conflict.brand &&
            String(a.process) === conflict.process &&
            (!a.effectiveFrom || dateKey(a.effectiveFrom) <= day) &&
            (!a.effectiveTo || dateKey(a.effectiveTo) >= day)
        );
        const weekOff = !!emp.weeklyOffs?.includes(new Date(day).getUTCDay());
        const tooLong = streak > emp.maxConsecutiveWorkDays;

        const note = [
          sameProcess && "same process",
          weekOff ? "on week off" : "free",
          tooLong && "exceeds workday limit",
        ].filter(Boolean).join(", ");

        const rank = (weekOff ? 4 : 0) + (tooLong ? 2 : 0) + (sameProcess ? 0 : 1);

        return { _id: id, name: emp.name, note, rank };
      })
      .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name))
      .slice(0, 3);

    return { ...conflict, suggestions };
  });
};

// GET live conflicts of a month, with suggestions
export const getLiveConflicts = async (req, res, next) => {
  try {
    const roster = await Roster.findOne({ month: req.query.month })
      .sort({ updatedAt: -1 })
      .lean();

    if (!roster) return res.json({ success: true, data: [] });

    const employees = await Employee.find({ status: "Active" }).lean();
    const conflicts = await validateEntries(roster.entries, employees);
    const data = await addSuggestions(conflicts, roster.entries, employees);

    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};