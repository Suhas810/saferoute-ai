import { ReactQueryProvider } from "@/components/global/ReactQueryProvider";
import { DM_Sans } from "next/font/google";
import { Toaster } from "react-hot-toast";
import "./globals.css";

export const metadata = {
  title: "SafeRoute AI — Accident Detection & Emergency Dispatch",
  description:
    "AI-powered accident detection, PostGIS geospatial tracking, OSRM routing, and parallel n8n emergency dispatch.",
};

const font = DM_Sans({ subsets: ["latin"] });
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${font.className}`}>
        <ReactQueryProvider>
          <Toaster />

          {children}
          {/* <main className="flex min-h-screen w-full flex-col justify-between">
              <div className="w-full grow">{children}</div>
              <Footer />
            </main> */}
        </ReactQueryProvider>
      </body>
    </html>
  );
}
