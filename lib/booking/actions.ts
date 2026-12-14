"use server";

import { notifyBookingRequest } from "@/lib/email/notify";
import { isBookable } from "@/lib/booking/slots";
import { headers } from "next/headers";
import { verifyTurnstile } from "@/lib/turnstile";
import { allowBooking, phoneDigits, validName } from "./guard";

const MODE_LABEL: Record<string, string> = {
  online: "Online meeting (video / WhatsApp call)",
  yours: "At the customer's office — our rep visits",
  ours: "At our office — 323 Sudan St, Mohandessin, Giza",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function submitBookingRequest(
  formData: FormData,
  locale: string
): Promise<{ ok: boolean; error?: string }> {
  if (!(formData instanceof FormData) || formData.get("website") !== "") return { ok: false };
  const get = (k: string) => {
    const value = formData.get(k);
    return typeof value === "string" ? value.trim() : "";
  };

  const name = get("name");
  const phone = get("phone");
  const email = get("email");
  const date = get("date");
  const time = get("time");
  if (!name || !phone || !email || !date || !time) return { ok: false, error: "Missing required fields." };
  const digits = phoneDigits(phone);
  if (!digits || !validName(name) || email.length > 254 || !EMAIL_RE.test(email) || /[,;<>]/.test(email)) {
    return { ok: false, error: "contact" };
  }
  // only the days/times the form offers: Sat–Thu, 10:00–17:30, from tomorrow
  if (!isBookable(date, time)) return { ok: false, error: "That day or time isn't available." };

  const mode = get("mode");
  if (!Object.hasOwn(MODE_LABEL, mode) || get("company").length > 150 ||
      get("topic").length > 100 || get("notes").length > 2000) return { ok: false };

  if (!(await verifyTurnstile(formData.get("turnstile"), "booking"))) return { ok: false };
  const ip = (await headers()).get("x-vercel-forwarded-for")?.split(",")[0].trim() || null;
  if (!allowBooking(email, digits, ip)) return { ok: false, error: "limit" };

  await notifyBookingRequest(
    {
      where: MODE_LABEL[mode],
      name,
      company: get("company") || null,
      phone,
      email,
      date,
      time,
      topic: get("topic") || null,
      notes: get("notes") || null,
    },
    { mode, locale: locale === "en" ? "en" : "ar" }
  );

  return { ok: true };
}
