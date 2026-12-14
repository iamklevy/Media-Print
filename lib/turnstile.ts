export type Challenge = "booking" | "quote" | "artwork";

export async function verifyTurnstile(token: unknown, action: Challenge): Promise<boolean> {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const secret = process.env.TURNSTILE_SECRET_KEY;
  // Allow existing installations to roll out the key pair together.
  if (!siteKey && !secret) return true;
  if (!siteKey || !secret || typeof token !== "string" || !token || token.length > 2048) return false;

  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret, response: token }),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return false;
    const result = await response.json();
    const hosts = (process.env.TURNSTILE_HOSTNAMES || "mediaprint-eg.com,www.mediaprint-eg.com")
      .split(",").map(host => host.trim()).filter(Boolean);
    return result.success === true && result.action === action && hosts.includes(result.hostname);
  } catch {
    return false;
  }
}
