import Navbar from "@/components/common/Navbar";
import Footer from "@/components/layouts/Footer";
import dynamic from "next/dynamic";
// const Navbar = dynamic(() => import("@/components/common/Navbar"), {
//   ssr: false,
// });

export const metadata = {
  title: "SafeRoute AI — Accident Detection & Emergency Dispatch",
  description:
    "Monitor CCTV feeds, locate accidents with PostGIS, and trigger instant parallel emergency alerts.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <main className="flex min-h-screen w-full flex-col justify-between">
        <Navbar />
        <div className="w-full grow">{children}</div>
        <Footer />
      </main>
    </>
  );
}
