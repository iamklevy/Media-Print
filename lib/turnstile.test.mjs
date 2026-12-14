import test from "node:test";
import assert from "node:assert/strict";
import { verifyTurnstile } from "./turnstile.ts";

test("Turnstile rollout and server verification", async t => {
  const env = { ...process.env };
  delete env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  delete env.TURNSTILE_SECRET_KEY;
  env.TURNSTILE_HOSTNAMES = "example.org";
  const original = process.env;
  process.env = env;
  t.after(() => { process.env = original; });
  const valid = { success: true, action: "quote", hostname: "example.org" };
  const request = t.mock.method(globalThis, "fetch", async () => Response.json(valid));
  assert.equal(await verifyTurnstile(null, "booking"), true);
  env.TURNSTILE_SECRET_KEY = "secret";
  assert.equal(await verifyTurnstile("token", "quote"), false);
  env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "public";
  for (const token of [null, "", "a".repeat(2049)]) {
    assert.equal(await verifyTurnstile(token, "quote"), false);
  }
  assert.equal(request.mock.callCount(), 0);
  assert.equal(await verifyTurnstile("token", "quote"), true);
  assert.equal(await verifyTurnstile("token", "booking"), false);
  assert.equal(await verifyTurnstile("token", "artwork"), false);
  request.mock.mockImplementation(async () => Response.json({ ...valid, hostname: "other.example.org" }));
  assert.equal(await verifyTurnstile("token", "quote"), false);
  request.mock.mockImplementation(async () => Response.json({ success: false, "error-codes": ["timeout-or-duplicate"] }));
  assert.equal(await verifyTurnstile("token", "quote"), false);
  request.mock.mockImplementation(async () => { throw new Error("offline"); });
  assert.equal(await verifyTurnstile("token", "quote"), false);
});
