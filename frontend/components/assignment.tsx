"use client";

import { useEffect, useState } from "react";
import { Plus, Search, Trash2, X } from "lucide-react";
import MainLayout from "@/components/MainLayout";
import WeeklyOffPicker from "@/components/WeeklyOffPicker";
import { employeeAPI, resourceAPI } from "@/lib/api";
import { getErrorMessage } from "@/lib/utils";
import { Employee, Brand, Process, Pod, Assignment } from "@/types";

const emptyForm = {
  employee: "",
  brand: "",
  process: "",
  pod: "",
  shift: "General",
  effectiveFrom: "",
  effectiveTo: "",
};

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none transition focus:border-teal-600 focus:ring-4 focus:ring-teal-600/15 sm:text-sm";

const getName = (value?: string | Employee | Brand | Process | Pod | null) =>
  (value && typeof value === "object" ? value.name : value) || "Not set";

const formatDate = (value?: string | Date | null) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "";

const period = (row: Assignment) =>
  `${formatDate(row.effectiveFrom) || "Not set"} to ${formatDate(row.effectiveTo) || "ongoing"}`;

const toList = <T,>(response: { data: any }): T[] => {
  const result = response.data?.data ?? response.data;
  return Array.isArray(result) ? result : [];
};

function ShiftBadge({ shift }: { shift?: string }) {
  const tones: Record<string, string> = {
    Morning: "bg-amber-50 text-amber-800",
    Afternoon: "bg-orange-50 text-orange-800",
    Night: "bg-indigo-50 text-indigo-800",
  };
  return (
    <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${tones[shift ?? ""] ?? "bg-teal-50 text-teal-800"}`}>
      {shift || "General"}
    </span>
  );
}

export default function Assignments() {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [processes, setProcesses] = useState<Process[]>([]);
  const [pods, setPods] = useState<Pod[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");
      const [a, e, b, pr, po] = await Promise.all([
        resourceAPI.getAll("assignments"),
        employeeAPI.getAll(),
        resourceAPI.getAll("brands"),
        resourceAPI.getAll("processes"),
        resourceAPI.getAll("pods"),
      ]);
      setAssignments(toList<Assignment>(a));
      setEmployees(toList<Employee>(e));
      setBrands(toList<Brand>(b));
      setProcesses(toList<Process>(pr));
      setPods(toList<Pod>(po));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const saveAssignment = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      setSaving(true);
      setError("");
      await resourceAPI.create("assignments", {
        ...form,
        effectiveTo: form.effectiveTo || undefined,
      });
      setForm(emptyForm);
      setShowForm(false);
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const deleteAssignment = async (id: string) => {
    if (!window.confirm("Delete this assignment?")) return;
    try {
      setError("");
      await resourceAPI.delete("assignments", id);
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const search = query.trim().toLowerCase();
  const visible = assignments.filter((row) =>
    [getName(row.employee), getName(row.brand), getName(row.process), getName(row.pod), row.shift]
      .some((v) => String(v ?? "").toLowerCase().includes(search))
  );

  const selects = [
    { name: "employee", label: "Employee", options: employees },
    { name: "brand", label: "Brand", options: brands },
    { name: "process", label: "Process", options: processes },
    { name: "pod", label: "Pod", options: pods },
  ] as const;

  const update = (name: keyof typeof emptyForm, value: string) =>
    setForm((previous) => ({ ...previous, [name]: value }));

  const deleteButton = (row: Assignment) => (
    <button
      onClick={() => deleteAssignment(row._id)}
      aria-label={`Delete assignment for ${getName(row.employee)}`}
      className="shrink-0 rounded-lg p-2.5 text-slate-500 hover:bg-red-50 hover:text-red-600 focus-visible:ring-2 focus-visible:ring-red-500"
    >
      <Trash2 size={17} />
    </button>
  );

  const errorBox = error && (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      {error}
    </div>
  );

  return (
    <MainLayout title="Assignments">
      <div className="space-y-5">
        <header className="flex flex-col gap-5 rounded-2xl bg-teal-900 p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-7">
          <div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Assignments</h2>
            <p className="mt-1.5 text-sm text-teal-100">
              {loading ? "Loading…" : `${assignments.length} in total`}
            </p>
          </div>
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center justify-center gap-2 rounded-lg bg-amber-300 px-5 py-3 text-sm font-semibold text-teal-950 hover:bg-amber-200 focus-visible:ring-4 focus-visible:ring-white/50"
          >
            <Plus size={18} /> Add assignment
          </button>
        </header>

        {!showForm && errorBox}

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 p-4">
            <label className="relative block md:max-w-sm">
              <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search employee, brand, process or pod"
                aria-label="Search assignments"
                className={`${inputClass} pl-10`}
              />
            </label>
          </div>

          {loading ? (
            <div className="space-y-3 p-4" aria-label="Loading">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 animate-pulse rounded-lg bg-slate-100" />
              ))}
            </div>
          ) : visible.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="font-semibold text-slate-800">
                {assignments.length ? "No matches found" : "No assignments yet"}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {assignments.length ? "Try a different search." : "Use “Add assignment” to create the first one."}
              </p>
            </div>
          ) : (
            <>
              {/* Mobile and tablet */}
              <ul className="divide-y divide-slate-100 lg:hidden">
                {visible.map((row) => (
                  <li key={row._id} className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="min-w-0 flex-1 truncate font-semibold text-slate-900">
                        {getName(row.employee)}
                      </p>
                      <ShiftBadge shift={row.shift} />
                      {deleteButton(row)}
                    </div>
                    <p className="mt-1 break-words text-sm text-slate-700">
                      {getName(row.brand)} / {getName(row.process)} / {getName(row.pod)}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">{period(row)}</p>
                  </li>
                ))}
              </ul>

              {/* Desktop */}
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      {["Employee", "Brand", "Process", "Pod", "Shift", "Period"].map((h) => (
                        <th key={h} className="px-4 py-3 font-medium">{h}</th>
                      ))}
                      <th className="px-4 py-3 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visible.map((row) => (
                      <tr key={row._id} className="text-slate-600 hover:bg-teal-50/40">
                        <td className="px-4 py-3 font-semibold text-slate-900">{getName(row.employee)}</td>
                        <td className="px-4 py-3">{getName(row.brand)}</td>
                        <td className="px-4 py-3">{getName(row.process)}</td>
                        <td className="px-4 py-3">{getName(row.pod)}</td>
                        <td className="px-4 py-3"><ShiftBadge shift={row.shift} /></td>
                        <td className="px-4 py-3">{period(row)}</td>
                        <td className="px-4 py-3 text-right">{deleteButton(row)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>

      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-slate-900/50 sm:items-stretch sm:justify-end"
          onKeyDown={(e) => e.key === "Escape" && !saving && setShowForm(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="form-title"
            className="flex max-h-[90vh] w-full flex-col rounded-t-2xl bg-white sm:max-h-full sm:max-w-lg sm:rounded-none"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 id="form-title" className="text-lg font-bold text-slate-900">New assignment</h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                disabled={saving}
                aria-label="Close"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {errorBox}
              <form id="assignment-form" onSubmit={saveAssignment} className="grid gap-4 sm:grid-cols-2">
                {selects.map(({ name, label, options }) => (
                  <label key={name} className="block space-y-1.5">
                    <span className="text-sm font-medium text-slate-700">{label}</span>
                    <select
                      required
                      value={form[name]}
                      onChange={(e) => update(name, e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Select {label.toLowerCase()}</option>
                      {options.map((item) => (
                        <option key={item._id} value={item._id}>{item.name}</option>
                      ))}
                    </select>
                  </label>
                ))}
                <label className="block space-y-1.5 sm:col-span-2">
                  <span className="text-sm font-medium text-slate-700">Shift</span>
                  <select value={form.shift} onChange={(e) => update("shift", e.target.value)} className={inputClass}>
                    <option>General</option>
                    <option>Morning</option>
                    <option>Afternoon</option>
                    <option>Night</option>
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-sm font-medium text-slate-700">Effective from</span>
                  <input
                    type="date"
                    required
                    value={form.effectiveFrom}
                    onChange={(e) => update("effectiveFrom", e.target.value)}
                    className={inputClass}
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-sm font-medium text-slate-700">Effective to (optional)</span>
                  <input
                    type="date"
                    min={form.effectiveFrom || undefined}
                    value={form.effectiveTo}
                    onChange={(e) => update("effectiveTo", e.target.value)}
                    className={inputClass}
                  />
                </label>
              </form>

              {/* Outside the form so its buttons can't submit the assignment */}
              <WeeklyOffPicker employeeId={form.employee} />
            </div>

            <div className="flex gap-3 border-t border-slate-200 p-5">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                disabled={saving}
                className="flex-1 rounded-lg border border-slate-300 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="assignment-form"
                disabled={saving}
                className="flex-1 rounded-lg bg-teal-700 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save assignment"}
              </button>
            </div>
          </div>
        </div>
      )}
    </MainLayout>
  );
}