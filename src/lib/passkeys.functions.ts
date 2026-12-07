import { createServerFn } from "@tanstack/react-start";
import { getRequest, getRequestHeader } from "@tanstack/react-start/server";
import type { AuthenticationResponseJSON, RegistrationResponseJSON } from "@simplewebauthn/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertPasskeyChallenge, passkeySite, passkeyVerification } from "./passkey-policy";

function site() {
  return passkeySite(getRequestHeader("origin") ?? new URL(getRequest().url).origin, process.env["NODE_ENV"] === "development");
}

const responseShape = (value: unknown) => {
  if (!value || typeof value !== "object" || !("id" in value) || typeof value.id !== "string") return false;
  return JSON.stringify(value).length < 200_000;
};

export const listPasskeys = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("passkey_credentials").select("id, name, rp_id, created_at").eq("user_id", context.userId).order("created_at");
    if (error) throw new Error("Не удалось загрузить ключи доступа");
    return data;
  });

export const deletePasskey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().min(1).max(2048) }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("passkey_credentials").delete().eq("id", data.id).eq("user_id", context.userId);
    if (error) throw new Error("Не удалось отключить ключ доступа");
    return { ok: true };
  });

export const beginPasskeyRegistration = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { origin, rpID } = site();
    const { data: existing, error } = await context.supabase.from("passkey_credentials").select("id, transports").eq("user_id", context.userId).eq("rp_id", rpID);
    if (error) throw new Error("Не удалось загрузить ключи доступа");
    const { generateRegistrationOptions } = await import("@simplewebauthn/server");
    const options = await generateRegistrationOptions({
      rpName: "Банк", rpID, userName: "Владелец Банка", userID: new TextEncoder().encode(context.userId),
      attestationType: "none", supportedAlgorithmIDs: [-7, -257],
      authenticatorSelection: { authenticatorAttachment: "platform", residentKey: "required", userVerification: passkeyVerification },
      excludeCredentials: existing ?? [], timeout: 60_000,
    });
    const { savePasskeyChallenge } = await import("./passkey-challenge.server");
    const challengeId = await savePasskeyChallenge({ challenge: options.challenge, kind: "registration", user_id: context.userId, origin, rp_id: rpID });
    return { challengeId, options: JSON.stringify(options) };
  });

export const finishPasskeyRegistration = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ challengeId: z.string().uuid(), response: z.custom<RegistrationResponseJSON>(responseShape), name: z.string().trim().min(1).max(80) }).parse(input))
  .handler(async ({ data, context }) => {
    const { origin, rpID } = site();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // DELETE RETURNING consumes the challenge atomically, including on verification failure.
    const { data: challenge } = await supabaseAdmin.from("passkey_challenges").delete().eq("id", data.challengeId).eq("user_id", context.userId).eq("kind", "registration").select().single();
    if (!challenge) throw new Error("Запрос истёк. Попробуйте ещё раз.");
    assertPasskeyChallenge(challenge, { kind: "registration", origin, userId: context.userId });
    const { verifyRegistrationResponse } = await import("@simplewebauthn/server");
    const result = await verifyRegistrationResponse({ response: data.response, expectedChallenge: challenge.challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true, supportedAlgorithmIDs: [-7, -257] });
    if (!result.verified) throw new Error("Телефон не подтвердил вашу личность");
    const credential = result.registrationInfo.credential;
    const { isoBase64URL } = await import("@simplewebauthn/server/helpers");
    const { error } = await supabaseAdmin.from("passkey_credentials").insert({ id: credential.id, user_id: context.userId, public_key: isoBase64URL.fromBuffer(credential.publicKey), counter: credential.counter, transports: credential.transports ?? [], rp_id: rpID, name: data.name });
    if (error) throw new Error("Не удалось сохранить ключ доступа");
    return { ok: true };
  });

export const beginPasskeySignIn = createServerFn({ method: "POST" })
  .handler(async () => {
    const { origin, rpID } = site();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count, error } = await supabaseAdmin.from("passkey_credentials").select("id", { count: "exact", head: true }).eq("rp_id", rpID);
    if (error) throw new Error("Не удалось проверить настройку биометрии");
    if (!count) throw new Error("PASSKEY_NOT_CONFIGURED");
    const { generateAuthenticationOptions } = await import("@simplewebauthn/server");
    // Discoverable credentials: never expose an owner's credential IDs to signed-out visitors.
    const options = await generateAuthenticationOptions({ rpID, userVerification: passkeyVerification, timeout: 60_000 });
    const { savePasskeyChallenge } = await import("./passkey-challenge.server");
    const challengeId = await savePasskeyChallenge({ challenge: options.challenge, kind: "authentication", origin, rp_id: rpID });
    return { challengeId, options: JSON.stringify(options) };
  });

export const finishPasskeySignIn = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ challengeId: z.string().uuid(), response: z.custom<AuthenticationResponseJSON>(responseShape) }).parse(input))
  .handler(async ({ data }) => {
    const { origin, rpID } = site();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: challenge } = await supabaseAdmin.from("passkey_challenges").delete().eq("id", data.challengeId).eq("kind", "authentication").select().single();
    if (!challenge) throw new Error("Запрос истёк. Попробуйте ещё раз.");
    assertPasskeyChallenge(challenge, { kind: "authentication", origin });
    const { data: key } = await supabaseAdmin.from("passkey_credentials").select().eq("id", data.response.id).eq("rp_id", rpID).single();
    if (!key) throw new Error("Ключ отключён или принадлежит другому сайту");
    const { verifyAuthenticationResponse } = await import("@simplewebauthn/server");
    const { isoBase64URL } = await import("@simplewebauthn/server/helpers");
    const result = await verifyAuthenticationResponse({ response: data.response, expectedChallenge: challenge.challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true, credential: { id: key.id, publicKey: isoBase64URL.toBuffer(key.public_key), counter: key.counter, transports: key.transports } });
    if (!result.verified || (data.response.response.userHandle && isoBase64URL.toUTF8String(data.response.response.userHandle) !== key.user_id)) throw new Error("Не удалось подтвердить вход");
    const { data: updated, error: updateError } = await supabaseAdmin.from("passkey_credentials").update({ counter: result.authenticationInfo.newCounter }).eq("id", key.id).eq("counter", key.counter).select("id").single();
    if (updateError || !updated) throw new Error("Ключ был отключён. Войдите по паролю.");
    // Mint a normal owner-scoped session only AFTER cryptographic verification.
    const { data: account, error: accountError } = await supabaseAdmin.auth.admin.getUserById(key.user_id);
    if (accountError || !account.user.email) throw new Error("Аккаунт недоступен");
    const { data: link, error: linkError } = await supabaseAdmin.auth.admin.generateLink({ type: "magiclink", email: account.user.email });
    if (linkError || !link.properties.hashed_token) throw new Error("Не удалось войти");
    const url = process.env["SUPABASE_URL"];
    const publishable = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !publishable) throw new Error("Вход временно недоступен");
    const client = createClient(url, publishable, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: (input, init) => { const headers = new Headers(init?.headers); if (publishable.startsWith("sb_") && headers.get("Authorization") === `Bearer ${publishable}`) headers.delete("Authorization"); headers.set("apikey", publishable); return fetch(input, { ...init, headers }); } },
    });
    const { data: session, error: sessionError } = await client.auth.verifyOtp({ token_hash: link.properties.hashed_token, type: "magiclink" });
    if (sessionError || !session.session || session.user?.id !== key.user_id) throw new Error("Не удалось войти");
    return { access_token: session.session.access_token, refresh_token: session.session.refresh_token };
  });