/** Bangladesh is UTC+6 all year, with no daylight saving. */
export function dhakaHour(now = new Date()): number {
  const mins = (now.getUTCHours() * 60 + now.getUTCMinutes() + 360) % 1440;
  return mins / 60;
}

/** YYYY-MM-DD of the current day in Dhaka. */
export function dhakaToday(now = new Date()): string {
  return new Date(now.getTime() + 6 * 3_600_000).toISOString().slice(0, 10);
}

export function formatHour(hour: number, bn = false): string {
  const total = Math.round((((hour % 24) + 24) % 24) * 60) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  const clock = `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")}`;
  if (!bn) return `${clock} ${h < 12 ? "am" : "pm"}`;
  const part = h < 4 ? "রাত" : h < 6 ? "ভোর" : h < 12 ? "সকাল" : h < 15 ? "দুপুর" : h < 18 ? "বিকেল" : h < 20 ? "সন্ধ্যা" : "রাত";
  return `${part} ${clock.replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[+d])}`;
}
