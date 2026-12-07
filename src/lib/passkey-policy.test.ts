import { describe, expect, it } from "vitest";
import { assertPasskeyChallenge, passkeySite, passkeyVerification } from "./passkey-policy";

describe("passkey security", () => {
  it("requires device verification rather than possession alone", () => {
    expect(passkeyVerification).toBe("required");
  });
  it("binds the key to the actual Bank domain", () => {
    expect(passkeySite("https://moybank.lovable.app").rpID).toBe("moybank.lovable.app");
    expect(() => passkeySite("https://moybank.lovable.app.evil.test")).toThrow();
    expect(() => passkeySite("http://localhost:8080")).toThrow();
  });
  const challenge = { kind: "registration", origin: "https://moybank.lovable.app", user_id: "owner", expires_at: "2026-12-07T10:05:00Z" };
  const expected = { kind: "registration", origin: challenge.origin, userId: "owner" };
  it("rejects another user's registration", () => {
    expect(() => assertPasskeyChallenge(challenge, { ...expected, userId: "other" }, Date.parse("2026-12-07T10:00:00Z"))).toThrow();
  });
  it("rejects expired challenges", () => {
    expect(() => assertPasskeyChallenge(challenge, expected, Date.parse("2026-12-07T10:05:00Z"))).toThrow();
  });
  it("rejects a challenge reused for a different action or origin", () => {
    expect(() => assertPasskeyChallenge(challenge, { ...expected, kind: "authentication" }, Date.parse("2026-12-07T10:00:00Z"))).toThrow();
    expect(() => assertPasskeyChallenge(challenge, { ...expected, origin: "https://evil.test" }, Date.parse("2026-12-07T10:00:00Z"))).toThrow();
  });
  it("accepts an unexpired challenge for the authenticated owner", () => {
    expect(() => assertPasskeyChallenge(challenge, expected, Date.parse("2026-12-07T10:04:59Z"))).not.toThrow();
  });
});