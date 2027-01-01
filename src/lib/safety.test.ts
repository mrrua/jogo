import assert from "node:assert/strict";
import { test } from "node:test";
import { clientIp } from "./client-ip";
import { plainName } from "./email";
import { photoKey } from "./media-key";

test("photo addresses only reach the group they name", () => {
  assert.deepEqual(photoKey(["highlights", "g1", "s1.jpg"]), {
    key: "highlights/g1/s1.jpg",
    groupId: "g1",
  });
  for (const parts of [
    ["highlights", "g1", "../g2/s1.jpg"],
    ["highlights", "g1", "..%2Fg2%2Fs1.jpg"],
    ["highlights", "g1", "..\\g2\\s1.jpg"],
    ["highlights", "g1", "..", "g2", "s1.jpg"],
    ["highlights", "..", "s1.jpg"],
    ["highlights", "g1", ".."],
    ["highlights", "g1", "s1.jpg\0"],
    ["highlights", "g1"],
    ["game-art", "g1", "s1.jpg"],
  ]) {
    assert.equal(photoKey(parts), null, parts.join(" | "));
  }
});

test("a visitor can't choose the address they are counted by", () => {
  const ip = (headers: Record<string, string>) => clientIp(new Headers(headers))?.ip;
  assert.equal(ip({ "cf-connecting-ip": "203.0.113.7", "x-forwarded-for": "1.1.1.1, 2.2.2.2" }), "203.0.113.7");
  assert.equal(ip({ "x-forwarded-for": "9.9.9.9, 203.0.113.7, 10.0.0.2" }), "203.0.113.7");
  assert.equal(ip({ "x-forwarded-for": "2001:db8::1" }), "2001:db8::1");
  assert.equal(ip({ "x-forwarded-for": "172.18.0.1" }), undefined);
  assert.equal(ip({ "x-forwarded-for": "made-up" }), undefined);
  assert.equal(ip({}), undefined);
});

test("names in invites can't carry a link", () => {
  assert.equal(plainName("Free prizes https://evil.example/x"), "Free prizes https evil. example/x");
  assert.equal(plainName("write to me@evil.example"), "write to me@ evil. example");
  assert.equal(plainName("  J.R.\n Smith "), "J. R. Smith");
  assert.equal(plainName("St. John’s Café"), "St. John’s Café");
  assert.equal(plainName("x".repeat(80)).length, 60);
});
