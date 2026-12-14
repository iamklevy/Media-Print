import assert from "node:assert/strict";
import test from "node:test";
import { allowBooking, phoneDigits, validName } from "./guard.ts";

test("filters randomized names while allowing typical customer names", () => {
  for (const name of ["Ahmed El-Sayed", "محمد عبد الله", "O’Connor", "Alexanderthegreat"]) {
    assert.ok(validName(name));
  }
  for (const name of ["aBDkLuTgYqSPmMx", "QwErTyUiOpAsDfGh", "1234", "https://example.org"]) {
    assert.equal(validName(name), false);
  }
});

test("accepts local and international phone formats", () => {
  assert.equal(phoneDigits("٠١٠ ١٢٣٤ ٥٦٧٨"), "01012345678");
  assert.equal(phoneDigits("+20 (10) 1234-5678"), "201012345678");
  assert.equal(phoneDigits("۰۰۲۰۱۰۱۲۳۴۵۶۷۸"), "201012345678");
  for (const value of ["abcdefghi", "1111111111", "123", "1234567890123456"]) {
    assert.equal(phoneDigits(value), "");
  }
});

test("limits email and phone independently and expires old submissions", () => {
  for (let i = 0; i < 3; i++) assert.ok(allowBooking("a@example.org", "12345678", null, i));
  assert.equal(allowBooking("A@example.org", "87654321", null, 3), false);
  assert.equal(allowBooking("b@example.org", "12345678", null, 3), false);
  assert.ok(allowBooking("a@example.org", "12345678", null, 3600000));
});

test("caps shared IP bursts across different contacts", () => {
  for (let i = 0; i <= 10; i++) {
    assert.equal(allowBooking(i + "@example.org", "5550000" + i, "192.0.2.1"), i < 10);
  }
});
