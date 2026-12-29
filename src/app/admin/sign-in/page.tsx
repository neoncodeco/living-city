import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getStaff } from "@/auth/server";
import { SignInForm } from "@/features/admin/sign-in-form";

export const metadata: Metadata = { title: "Staff sign in" };
export default async function Page() {
  if (await getStaff()) redirect("/admin");
  return <main className="on-ink grid min-h-svh place-items-center bg-ink p-5"><SignInForm /></main>;
}
