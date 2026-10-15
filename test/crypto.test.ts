import { describe, expect, it } from "vitest";
import { decrypt, encrypt } from "../src/utils/crypto.js";

const KEY = "a".repeat(32);

describe("token encryption (AES-256-GCM)", () => {
  it("round-trips a value", () => {
    const token = "strava-access-token-123";
    expect(decrypt(KEY, encrypt(KEY, token))).toBe(token);
  });

  it("round-trips unicode and JSON blobs", () => {
    const blob = JSON.stringify({ email: "runner@example.com", password: "pässwörd 🔒" });
    expect(decrypt(KEY, encrypt(KEY, blob))).toBe(blob);
  });

  it("uses a fresh IV, so the same input never encrypts the same way twice", () => {
    expect(encrypt(KEY, "same")).not.toBe(encrypt(KEY, "same"));
  });

  it("never stores the plaintext in the ciphertext", () => {
    const encrypted = encrypt(KEY, "super-secret-refresh-token");
    expect(Buffer.from(encrypted, "base64").toString("utf8")).not.toContain("super-secret");
  });

  it("refuses to decrypt with the wrong key", () => {
    const encrypted = encrypt(KEY, "token");
    expect(() => decrypt("b".repeat(32), encrypted)).toThrow();
  });

  it("detects tampering via the GCM auth tag", () => {
    const bytes = Buffer.from(encrypt(KEY, "token"), "base64");
    bytes[bytes.length - 1] ^= 0xff;
    expect(() => decrypt(KEY, bytes.toString("base64"))).toThrow();
  });
});
