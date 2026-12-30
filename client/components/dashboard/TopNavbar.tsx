"use client";
import useSidebar from "@/contexts/useSidebar";
import { Menu } from "lucide-react";
import { usePathname } from "next/navigation";
import UserNav from "../auth/UserNav";
import MaxWidthContainer from "../layouts/MaxWidthContainer";
import { Button } from "../ui/button";
import { deleteCookie } from "cookies-next";

type Props = {};

function getPageTitle(pathname: string): string {
  if (pathname === "/dashboard") return "Operations Dashboard";
  if (pathname.startsWith("/dashboard/map")) return "Live Response Map";
  if (pathname.startsWith("/dashboard/all-datas")) return "All Accidents";
  if (pathname.startsWith("/dashboard/upload")) return "Upload & Analyze Video";
  if (pathname.startsWith("/dashboard/accident/")) return "Incident Details";
  if (pathname.startsWith("/dashboard/cameras")) return "Cameras & GPS";
  if (pathname.startsWith("/dashboard/facilities")) return "Emergency Facilities";
  if (pathname.startsWith("/dashboard/dispatches")) return "Dispatch Logs";
  return "SafeRoute AI";
}

export default function TopNavbar({}: Props) {
  const { setShowSidebar } = useSidebar();
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur py-3.5 border-b border-slate-200">
      <MaxWidthContainer className="max-w-none px-4 md:px-6">
        <nav className="flex flex-row items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-md p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
              onClick={() => setShowSidebar(true)}
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <p className="text-base font-bold text-slate-900 leading-tight">
                {getPageTitle(pathname)}
              </p>
              <p className="text-xs text-slate-500 hidden sm:block">
                SafeRoute AI • Davangere Emergency Response Grid
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                deleteCookie("token");
                window.location.pathname = "/auth/login";
              }}
            >
              Logout
            </Button>
            <UserNav />
          </div>
        </nav>
      </MaxWidthContainer>
    </header>
  );
}
