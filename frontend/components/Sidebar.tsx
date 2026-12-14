"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Building2,
  Workflow,
  Layers,
  ClipboardList,
  CalendarDays,
  CalendarCheck,
  AlertTriangle,
  Settings,
  X,
  CalendarRange,
  type LucideIcon,
} from "lucide-react";

type NavItem = { name: string; href: string; icon: LucideIcon };
type NavGroup = { label?: string; items: NavItem[] };

// Grouped by how the app is used: set up people and teams, then schedule them.
const navigation: NavGroup[] = [
  {
    items: [{ name: "Dashboard", href: "/dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Setup",
    items: [
      { name: "Employees", href: "/employees", icon: Users },
      { name: "Brands", href: "/brands", icon: Building2 },
      { name: "Processes", href: "/processes", icon: Workflow },
      { name: "Pods", href: "/pods", icon: Layers },
    ],
  },
  {
    label: "Scheduling",
    items: [
      { name: "Assignments", href: "/assignments", icon: ClipboardList },
      { name: "Working Rules", href: "/working-rules", icon: CalendarDays },
      { name: "Leaves", href: "/leaves", icon: CalendarCheck },
      { name: "Roster", href: "/roster", icon: CalendarRange },
      { name: "Conflicts", href: "/conflicts", icon: AlertTriangle },
    ],
  },
];

const settingsItem: NavItem = {
  name: "Settings",
  href: "/settings",
  icon: Settings,
};

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export default function Sidebar({ open, onClose }: SidebarProps) {
  const pathname = usePathname() ?? "";

  // Close the mobile drawer with Escape
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const renderLink = (item: NavItem) => {
    const Icon = item.icon;
    const active = isActive(item.href);

    return (
      <li key={item.href}>
        <Link
          href={item.href}
          onClick={onClose}
          aria-current={active ? "page" : undefined}
          className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/70 ${
            active
              ? "bg-white/10 text-white"
              : "text-blue-100/80 hover:bg-white/5 hover:text-white"
          }`}
        >
          {active && (
            <span
              className="absolute inset-y-2 -left-3 w-1 rounded-r-full bg-indigo-400"
              aria-hidden="true"
            />
          )}
          <Icon
            size={19}
            className={
              active
                ? "text-indigo-300"
                : "text-blue-300/70 group-hover:text-blue-200"
            }
          />
          {item.name}
        </Link>
      </li>
    );
  };

  return (
    <>
      {/* Mobile overlay */}
      <div
        onClick={onClose}
        aria-hidden="true"
        className={`fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-[2px] transition-opacity duration-300 lg:hidden ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      <aside
        aria-label="Main navigation"
        className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-[#172554] text-white shadow-2xl transition-transform duration-300 ease-out lg:w-64 lg:max-w-none lg:translate-x-0 lg:shadow-none ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand */}
        <div className="flex h-20 shrink-0 items-center justify-between border-b border-white/10 px-5">
          <Link
            href="/dashboard"
            onClick={onClose}
            className="flex items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500 shadow-lg shadow-indigo-950/40">
              <CalendarRange size={22} />
            </div>
            <div className="leading-tight">
              <p className="text-lg font-bold">DataStraw</p>
              <p className="text-xs text-blue-200">Smart Roster</p>
            </div>
          </Link>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-blue-200 outline-none transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/70 lg:hidden"
          >
            <X size={22} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-5">
          <div className="space-y-6">
            {navigation.map((group, index) => (
              <div key={group.label ?? `group-${index}`}>
                {group.label && (
                  <p className="mb-2 px-3 text-xs font-medium text-blue-300/80">
                    {group.label}
                  </p>
                )}
                <ul className="space-y-0.5">{group.items.map(renderLink)}</ul>
              </div>
            ))}
          </div>
        </nav>

        {/* Footer: settings + workspace */}
        <div className="shrink-0 border-t border-white/10 p-3">
          <ul>{renderLink(settingsItem)}</ul>

          <div className="mt-3 flex items-center gap-3 rounded-xl bg-white/5 px-3 py-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-sm font-semibold">
              D
            </div>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-medium">DataStraw Tech</p>
              <p className="truncate text-xs text-blue-200">
                Smart Workforce Management
              </p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}