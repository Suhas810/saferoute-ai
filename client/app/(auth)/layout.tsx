import Navbar from "@/components/common/Navbar";
import Footer from "@/components/layouts/Footer";

export const metadata = {
  title: "SafeRoute AI — Operator Sign In",
  description: "Sign in to the SafeRoute AI emergency response dashboard.",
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
