
export const coverageByDay = (entries) => {
  const coverage = {};

  for (const entry of entries) {
    if (entry.shift === "OFF") continue;

    const date = new Date(entry.date)
      .toISOString()
      .slice(0, 10);

    const brand =
      entry.brand?._id?.toString() ||
      entry.brand?.toString() ||
      "all";

    const process =
      entry.process?._id?.toString() ||
      entry.process?.toString() ||
      "all";

    const key = [
      date,
      brand,
      process,
      entry.shift,
    ].join("|");

    coverage[key] = (coverage[key] || 0) + 1;
  }

  return Object.entries(coverage).map(([key, count]) => {
    const [date, brand, process, shift] = key.split("|");

    return {
      date,
      brand,
      process,
      shift,
      assignedCount: count,
    };
  });
};
