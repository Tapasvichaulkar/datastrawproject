import express from "express";
import Holiday from "../models/Holiday.js";
import Leave from "../models/Leave.js";
import Roster from "../models/Roster.js";
import Employee from "../models/Employee.js";

const router = express.Router();

const FEED =
  "https://calendar.google.com/calendar/ical/en.indian%23holiday%40group.v.calendar.google.com/public/basic.ics";

const DAY = 86400000;
const key = (date) => new Date(date).toISOString().slice(0, 10);

// Fetch Indian public holidays and save the missing ones
const syncIndianHolidays = async () => {
  const res = await fetch(FEED, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`Holiday feed failed: ${res.status}`);

  const text = (await res.text()).replace(/\r?\n[ \t]/g, "");
  const thisYear = new Date().getUTCFullYear();
  const years = [thisYear, thisYear + 1];
  const byDate = new Map();

  for (const block of text.split("BEGIN:VEVENT").slice(1)) {
    const d = block.match(/DTSTART[^:]*:(\d{4})(\d{2})(\d{2})/);
    const name = block.match(/^SUMMARY:(.*)$/m)?.[1].replace(/\\(.)/g, "$1").trim();
    // Skip observances like Christmas Eve, keep only public holidays
    const isPublic = /^DESCRIPTION:Public holiday/m.test(block);

    if (!d || !name || !isPublic || !years.includes(Number(d[1]))) continue;

    const date = `${d[1]}-${d[2]}-${d[3]}`;
    byDate.set(date, byDate.has(date) ? `${byDate.get(date)} / ${name}` : name);
  }

  if (!byDate.size) throw new Error("No holidays found in feed");

  // Only adds missing dates, never overwrites your edits
  await Holiday.bulkWrite(
    [...byDate].map(([date, name]) => ({
      updateOne: {
        filter: { date: new Date(date) },
        update: { $setOnInsert: { name, date: new Date(date) } },
        upsert: true,
      },
    }))
  );

  return byDate.size;
};

let lastSync = 0;

// GET all holidays (auto syncs at most once a day)
router.get("/", async (req, res, next) => {
  try {
    if (Date.now() - lastSync > DAY) {
      lastSync = Date.now();
      // If Google is unreachable, still return the saved holidays
      await syncIndianHolidays().catch((e) =>
        console.error("Holiday sync:", e.message)
      );
    }

    const holidays = await Holiday.find().sort({ date: 1 });
    res.json({ success: true, count: holidays.length, data: holidays });
  } catch (error) {
    next(error);
  }
});

// SYNC holidays by hand
router.post("/sync", async (req, res, next) => {
  try {
    const synced = await syncIndianHolidays();
    const data = await Holiday.find().sort({ date: 1 });
    res.json({ success: true, synced, count: data.length, data });
  } catch (error) {
    next(error);
  }
});

// Comp-off balance = holidays worked - comp-off days taken
router.get("/comp-offs", async (req, res, next) => {
  try {
    const holidays = new Set((await Holiday.find().lean()).map((h) => key(h.date)));
    const rosters = await Roster.find().sort({ updatedAt: 1 }).lean();
    const leaves = await Leave.find({ status: "Approved", type: /^comp-?off$/i }).lean();
    const weeklyOffs = new Map(
      (await Employee.find().lean()).map((e) => [String(e._id), e.weeklyOffs ?? []])
    );

    // Comp-off days already taken (week offs and holidays are not deducted)
    const taken = new Set();
    for (const leave of leaves) {
      const id = String(leave.employee);
      const end = new Date(key(leave.endDate)).getTime();

      for (let t = new Date(key(leave.startDate)).getTime(); t <= end; t += DAY) {
        const date = key(t);
        const isOff = weeklyOffs.get(id)?.includes(new Date(t).getUTCDay());
        if (!isOff && !holidays.has(date)) taken.add(`${id}|${date}`);
      }
    }

    // Latest roster wins, so one day is counted only once
    const shifts = new Map();
    for (const roster of rosters) {
      for (const entry of roster.entries) {
        shifts.set(`${entry.employee}|${key(entry.date)}`, entry.shift);
      }
    }

    const balances = {};
    const of = (id) => (balances[id] ??= { earned: 0, used: 0, balance: 0 });

    for (const [id, shift] of shifts) {
      const [employee, date] = id.split("|");
      if (shift !== "OFF" && holidays.has(date)) of(employee).earned++;
    }

    for (const id of taken) {
      of(id.split("|")[0]).used++;
    }

    for (const item of Object.values(balances)) {
      item.balance = item.earned - item.used;
    }

    res.json({ success: true, data: balances });
  } catch (error) {
    next(error);
  }
});

// CREATE holiday
router.post("/", async (req, res, next) => {
  try {
    const holiday = await Holiday.create(req.body);
    res.status(201).json({ success: true, data: holiday });
  } catch (error) {
    next(error);
  }
});

// UPDATE holiday
router.put("/:id", async (req, res, next) => {
  try {
    const holiday = await Holiday.findByIdAndUpdate(req.params.id, req.body, {
      returnDocument: "after",
      runValidators: true,
    });

    if (!holiday) {
      return res.status(404).json({ success: false, message: "Holiday not found" });
    }

    res.json({ success: true, data: holiday });
  } catch (error) {
    next(error);
  }
});

// DELETE holiday
router.delete("/:id", async (req, res, next) => {
  try {
    const holiday = await Holiday.findByIdAndDelete(req.params.id);

    if (!holiday) {
      return res.status(404).json({ success: false, message: "Holiday not found" });
    }

    res.json({ success: true, message: "Holiday deleted" });
  } catch (error) {
    next(error);
  }
});

export default router;