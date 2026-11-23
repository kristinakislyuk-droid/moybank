import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";

/**
 * Password-only sign-in for the single owner: the email is looked up on the server,
 * so the sign-in screen asks only for the password.
 */
export const passwordSignIn = createServerFn({ method: "POST" })
  .inputValidator((input: { password: string }) => {
    const password = typeof input?.password === "string" ? input.password : "";
    if (password.length < 6 || password.length > 128) throw new Error("bad password");
    return { password };
  })
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: list, error: listError } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 20 });
    if (listError) {
      console.error("passwordSignIn: list users failed", listError.message);
      return { ok: false as const, reason: "error" as const };
    }
    const owner = [...list.users].sort((a, b) => a.created_at.localeCompare(b.created_at))[0];
    if (!owner?.email) return { ok: false as const, reason: "error" as const };

    const url = process.env["SUPABASE_URL"]!;
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
    const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: {
        fetch: (input, init) => {
          const h = new Headers(init?.headers);
          if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
          h.set("apikey", key);
          return fetch(input, { ...init, headers: h });
        },
      },
    });
    const { data: s, error } = await client.auth.signInWithPassword({ email: owner.email, password: data.password });
    if (error || !s.session) {
      const msg = error?.message.toLowerCase() ?? "";
      return { ok: false as const, reason: msg.includes("rate") || msg.includes("too many") ? ("rate" as const) : ("wrong" as const) };
    }
    return { ok: true as const, access_token: s.session.access_token, refresh_token: s.session.refresh_token };
  });
