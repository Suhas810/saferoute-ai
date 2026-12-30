import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import UserNav from "../auth/UserNav";
import MaxWidthContainer from "../layouts/MaxWidthContainer";
import { Button } from "../ui/button";
import { cookies } from "next/headers";

type Props = {};

export default async function Navbar({}: Props) {
  const cookieStore = cookies();
  const token = cookieStore.get("token")?.value;
  return (
    <main className="bg-slate-950 py-4 border-b border-slate-800">
      <MaxWidthContainer>
        <nav className="flex flex-row items-center justify-between">
          <Link href="/" className="flex items-center space-x-2.5 group">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-600 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <span className="text-xl font-black tracking-tight text-white">
              SafeRoute <span className="text-red-500">AI</span>
            </span>
          </Link>

          <div className="flex items-center justify-center space-x-3">
            {!token ? (
              <Button size={"lg"} asChild>
                <Link href={"/auth/login"}>Operator Login</Link>
              </Button>
            ) : (
              <>
                <Button variant="secondary" asChild>
                  <Link href={"/dashboard"}>Open Dashboard</Link>
                </Button>
                <UserNav />
              </>
            )}
          </div>
        </nav>
      </MaxWidthContainer>
    </main>
  );
}
