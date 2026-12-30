"use client";
import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Building2,
  Cctv,
  LayoutDashboard,
  Map,
  Radio,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { cn } from "@/lib/clsxTwMerge";
import { usePathname } from "next/navigation";
import useSidebar from "@/contexts/useSidebar";

type Props = {};

const navItems = [
  {
    label: "Dashboard",
    icon: LayoutDashboard,
    href: "/dashboard",
  },
  {
    label: "Live Map",
    icon: Map,
    href: "/dashboard/map",
  },
  {
    label: "All Accidents",
    icon: AlertTriangle,
    href: "/dashboard/all-datas",
  },
  {
    label: "Upload Video",
    icon: Upload,
    href: "/dashboard/upload",
  },
  {
    label: "Cameras & GPS",
    icon: Cctv,
    href: "/dashboard/cameras",
  },
  {
    label: "Emergency Facilities",
    icon: Building2,
    href: "/dashboard/facilities",
  },
  {
    label: "Dispatch Logs",
    icon: Radio,
    href: "/dashboard/dispatches",
  },
];

export default function MobileSidebar({}: Props) {
  const { showSidebar, setShowSidebar } = useSidebar();
  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard";
    if (href === "/dashboard/all-datas") {
      return (
        pathname === href || pathname.startsWith("/dashboard/accident/")
      );
    }
    return pathname.startsWith(href);
  };

  return (
    <>
      {showSidebar && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setShowSidebar(false)}
          aria-hidden="true"
        />
      )}
      <aside
        className={cn(
          "fixed top-0 left-0 bottom-0 z-50 w-[280px] bg-slate-950 text-slate-100 border-r border-slate-800 overflow-y-auto px-5 py-6 transition-transform duration-200 lg:translate-x-0",
          showSidebar ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex items-center justify-between pb-8 border-b border-slate-800/80 mb-6">
          <Link
            href="/"
            className="flex items-center space-x-2.5"
            onClick={() => setShowSidebar(false)}
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-600 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div className="leading-tight">
              <h2 className="text-lg font-black tracking-tight text-white">
                SafeRoute <span className="text-red-500">AI</span>
              </h2>
              <p className="text-[11px] text-slate-400">
                Emergency Command Center
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setShowSidebar(false)}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Operations
        </p>
        <ul className="space-y-1.5">
          {navItems.map((link) => {
            const active = isActive(link.href);
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  onClick={() => setShowSidebar(false)}
                  className={cn(
                    "group flex w-full items-center rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-red-600/15 text-red-400 border border-red-500/30"
                      : "text-slate-300 hover:bg-slate-900 hover:text-white border border-transparent"
                  )}
                >
                  <link.icon
                    className={cn(
                      "mr-3 h-4 w-4 shrink-0",
                      active
                        ? "text-red-400"
                        : "text-slate-400 group-hover:text-white"
                    )}
                  />
                  <span>{link.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </aside>
    </>
  );
}
