"use client";

import React from "react";
import { DeliveryState, FacilityType } from "@/types/saferoute";
import {
  Building2,
  CheckCircle2,
  Clock,
  Shield,
  Siren,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/clsxTwMerge";

export function SeverityBadge({ severity }: { severity: string }) {
  const s = (severity || "").toLowerCase();
  const styles =
    s === "critical" || s === "extreme"
      ? "bg-red-100 text-red-800 border-red-200"
      : s === "high"
      ? "bg-orange-100 text-orange-800 border-orange-200"
      : s === "moderate" || s === "mid" || s === "medium"
      ? "bg-amber-100 text-amber-800 border-amber-200"
      : "bg-emerald-100 text-emerald-800 border-emerald-200";

  const label = s ? s.charAt(0).toUpperCase() + s.slice(1) : "Unknown";
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        styles
      )}
    >
      {label}
    </span>
  );
}

export function DeliveryBadge({ status }: { status: DeliveryState | string }) {
  const s = (status || "").toLowerCase();
  const isOk = s === "delivered" || s === "answered" || s === "resolved";
  const isActive = s === "ringing" || s === "sent" || s === "dispatched" || s === "acknowledged";
  const isFail = s === "failed";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold",
        isOk && "bg-emerald-50 text-emerald-700 border-emerald-200",
        isActive && "bg-blue-50 text-blue-700 border-blue-200",
        isFail && "bg-red-50 text-red-700 border-red-200",
        !isOk && !isActive && !isFail && "bg-slate-100 text-slate-600 border-slate-200"
      )}
    >
      {isOk ? (
        <CheckCircle2 className="h-3 w-3" />
      ) : isFail ? (
        <XCircle className="h-3 w-3" />
      ) : (
        <Clock className="h-3 w-3" />
      )}
      {status}
    </span>
  );
}

export function CameraStatusBadge({
  status,
}: {
  status: "Online" | "Degraded" | "Offline";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        status === "Online" &&
          "bg-emerald-50 text-emerald-700 border-emerald-200",
        status === "Degraded" &&
          "bg-amber-50 text-amber-700 border-amber-200",
        status === "Offline" && "bg-red-50 text-red-700 border-red-200"
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          status === "Online" && "bg-emerald-500",
          status === "Degraded" && "bg-amber-500",
          status === "Offline" && "bg-red-500"
        )}
      />
      {status}
    </span>
  );
}

export function AgencyPill({
  agency,
  status,
}: {
  agency: FacilityType;
  status: string;
}) {
  const Icon =
    agency === "ambulance"
      ? Siren
      : agency === "hospital"
      ? Building2
      : Shield;
  const label =
    agency === "ambulance"
      ? "AMB"
      : agency === "hospital"
      ? "HSP"
      : "POL";
  const ok = ["delivered", "answered", "dispatched"].includes(
    status.toLowerCase()
  );
  return (
    <span
      title={`${agency}: ${status}`}
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold tracking-wide",
        ok
          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
          : "bg-amber-50 text-amber-700 border-amber-200"
      )}
    >
      <Icon className="h-3 w-3" />
      {label}
    </span>
  );
}

export function DataSourceBadge({ isFallback }: { isFallback: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
        isFallback
          ? "bg-amber-50 text-amber-800 border-amber-200"
          : "bg-emerald-50 text-emerald-800 border-emerald-200"
      )}
    >
      <span
        className={cn(
          "h-2 w-2 rounded-full",
          isFallback ? "bg-amber-500" : "bg-emerald-500"
        )}
      />
      {isFallback ? "Demo Fallback Data (Davangere)" : "Live Backend Data"}
    </span>
  );
}
