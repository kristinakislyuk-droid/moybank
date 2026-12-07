import { getRequestHeader } from "@tanstack/react-start/server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { passkeyLifetimeMs } from "./passkey-policy";

export async function savePasskeyChallenge(input: { challenge: string; kind: "registration" | "authentication"; origin: string; rp_id: string; user_id?: string }) {
  const source = getRequestHeader("cf-connecting-ip") ?? "local";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${input.origin}|${source}`));
  const requestKey = Array.from(new Uint8Array(digest), (v) => v.toString(16).padStart(2, "0")).join("");
  const now = new Date().toISOString();
  const { count, error: countError } = await supabaseAdmin.from("passkey_challenges").select("id", { count: "exact", head: true }).eq("request_key", requestKey).gt("expires_at", now);
  if (countError || (count ?? 0) >= 20) throw new Error("Слишком много попыток. Подождите пять минут.");
  await supabaseAdmin.from("passkey_challenges").delete().lt("expires_at", now);
  const { data, error } = await supabaseAdmin.from("passkey_challenges").insert({ ...input, request_key: requestKey, expires_at: new Date(Date.now() + passkeyLifetimeMs).toISOString() }).select("id").single();
  if (error || !data) throw new Error("Не удалось начать подтверждение");
  return data.id;
}