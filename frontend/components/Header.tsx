"use client";

import { Menu } from "lucide-react";
import NotificationBell from "@/components/NotificationBell";

interface HeaderProps {
  title: string;
  onMenuClick: () => void;
}

export default function Header({ title, onMenuClick }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/85 px-4 backdrop-blur supports-[backdrop-filter]:bg-white/75 sm:h-20 sm:px-8">
      {/* Left: menu button + page title */}
      <div className="flex min-w-0 items-center gap-2 sm:gap-4">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open menu"
          className="-ml-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-600 outline-none transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-indigo-500 lg:hidden"
        >
          <Menu size={22} />
        </button>

        <div className="min-w-0 leading-tight">
          <h1 className="truncate text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
            {title}
          </h1>
          <p className="mt-0.5 hidden truncate text-sm text-slate-500 sm:block">
            Manage your workforce efficiently
          </p>
        </div>
      </div>

      {/* Right: notifications + profile */}
      <div className="flex shrink-0 items-center gap-2 sm:gap-4">
        <NotificationBell />

        <div
          className="flex items-center gap-3 border-l border-slate-200 pl-2 sm:pl-4"
          aria-label="Signed in as Administrator"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-sm font-semibold text-white ring-2 ring-white shadow-sm">
            AD
          </div>

          <div className="hidden leading-tight md:block">
            <p className="text-sm font-semibold text-slate-900">
              Administrator
            </p>
            <p className="text-xs text-slate-500">Admin</p>
          </div>
        </div>
      </div>
    </header>
  );
}