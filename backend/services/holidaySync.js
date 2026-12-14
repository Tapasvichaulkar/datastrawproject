import Holiday from "../models/Holiday.js";

const FEED =
  "https://calendar.google.com/calendar/ical/en.indian%23holiday%40group.v.calendar.google.com/public/basic.ics";

export const syncIndianHolidays = async () => {
  const res = await fetch(FEED);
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