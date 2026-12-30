"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import React, { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  Building2,
  Camera,
  CheckCircle2,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
  Shield,
  ShieldCheck,
  Siren,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { sendQuickMail } from "@/actions/quick-mail";
import { rescueTeamLists } from "@/datas/rescueTeams";
import {
  fetchFacilitiesWithFallback,
  fetchOsrmRoute,
  fetchSingleAccidentWithFallback,
  findNearestFacilities,
  formatShortDate,
  reverseGeocodeNominatim,
} from "@/lib/geo";
import { RouteResult } from "@/types/saferoute";
import {
  DataSourceBadge,
  DeliveryBadge,
  SeverityBadge,
} from "@/components/saferoute/StatusBadges";

const SafeRouteMap = dynamic(
  () => import("@/components/saferoute/SafeRouteMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[380px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-500">
        Loading Leaflet + OSRM routing map...
      </div>
    ),
  }
);

export default function SingleAccidentPage({
  params,
}: {
  params: { accidentId: string };
}) {
  const [checkedItems, setCheckedItems] = useState(
    rescueTeamLists.map((item) => ({ ...item }))
  );
  const [nominatimAddress, setNominatimAddress] = useState<string>("");
  const [routes, setRoutes] = useState<RouteResult[]>([]);
  const [routingLoading, setRoutingLoading] = useState(false);

  const { handleSubmit } = useForm();

  const accidentQuery = useQuery({
    queryKey: ["accident", params.accidentId],
    queryFn: () => fetchSingleAccidentWithFallback(params.accidentId),
  });

  const facilitiesQuery = useQuery({
    queryKey: ["facilities"],
    queryFn: fetchFacilitiesWithFallback,
  });

  const accident = accidentQuery.data?.item || null;
  const facilities = facilitiesQuery.data?.items || [];

  const nearest = useMemo(() => {
    if (!accident || facilities.length === 0) return null;
    return findNearestFacilities(
      accident.latitude,
      accident.longitude,
      facilities
    );
  }, [accident, facilities]);

  const highlightedFacilityIds = useMemo(() => {
    if (!nearest) return [];
    return [
      nearest.ambulance?.id,
      nearest.hospital?.id,
      nearest.police?.id,
    ].filter(Boolean) as string[];
  }, [nearest]);

  useEffect(() => {
    if (!accident) return;
    let active = true;
    setNominatimAddress("");
    reverseGeocodeNominatim(accident.latitude, accident.longitude).then(
      (addr) => {
        if (active) setNominatimAddress(addr);
      }
    );
    return () => {
      active = false;
    };
  }, [accident]);

  useEffect(() => {
    if (!accident || !nearest) return;
    const targets = [
      nearest.ambulance,
      nearest.hospital,
      nearest.police,
    ].filter(Boolean);
    if (targets.length === 0) return;

    let active = true;
    setRoutingLoading(true);
    Promise.all(
      targets.map((fac) =>
        fetchOsrmRoute(accident.latitude, accident.longitude, fac!)
      )
    )
      .then((results) => {
        if (active) setRoutes(results);
      })
      .finally(() => {
        if (active) setRoutingLoading(false);
      });

    return () => {
      active = false;
    };
  }, [accident, nearest]);

  const allChecked = checkedItems.every((item) => item.isChecked);

  const handleCheckAll = () => {
    const next = !allChecked;
    setCheckedItems((prev) => prev.map((item) => ({ ...item, isChecked: next })));
  };

  const handleCheckboxChange = (id: string) => {
    setCheckedItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, isChecked: !item.isChecked } : item
      )
    );
  };

  const onQuickMailSubmit = async () => {
    if (!accident) return;
    const ok = await sendQuickMail({
      checkedItems,
      latitude: String(accident.latitude),
      longitude: String(accident.longitude),
      address: nominatimAddress || accident.address,
    });
    if (ok) {
      toast.success("Manual rescue email sent successfully.");
    } else {
      toast.error("Failed to send manual email (check client/.env EMAIL_PASS).");
    }
  };

  if (accidentQuery.isLoading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Loading incident details...
      </div>
    );
  }

  if (!accident) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Incident not found.{" "}
        <Link href="/dashboard/all-datas" className="text-red-600 underline">
          Return to All Accidents
        </Link>
      </div>
    );
  }

  const agencyCards = [
    {
      key: "ambulance" as const,
      title: "Ambulance (108)",
      icon: Siren,
      color: "text-orange-600 bg-orange-50 border-orange-200",
      data: accident.dispatchStatus.ambulance,
      route: routes.find((r) => r.facility.type === "ambulance"),
    },
    {
      key: "hospital" as const,
      title: "Nearest Hospital",
      icon: Building2,
      color: "text-emerald-600 bg-emerald-50 border-emerald-200",
      data: accident.dispatchStatus.hospital,
      route: routes.find((r) => r.facility.type === "hospital"),
    },
    {
      key: "police" as const,
      title: "Police Control (112)",
      icon: Shield,
      color: "text-indigo-600 bg-indigo-50 border-indigo-200",
      data: accident.dispatchStatus.police,
      route: routes.find((r) => r.facility.type === "police"),
    },
  ];

  const validationItems = [
    accident.validation.thresholdCheck,
    accident.validation.duplicateCheck,
    accident.validation.temporalVerification,
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/dashboard/all-datas"
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to All Accidents
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-black tracking-tight text-slate-900">
              Incident {accident.id.slice(0, 12)}
            </h1>
            <SeverityBadge severity={accident.severity} />
            <DeliveryBadge status={accident.dispatchStatus.overall} />
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Detected by{" "}
            <span className="font-mono font-semibold text-slate-700">
              {accident.cameraId}
            </span>{" "}
            • {formatShortDate(accident.date)}
          </p>
        </div>
        <DataSourceBadge isFallback={Boolean(accidentQuery.data?.isFallback)} />
      </div>

      {/* Parallel Emergency Dispatch (n8n) Status Tracker */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Parallel Emergency Dispatch (n8n)
            </h2>
            <p className="text-xs text-slate-500">
              Simultaneous SMS &amp; automated voice call dispatch triggered via
              backend n8n webhook.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Webhook Orchestrated
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {agencyCards.map((card) => (
            <div
              key={card.key}
              className="rounded-xl border border-slate-200 p-4 space-y-3 bg-slate-50/50"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-lg border ${card.color}`}
                  >
                    <card.icon className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {card.title}
                    </p>
                    <p className="text-sm font-bold text-slate-900 leading-tight">
                      {card.route?.facility.name || card.data.facilityName}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg bg-white border border-slate-200 px-3 py-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                  <MessageSquare className="h-3.5 w-3.5 text-slate-400" />
                  SMS Alert
                </span>
                <DeliveryBadge status={card.data.sms} />
              </div>

              <div className="flex items-center justify-between rounded-lg bg-white border border-slate-200 px-3 py-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  Automated Call
                </span>
                <DeliveryBadge status={card.data.call} />
              </div>

              {card.route && (
                <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                  <span className="inline-flex items-center gap-1 font-medium">
                    <Navigation className="h-3.5 w-3.5 text-slate-400" />
                    {card.route.distanceKm} km
                    {card.route.isEstimated ? " (est.)" : ""}
                  </span>
                  <span className="font-bold text-slate-900">
                    ETA ~{card.route.durationMin} min
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Main Grid: Snapshot + Validation & Location Details */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Snapshot / Video */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <h2 className="text-lg font-bold text-slate-900 inline-flex items-center gap-2">
            <Camera className="h-5 w-5 text-red-600" />
            Captured Snapshot / Evidence
          </h2>
          {accident.video_url ? (
            <video
              src={accident.video_url}
              controls
              className="w-full rounded-lg border border-slate-200 bg-black max-h-[380px]"
            />
          ) : accident.image_url ? (
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-950">
              <Image
                src={accident.image_url}
                width={960}
                height={540}
                alt={`Accident snapshot for ${accident.id}`}
                className="h-auto max-h-[380px] w-full object-contain"
              />
            </div>
          ) : (
            <div className="flex h-[280px] flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-200 bg-slate-50 text-center px-6">
              <Camera className="h-10 w-10 text-slate-300 mb-2" />
              <p className="text-sm font-semibold text-slate-700">
                No Snapshot Uploaded Yet (Demo Record)
              </p>
              <p className="mt-1 text-xs text-slate-500 max-w-md">
                Live detections posted to{" "}
                <code className="rounded bg-slate-200/70 px-1">
                  /api/v1/accident/create
                </code>{" "}
                save snapshots locally under{" "}
                <code className="rounded bg-slate-200/70 px-1">
                  server/static/uploads/
                </code>
                .
              </p>
            </div>
          )}
        </section>

        {/* Validation + GPS / Nominatim Card */}
        <div className="lg:col-span-5 space-y-6">
          {/* Incident Validation Card */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <h2 className="text-lg font-bold text-slate-900 inline-flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
              Incident Validation
            </h2>
            <div className="space-y-2.5">
              {validationItems.map((check) => (
                <div
                  key={check.label}
                  className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3"
                >
                  {check.passed ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  )}
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      {check.label}
                    </p>
                    <p className="text-xs text-slate-600">{check.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* GPS & Nominatim Address */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <h2 className="text-lg font-bold text-slate-900 inline-flex items-center gap-2">
              <MapPin className="h-5 w-5 text-red-600" />
              Location &amp; Coordinates
            </h2>
            <div className="space-y-2 text-xs">
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                <p className="font-semibold text-slate-500 uppercase tracking-wide text-[10px]">
                  Nominatim Reverse-Geocoded Address
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {nominatimAddress || accident.address}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                  <p className="text-[10px] font-semibold uppercase text-slate-500">
                    Latitude
                  </p>
                  <p className="font-mono text-sm font-bold text-slate-900">
                    {accident.latitude.toFixed(6)}
                  </p>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                  <p className="text-[10px] font-semibold uppercase text-slate-500">
                    Longitude
                  </p>
                  <p className="font-mono text-sm font-bold text-slate-900">
                    {accident.longitude.toFixed(6)}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                  <p className="text-[10px] font-semibold uppercase text-slate-500">
                    Confidence
                  </p>
                  <p className="text-sm font-bold text-slate-900">
                    {accident.confidence.toFixed(1)}%
                  </p>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                  <p className="text-[10px] font-semibold uppercase text-slate-500">
                    OpenStreetMap
                  </p>
                  <a
                    href={`https://www.openstreetmap.org/?mlat=${accident.latitude}&mlon=${accident.longitude}#map=17/${accident.latitude}/${accident.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm font-semibold text-red-600 hover:underline"
                  >
                    Open Pin ↗
                  </a>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Embedded Leaflet + OSRM Routing Map */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              OSRM Emergency Routing Map
            </h2>
            <p className="text-xs text-slate-500">
              Driving routes to nearest Ambulance, Hospital, and Police station
              via OSRM.
            </p>
          </div>
          {routingLoading && (
            <span className="text-xs font-medium text-blue-600">
              Calculating OSRM routes...
            </span>
          )}
        </div>
        <SafeRouteMap
          accidents={[accident]}
          facilities={facilities}
          selectedAccidentId={accident.id}
          highlightedFacilityIds={highlightedFacilityIds}
          routes={routes}
          showCameras={false}
          heightClassName="h-[390px]"
        />
      </section>

      {/* Manual Rescue Team Override (preserved existing Quick Mail form) */}
      <fieldset className="rounded-xl border border-dashed border-slate-300 bg-white p-5">
        <legend className="px-2 text-sm font-bold text-slate-700">
          Manual Rescue Team Escalation (Optional Email)
        </legend>
        <form
          onSubmit={handleSubmit(onQuickMailSubmit)}
          className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex flex-wrap gap-4 text-sm text-slate-700">
            <label className="inline-flex items-center gap-2 font-medium">
              <input
                className="h-4 w-4 accent-red-600"
                type="checkbox"
                checked={allChecked}
                onChange={handleCheckAll}
              />
              <span>All Teams</span>
            </label>
            {checkedItems.map((team) => (
              <label
                key={team.id}
                className="inline-flex items-center gap-2 font-medium"
              >
                <input
                  className="h-4 w-4 accent-red-600"
                  type="checkbox"
                  id={team.id}
                  checked={team.isChecked}
                  onChange={() => handleCheckboxChange(team.id)}
                />
                <span>{team.name}</span>
              </label>
            ))}
          </div>
          <Button type="submit" variant="outline">
            Send Quick Mail
          </Button>
        </form>
      </fieldset>
    </div>
  );
}
