import React from "react";
import MaxWidthContainer from "./MaxWidthContainer";

type Props = {};

export default function Footer({}: Props) {
  return (
    <footer className="bg-slate-950 p-6 text-slate-100 border-t border-slate-800">
      <MaxWidthContainer>
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-sm text-slate-400">
          <p className="font-medium text-slate-300">
            SafeRoute <span className="text-red-500">AI</span> — Intelligent
            Accident Detection &amp; Emergency Dispatch
          </p>
          <p>© {new Date().getFullYear()} SafeRoute AI. All rights reserved.</p>
        </div>
      </MaxWidthContainer>
    </footer>
  );
}
