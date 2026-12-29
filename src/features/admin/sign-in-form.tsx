"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createAuthClient } from "better-auth/react";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/field";

const client = createAuthClient();

export function SignInForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    const res = await client.signIn.email({ email: String(form.get("email")), password: String(form.get("password")) });
    setBusy(false);
    if (res.error) return setError(res.error.status === 429 ? "Too many tries. Wait a minute and try again." : "The email or password is not correct.");
    router.replace("/admin");
    router.refresh();
  }
  return (
    <form method="post" onSubmit={submit} className="w-full max-w-sm rounded-[2px] bg-background p-6 text-foreground">
      <h1 className="mb-5 text-2xl">Staff sign in</h1>
      <Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" autoComplete="username" required />
      <Label htmlFor="password" className="mt-4">Password</Label><Input id="password" name="password" type="password" autoComplete="current-password" required />
      <FieldError id="sign-in-error">{error}</FieldError>
      <Button type="submit" className="mt-5 w-full" disabled={busy}>{busy ? "Signing in" : "Sign in"}</Button>
    </form>
  );
}
