export const passkeyVerification = "required" as const;
export const passkeyLifetimeMs = 5 * 60 * 1000;

export function passkeySite(origin: string, development = false) {
  const url = new URL(origin);
  const allowed = ["https://moybank.lovable.app", "https://id-preview--cdeb21e3-f346-4f47-9e99-09dd103c05da.lovable.app"];
  if (development) allowed.push("http://localhost:8080");
  if (origin !== url.origin || !allowed.includes(origin)) throw new Error("Недопустимый адрес сайта");
  return { origin: url.origin, rpID: url.hostname };
}

export function assertPasskeyChallenge(
  challenge: { kind: string; origin: string; user_id: string | null; expires_at: string },
  expected: { kind: string; origin: string; userId?: string },
  now = Date.now(),
) {
  const expiry = Date.parse(challenge.expires_at);
  if (!Number.isFinite(expiry) || expiry <= now || challenge.kind !== expected.kind || challenge.origin !== expected.origin || (expected.userId !== undefined && challenge.user_id !== expected.userId)) {
    throw new Error("Запрос входа истёк или недействителен. Попробуйте ещё раз.");
  }
}