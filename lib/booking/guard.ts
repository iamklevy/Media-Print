export function validName(name: string) {
  if (name.length > 100 || !/\p{L}/u.test(name) || /[\r\n@/:]/.test(name)) return false;
  // Recent bot names were long Latin tokens with repeated internal capitals.
  return !(name.match(/[a-zA-Z]{14,}/g) ?? []).some(
    word => (word.match(/[a-z][A-Z]/g) ?? []).length >= 3
  );
}

export function phoneDigits(phone: string) {
  if (phone.length > 32 || !/^\+?[0-9٠-٩۰-۹ ().-]+$/.test(phone)) return "";
  const digits = phone.replace(/[٠-٩۰-۹]/g, d => String(d.charCodeAt(0) & 15))
    .replace(/\D/g, "").replace(/^00/, "");
  return /^\d{7,15}$/.test(digits) && !/^(\d)\1+$/.test(digits) ? digits : "";
}

// Best effort per warm server instance. Keep both storage and history bounded.
const recent = new Map<string, number[]>();
export function allowBooking(email: string, phone: string, ip: string | null, now = Date.now()) {
  const keys: [string, number][] = [[`email:${email.toLowerCase()}`, 3], [`phone:${phone}`, 3]];
  if (ip) keys.push([`ip:${ip}`, 10]);
  const cutoff = now - 60 * 60 * 1000;
  for (const [key, times] of recent) {
    if (times[times.length - 1] <= cutoff) recent.delete(key);
    else break; // ordered by last accepted request
  }
  if (keys.some(([key, limit]) =>
    (recent.get(key) ?? []).filter(t => t > cutoff).length >= limit
  )) return false;
  for (const [key] of keys) {
    const times = recent.get(key) ?? [];
    recent.delete(key);
    recent.set(key, [...times.filter(t => t > cutoff), now]);
    if (recent.size > 5000) recent.delete(recent.keys().next().value!);
  }
  return true;
}
