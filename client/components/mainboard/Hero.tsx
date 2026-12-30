import React from "react";
import MaxWidthContainer from "../layouts/MaxWidthContainer";
import GridContainer from "../layouts/GridContainer";
import Image from "next/image";
import Tenor from "@/public/assets/images/tenor.gif";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";

type Props = {};

export default function Hero({}: Props) {
  return (
    <section className="bg-slate-950 mb-12 text-white">
      <MaxWidthContainer>
        <GridContainer className="min-h-[70vh] grid-cols-1 items-center justify-between py-12 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-2 gap-10">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-red-500/30 bg-red-500/10 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-red-400">
              <ShieldCheck className="h-4 w-4" />
              SafeRoute AI • Real-Time Response
            </div>
            <h1 className="text-3xl font-black leading-tight md:text-5xl">
              SafeRoute AI: Real-Time Accident Detection &amp; Emergency
              Dispatch
            </h1>
            <p className="font-light sm:text-lg text-slate-300">
              Continuously monitor CCTV feeds with YOLOv8, pinpoint incidents on
              OpenStreetMap via PostGIS, compute fastest OSRM rescue routes, and
              trigger parallel Ambulance, Hospital, and Police alerts through
              n8n.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href={"#model-test"}
                className="inline-block text-base bg-red-600 hover:bg-red-700 transition text-white px-7 py-3 rounded-lg font-bold"
              >
                Test Detection Video
              </Link>
              <Link
                href={"/dashboard"}
                className="inline-block text-base border border-slate-600 hover:border-slate-400 transition text-white px-7 py-3 rounded-lg font-semibold"
              >
                Open Command Dashboard
              </Link>
            </div>
          </div>
          <div>
            <Image
              src={Tenor}
              className="w-full rounded-xl border border-slate-700 shadow-2xl"
              width={500}
              height={500}
              alt="SafeRoute AI live collision detection preview"
            />
          </div>
        </GridContainer>
      </MaxWidthContainer>
    </section>
  );
}
