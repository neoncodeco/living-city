import Link from "next/link";
import { requireStaffPage } from "@/auth/server";
import { Button } from "@/components/ui/button";
import { signOut } from "@/features/admin/actions";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaffPage();
  return (
    <div className="min-h-svh bg-background">
      <header className="on-ink flex min-h-[60px] flex-wrap items-center gap-x-2 bg-ink px-4 text-white sm:px-6">
        <nav aria-label="Admin" className="mr-auto flex font-semibold">
          <Link href="/admin" className="flex h-11 items-center rounded px-3 hover:bg-white/10">Units</Link>
          <Link href="/admin/leads" className="flex h-11 items-center rounded px-3 hover:bg-white/10">Visit requests</Link>
          <Link href="/" className="flex h-11 items-center rounded px-3 hover:bg-white/10">View site</Link>
        </nav>
        <span className="text-[15px]">{staff.name}, {staff.role}</span>
        <form action={signOut}><Button variant="ghost" size="sm">Sign out</Button></form>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
