"use client";

import React from "react";
import SafeRouteMap, { SafeRouteMapProps } from "../saferoute/SafeRouteMap";

export default function CustomMap(props: SafeRouteMapProps) {
  return <SafeRouteMap {...props} heightClassName={props.heightClassName || "h-[360px]"} />;
}
