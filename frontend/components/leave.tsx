"use client";

import { useEffect, useState } from "react";
import { Check, Plus, Search, Trash2, X } from "lucide-react";
import MainLayout from "@/components/MainLayout";
import { employeeAPI, leaveAPI } from "@/lib/api";
import { formatDate, getErrorMessage } from "@/lib/utils";
import { Employee, Leave } from "@/types";

const emptyForm = {
  employee: "",
  startDate: "",
  endDate: "",
  type: "Planned",
  reason: "",
  status: "Pending",
};

const filters = ["All", "Pending", "Approved", "Rejected"] as const;

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none transition focus:border-teal-600 focus:ring-4 focus:ring-teal-600/15 sm:text-sm";

function StatusBadge({ status }: { status?: string }) {
  const tone =
    status === "Approved"
      ? "bg-emerald-50 text-emerald-700"
      : status === "Rejected"
        ? "bg-red-50 text-red-700"
        : "bg-amber-50 text-amber-800";
  return (
    <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>
      {status}
    </span>
  );
}

export default function Leaves() {
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");
  const [query, setQuery] = useState("");

  // showLoader is false after actions so the list doesn't flash
  const loadData = async (showLoader = true) => {
    try {
      if (showLoader) setLoading(true);
      const [leaveResponse, employeeResponse] = await Promise.all([
        leaveAPI.getAll(),
        employeeAPI.getAll(),
      ]);
      const leaveData = leaveResponse.data?.data ?? leaveResponse.data;
      const employeeData = employeeResponse.data?.data ?? employeeResponse.data;
      setLeaves(Array.isArray(leaveData) ? leaveData : []);
      setEmployees(Array.isArray(employeeData) ? employeeData : []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const saveLeave = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      setSaving(true);
      setError("");
      await leaveAPI.create(form);
      setShowForm(false);
      setForm(emptyForm);
      await loadData(false);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const runAction = async (id: string, action: () => Promise<unknown>) => {
    try {
      setBusyId(id);
      setError("");
      await action();
      await loadData(false);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const updateStatus = (leave: Leave, status: Leave["status"]) =>
    runAction(leave._id, () => leaveAPI.update(leave._id, { status }));

  const deleteLeave = (id: string) => {
    if (!window.confirm("Delete this leave request?")) return;
    runAction(id, () => leaveAPI.delete(id));
  };

  const getEmployeeName = (value: Leave["employee"]) => {
    if (typeof value === "object" && value !== null) return value.name;
    return employees.find((employee) => employee._id === value)?.name ?? "Unknown employee";
  };

  const count = (f: (typeof filters)[number]) =>
    f === "All" ? leaves.length : leaves.filter((l) => l.status === f).length;

  const search = query.trim().toLowerCase();
  const visible = leaves.filter(
    (l) =>
      (filter === "All" || l.status === filter) &&
      `${getEmployeeName(l.employee)} ${l.type}`.toLowerCase().includes(search)
  );

  const actions = (leave: Leave) => (
    <div className="flex items-center gap-2">
      {leave.status === "Pending" && (
        <>
          <button
            onClick={() => updateStatus(leave, "Approved")}
            disabled={busyId === leave._id}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <Check size={15} /> Approve
          </button>
          <button
            onClick={() => updateStatus(leave, "Rejected")}
            disabled={busyId === leave._id}
            className="flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
          >
            <X size={15} /> Reject
          </button>
        </>
      )}
      <button
        onClick={() => deleteLeave(leave._id)}
        disabled={busyId === leave._id}
        aria-label={`Delete leave for ${getEmployeeName(leave.employee)}`}
        className="ml-auto rounded-lg p-2.5 text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
      >
        <Trash2 size={17} />
      </button>
    </div>
  );

  const errorBox = error && (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      {error}
    </div>
  );

  return (
    <MainLayout title="Leaves">
      <div className="space-y-5">
        <header className="flex flex-col gap-5 rounded-2xl bg-teal-900 p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-7">
          <div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Leave requests</h2>
            <p className="mt-1.5 text-sm text-teal-100">
              {loading ? "Loading…" : `${count("Pending")} waiting for review`}
            </p>
          </div>
          <button
            onClick={() => {
              setError("");
              setShowForm(true);
            }}
            className="flex items-center justify-center gap-2 rounded-lg bg-amber-300 px-5 py-3 text-sm font-semibold text-teal-950 hover:bg-amber-200 focus-visible:ring-4 focus-visible:ring-white/50"
          >
            <Plus size={18} /> Add leave
          </button>
        </header>

        {!showForm && errorBox}

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4 md:flex-row md:items-center md:justify-between">
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 sm:flex">
              {filters.map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  aria-pressed={filter === f}
                  className={`rounded-md px-3.5 py-2 text-sm font-medium ${
                    filter === f ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {f} <span className="text-slate-400">{count(f)}</span>
                </button>
              ))}
            </div>
            <label className="relative md:w-72">
              <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search employee or type"
                aria-label="Search leave requests"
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
                {leaves.length ? "No matching requests" : "No leave requests yet"}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {leaves.length ? "Try a different search or filter." : "Use “Add leave” to create the first one."}
              </p>
            </div>
          ) : (
            <>
              {/* Mobile and tablet */}
              <ul className="divide-y divide-slate-100 lg:hidden">
                {visible.map((leave) => (
                  <li key={leave._id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">{getEmployeeName(leave.employee)}</p>
                        <p className="mt-1 text-sm text-slate-700">{leave.type} leave</p>
                        <p className="text-sm text-slate-500">
                          {formatDate(leave.startDate)} to {formatDate(leave.endDate)}
                        </p>
                      </div>
                      <StatusBadge status={leave.status} />
                    </div>
                    {actions(leave)}
                  </li>
                ))}
              </ul>

              {/* Desktop */}
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      {["Employee", "Start date", "End date", "Type", "Status", "Review"].map((h) => (
                        <th key={h} className="px-4 py-3 font-medium">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visible.map((leave) => (
                      <tr key={leave._id} className="text-slate-600 hover:bg-teal-50/40">
                        <td className="px-4 py-3 font-semibold text-slate-900">{getEmployeeName(leave.employee)}</td>
                        <td className="px-4 py-3">{formatDate(leave.startDate)}</td>
                        <td className="px-4 py-3">{formatDate(leave.endDate)}</td>
                        <td className="px-4 py-3">{leave.type}</td>
                        <td className="px-4 py-3"><StatusBadge status={leave.status} /></td>
                        <td className="px-4 py-3">{actions(leave)}</td>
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
          <form
            onSubmit={saveLeave}
            role="dialog"
            aria-modal="true"
            aria-labelledby="form-title"
            className="flex max-h-[90vh] w-full flex-col rounded-t-2xl bg-white sm:max-h-full sm:max-w-md sm:rounded-none"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 id="form-title" className="text-lg font-bold text-slate-900">New leave request</h3>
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

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {errorBox}
              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-slate-700">Employee</span>
                <select
                  required
                  value={form.employee}
                  onChange={(e) => setForm({ ...form, employee: e.target.value })}
                  className={inputClass}
                >
                  <option value="">Select employee</option>
                  {employees.map((employee) => (
                    <option key={employee._id} value={employee._id}>{employee.name}</option>
                  ))}
                </select>
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-sm font-medium text-slate-700">Start date</span>
                  <input
                    required
                    type="date"
                    value={form.startDate}
                    onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                    className={inputClass}
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-sm font-medium text-slate-700">End date</span>
                  <input
                    required
                    type="date"
                    min={form.startDate || undefined}
                    value={form.endDate}
                    onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                    className={inputClass}
                  />
                </label>
              </div>
              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-slate-700">Leave type</span>
                <select
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                  className={inputClass}
                >
                  <option>Planned</option>
                  <option>Sick</option>
                  <option>Emergency</option>
                  <option>Comp-Off</option>
                </select>
              </label>
              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-slate-700">Reason (optional)</span>
                <textarea
                  rows={3}
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  className={inputClass}
                />
              </label>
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
                disabled={saving}
                className="flex-1 rounded-lg bg-teal-700 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {saving ? "Submitting…" : "Submit leave"}
              </button>
            </div>
          </form>
        </div>
      )}
    </MainLayout>
  );
}