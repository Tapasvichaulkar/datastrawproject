"use client";

import { useEffect, useState } from "react";
import { Check, RotateCcw, Save } from "lucide-react";
import MainLayout from "@/components/MainLayout";

const STORAGE_KEY = "smartroster_settings";

type SettingsState = {
  companyName: string;
  defaultShift: string;
  workingHours: string;
  weekStartsOn: string;
};

const DEFAULTS: SettingsState = {
  companyName: "DataStraw Tech",
  defaultShift: "General",
  workingHours: "9",
  weekStartsOn: "Monday",
};

const SHIFTS = ["General", "Morning", "Afternoon", "Night"];
const WEEK_STARTS = ["Monday", "Sunday"];

const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100";

/* ---------- small UI pieces ---------- */

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="grid gap-5 px-5 py-6 sm:px-8 sm:py-8 lg:grid-cols-[14rem_1fr] lg:gap-10">
      <div>
        <h3 className="text-base font-semibold text-slate-900">{title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-slate-500">
          {description}
        </p>
      </div>
      <div className="space-y-6">{children}</div>
    </section>
  );
}

function ChoiceGroup({
  name,
  legend,
  options,
  value,
  onChange,
  columns,
}: {
  name: string;
  legend: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
  columns: string;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-slate-900">
        {legend}
      </legend>
      <div className={`grid gap-2.5 ${columns}`}>
        {options.map((option) => (
          <label key={option} className="cursor-pointer">
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className="peer sr-only"
            />
            <span className="flex items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition-colors hover:border-slate-400 peer-checked:border-indigo-600 peer-checked:bg-indigo-50 peer-checked:text-indigo-900 peer-focus-visible:ring-4 peer-focus-visible:ring-indigo-100">
              {option}
              {value === option && (
                <Check size={16} className="shrink-0 text-indigo-600" />
              )}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/* ---------- page ---------- */

export default function Settings() {
  const [settings, setSettings] = useState<SettingsState>(DEFAULTS);
  const [saved, setSaved] = useState<SettingsState>(DEFAULTS);
  const [message, setMessage] = useState("");

  // Load previously saved settings
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const loaded = { ...DEFAULTS, ...JSON.parse(raw) } as SettingsState;
      setSettings(loaded);
      setSaved(loaded);
    } catch {
      // ignore unreadable storage and keep defaults
    }
  }, []);

  // Hide the confirmation after a few seconds
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 4000);
    return () => clearTimeout(timer);
  }, [message]);

  const update = (patch: Partial<SettingsState>) => {
    setMessage("");
    setSettings((current) => ({ ...current, ...patch }));
  };

  const hours = Number(settings.workingHours);
  const hoursValid =
    settings.workingHours !== "" &&
    Number.isFinite(hours) &&
    hours >= 1 &&
    hours <= 24;
  const nameValid = settings.companyName.trim().length > 0;

  const dirty = JSON.stringify(settings) !== JSON.stringify(saved);
  const canSave = dirty && hoursValid && nameValid;

  const saveSettings = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSave) return;

    const next = { ...settings, companyName: settings.companyName.trim() };

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setSettings(next);
      setSaved(next);
      setMessage("Settings saved in this browser.");
    } catch {
      setMessage("Couldn’t save. Check that browser storage is allowed.");
    }
  };

  const discardChanges = () => {
    setSettings(saved);
    setMessage("");
  };

  return (
    <MainLayout title="Settings">
      <div className="mx-auto w-full max-w-4xl space-y-6 sm:space-y-8">
        {/* Header */}
        <header>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Application settings
          </h2>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-slate-500 sm:text-base">
            Set the defaults the roster uses when you create new schedules.
          </p>
        </header>

        <form
          onSubmit={saveSettings}
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
        >
          <div className="divide-y divide-slate-100">
            <Section
              title="Company"
              description="Shown across the app and on exported rosters."
            >
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-slate-900">
                  Company name
                </span>
                <input
                  value={settings.companyName}
                  onChange={(event) =>
                    update({ companyName: event.target.value })
                  }
                  aria-invalid={!nameValid}
                  className={inputClass}
                />
                {!nameValid && (
                  <span className="mt-1.5 block text-sm text-red-600">
                    Enter a company name.
                  </span>
                )}
              </label>
            </Section>

            <Section
              title="Shifts and hours"
              description="Applied to new assignments unless you change them."
            >
              <ChoiceGroup
                name="defaultShift"
                legend="Default shift"
                options={SHIFTS}
                value={settings.defaultShift}
                onChange={(defaultShift) => update({ defaultShift })}
                columns="grid-cols-2 sm:grid-cols-4"
              />

              <label className="block">
                <span className="mb-2 block text-sm font-medium text-slate-900">
                  Working hours per day
                </span>
                <div className="relative max-w-xs">
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={24}
                    value={settings.workingHours}
                    onChange={(event) =>
                      update({ workingHours: event.target.value })
                    }
                    aria-invalid={!hoursValid}
                    className={`${inputClass} pr-16`}
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-slate-400">
                    hours
                  </span>
                </div>
                <span
                  className={`mt-1.5 block text-sm ${
                    hoursValid ? "text-slate-500" : "text-red-600"
                  }`}
                >
                  {hoursValid
                    ? "Enter a number from 1 to 24."
                    : "Hours must be a number from 1 to 24."}
                </span>
              </label>
            </Section>

            <Section
              title="Calendar"
              description="Controls how weeks are laid out in the roster."
            >
              <ChoiceGroup
                name="weekStartsOn"
                legend="Week starts on"
                options={WEEK_STARTS}
                value={settings.weekStartsOn}
                onChange={(weekStartsOn) => update({ weekStartsOn })}
                columns="grid-cols-2 max-w-sm"
              />
            </Section>
          </div>

          {/* Action bar */}
          <div className="flex flex-col gap-4 border-t border-slate-200 bg-slate-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <div className="min-h-[1.25rem] text-sm" role="status">
              {message ? (
                <span className="inline-flex items-center gap-2 font-medium text-emerald-700">
                  <Check size={16} />
                  {message}
                </span>
              ) : dirty ? (
                <span className="text-slate-600">You have unsaved changes.</span>
              ) : (
                <span className="text-slate-500">
                  Stored in this browser, not in the database.
                </span>
              )}
            </div>

            <div className="flex flex-col-reverse gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={discardChanges}
                disabled={!dirty}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-white"
              >
                <RotateCcw size={16} />
                Discard changes
              </button>

              <button
                type="submit"
                disabled={!canSave}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
              >
                <Save size={17} />
                Save settings
              </button>
            </div>
          </div>
        </form>
      </div>
    </MainLayout>
  );
}