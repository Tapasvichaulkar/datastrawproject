import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { Conflict } from "@/types";

type Issue = Conflict & {
  suggestions?: { _id: string; name: string; note: string }[];
};

interface ConflictPanelProps {
  conflicts?: Issue[];
  title?: string;
}

export default function ConflictPanel({
  conflicts = [],
  title = "Roster validation",
}: ConflictPanelProps) {
  // Critical issues first
  const sorted = [...conflicts].sort(
    (a, b) => Number(b.severity === "critical") - Number(a.severity === "critical")
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="font-semibold text-slate-900">{title}</h2>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">
            {conflicts.length} issues
          </span>
        </div>
      </div>

      {conflicts.length === 0 ? (
        <div className="flex items-center gap-3 rounded-xl bg-green-50 p-4 text-green-700">
          <CheckCircle2 size={21} />
          <p className="text-sm font-medium">No conflicts reported.</p>
        </div>
      ) : (
        <div className="max-h-[60vh] space-y-3 overflow-auto">
          {sorted.map((conflict, index) => {
            const critical = conflict.severity === "critical";
            const Icon = critical ? AlertTriangle : Info;

            return (
              <div
                key={`${conflict.message}-${index}`}
                className={`flex gap-3 rounded-xl p-4 ${
                  critical ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"
                }`}
              >
                <Icon size={20} className="mt-0.5 shrink-0" />

                <div>
                  <p className="text-sm font-medium">{conflict.message}</p>

                  {conflict.date && (
                    <p className="mt-1 text-xs opacity-75">
                      {String(conflict.date).slice(0, 10)}
                    </p>
                  )}

                  {conflict.suggestions && (
                    <p className="mt-2 text-xs text-slate-700">
                      <b>Available: </b>
                      {conflict.suggestions.length
                        ? conflict.suggestions.map((s) => `${s.name} (${s.note})`).join(" · ")
                        : "Nobody is available on this day"}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}