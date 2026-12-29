"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, NativeSelect, Textarea } from "@/components/ui/field";
import { useApp } from "@/features/layout/app-context";
import { errorText } from "@/i18n/messages";
import { dhakaToday, formatHour } from "@/lib/dhaka-time";
import { bookingSchema, visitSlots, type Booking, type BookingInput } from "@/schemas/booking";

export function BookingForm({ unitCode = "" }: { unitCode?: string }) {
  const { book, t, path, locale } = useApp();
  const [reference, setReference] = useState<string | null>(null);
  const { register, handleSubmit, setError, reset, formState: { errors, isSubmitting } } = useForm<BookingInput, unknown, Booking>({
    resolver: zodResolver(bookingSchema),
    defaultValues: { unitCode, name: "", phone: "", visitDate: "", slot: "10:00", message: "", source: "", website: "" },
  });
  const title = unitCode ? t("bookFor", { code: unitCode }) : t("bookGeneral");

  if (!book) return (
    <div id="book" className="border border-ink p-5"><h2>{title}</h2><p className="mt-2 max-w-prose">{t("previewForm")}</p></div>
  );
  if (reference) return (
    <div id="book" role="status" className="border border-ink p-5">
      <h2>{t("done")}</h2><p className="mt-2">{t("doneText", { ref: reference })}</p>
      <Button variant="outline" className="mt-5" onClick={() => { reset(); setReference(null); }}>{t("another")}</Button>
    </div>
  );

  const submit = handleSubmit(async (values) => {
    const result = await book({ ...values, consent: true, unitCode, source: path }).catch(() => ({ ok: false as const, error: "e_offline", fields: undefined }));
    if (result.ok) return setReference(result.reference);
    for (const [k, message] of Object.entries(result.fields ?? {})) setError(k as keyof BookingInput, { message });
    setError("root", { message: result.error });
  });
  const err = (k: keyof BookingInput) => ({ "aria-invalid": Boolean(errors[k]), "aria-describedby": errors[k] ? `${k}-error` : undefined });

  return (
    <form id="book" onSubmit={submit} noValidate>
      <h2 className="mb-5">{title}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><Label htmlFor="book-name">{t("name")}</Label><Input id="book-name" autoComplete="name" {...register("name")} {...err("name")} /><FieldError id="name-error">{errorText(locale, errors.name?.message)}</FieldError></div>
        <div><Label htmlFor="book-phone">{t("phone")}</Label><Input id="book-phone" type="tel" autoComplete="tel" inputMode="tel" {...register("phone")} {...err("phone")} /><FieldError id="phone-error">{errorText(locale, errors.phone?.message)}</FieldError></div>
        <div><Label htmlFor="book-date">{t("date")}</Label><Input id="book-date" type="date" min={dhakaToday()} suppressHydrationWarning {...register("visitDate")} {...err("visitDate")} /><FieldError id="visitDate-error">{errorText(locale, errors.visitDate?.message)}</FieldError></div>
        <div><Label htmlFor="book-slot">{t("slot")}</Label><NativeSelect id="book-slot" {...register("slot")}>{visitSlots.map((s) => <option key={s} value={s}>{formatHour(Number(s.split(":")[0]), locale === "bn")}</option>)}</NativeSelect></div>
        <div className="sm:col-span-2"><Label htmlFor="book-message">{t("message")}</Label><Textarea id="book-message" {...register("message")} /></div>
      </div>
      <div aria-hidden className="absolute -left-[9999px]"><label>Website<input tabIndex={-1} autoComplete="off" {...register("website")} /></label></div>
      <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" className="size-5 accent-primary" {...register("consent")} {...err("consent")} />{t("consent")}</label>
      <FieldError id="consent-error">{errorText(locale, errors.consent?.message)}</FieldError>
      <FieldError id="form-error">{errorText(locale, errors.root?.message)}</FieldError>
      <Button type="submit" className="mt-4 w-full sm:w-auto" disabled={isSubmitting}>{t(isSubmitting ? "sending" : "send")}</Button>
    </form>
  );
}
