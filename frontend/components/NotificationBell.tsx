"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import api, { rosterAPI } from "@/lib/api";
import { getCurrentMonth } from "@/lib/utils";

type Item = { _id: string; message: string; createdAt: string; read: boolean };
type Issue = { message: string; severity: string };
type RosterSummary = { month: string; conflicts?: Issue[] };

export default function NotificationBell() {
  const [items, setItems] = useState<Item[]>([]);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);

  // Each request is separate, so one failing does not hide the other
  const load = useCallback(async () => {
    const [changes, rosters] = await Promise.allSettled([
      api.get("/notifications"),
      rosterAPI.getAll(),
    ]);

    if (changes.status === "fulfilled") {
      setItems(changes.value.data?.data ?? []);
      setUnread(changes.value.data?.unread ?? 0);
    }

    if (rosters.status === "fulfilled") {
      const list: RosterSummary[] = rosters.value.data?.data ?? [];
      const current = list.find((r) => r.month === getCurrentMonth());
      setIssues(current?.conflicts ?? []);
    }
  }, []);

  // Check every 60 seconds
  useEffect(() => {
    load();
    const timer = setInterval(load, 60000);
    return () => clearInterval(timer);
  }, [load]);

  const toggle = async () => {
    setOpen(!open);
    if (open) return;

    await load();
    await api.patch("/notifications/read").catch(() => {});
    setUnread(0);
  };

  const count = issues.length + unread;

  return (
    <div className="relative">
      <button onClick={toggle} aria-label="Notifications" className="relative p-2 text-slate-600">
        <Bell size={22} />
        {count > 0 && (
          <span className="absolute -right-1 -top-1 rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 max-h-96 w-80 overflow-auto rounded-xl border border-slate-200 bg-white shadow-lg">
          <p className="bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700">
            Roster conflicts this month ({issues.length})
          </p>
          {issues.length === 0 && <p className="p-3 text-sm text-slate-500">No conflicts.</p>}
          {issues.slice(0, 10).map((issue, i) => (
            <p
              key={`${issue.message}-${i}`}
              className={`border-b border-slate-100 p-3 text-sm ${
                issue.severity === "critical" ? "text-red-700" : "text-amber-700"
              }`}
            >
              {issue.message}
            </p>
          ))}
          {issues.length > 10 && (
            <Link href="/conflicts" className="block p-3 text-sm font-semibold text-blue-700">
              View all {issues.length} conflicts
            </Link>
          )}

          <p className="bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700">Published roster changes</p>
          {items.length === 0 && <p className="p-3 text-sm text-slate-500">No changes.</p>}
          {items.map((item) => (
            <div key={item._id} className={`border-b border-slate-100 p-3 ${item.read ? "" : "bg-blue-50"}`}>
              <p className="text-sm text-slate-800">{item.message}</p>
              <p className="mt-1 text-xs text-slate-400">{new Date(item.createdAt).toLocaleString()}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}