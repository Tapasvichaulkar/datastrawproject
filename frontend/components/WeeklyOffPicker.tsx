"use client";

import { useEffect, useState } from "react";
import { employeeAPI } from "@/lib/api";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function WeeklyOffPicker({ employeeId }: { employeeId: string }) {
  const [days, setDays] = useState<number[]>([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  // Show the selected employee's current days off
  useEffect(() => {
    let cancelled = false;
    setDays([]);
    setStatus("");
    if (!employeeId) return;

    setBusy(true);
    employeeAPI
      .getById(employeeId)
      .then((res) => {
        if (!cancelled) setDays(res.data?.data?.weeklyOffs ?? []);
      })
      .catch(() => {
        if (!cancelled) setStatus("Could not load weekly offs");
      })
      .finally(() => {
        if (!cancelled) setBusy(false);
      });

    return () => {
      cancelled = true;
    };
  }, [employeeId]);

  const toggle = (day: number) => {
    setStatus("");
    setDays((current) =>
      current.includes(day)
        ? current.filter((d) => d !== day)
        : current.length < 2
          ? [...current, day]
          : current
    );
  };

  const save = async () => {
    setBusy(true);
    try {
      await employeeAPI.update(employeeId, { weeklyOffs: days });
      setStatus("Saved. Generate the roster again to apply.");
    } catch {
      setStatus("Could not save weekly offs");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">Weekly off (choose 2 days)</p>

      <div className="flex flex-wrap gap-2">
        {DAYS.map((label, day) => (
          <button
            key={label}
            type="button"
            disabled={!employeeId || busy}
            onClick={() => toggle(day)}
            className={`rounded-lg border px-3 py-2 text-sm disabled:opacity-50 ${
              days.includes(day) ? "bg-slate-900 text-white" : "bg-white"
            }`}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          disabled={!employeeId || busy || days.length !== 2}
          onClick={save}
          className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          Save days off
        </button>
      </div>

      <p className="text-xs text-slate-500">
        {employeeId
          ? status || "This applies to the employee across all their assignments."
          : "Select an employee first."}
      </p>
    </div>
  );
}