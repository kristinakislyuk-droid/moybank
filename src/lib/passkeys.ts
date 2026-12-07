import { queryOptions } from "@tanstack/react-query";
import { listPasskeys } from "./passkeys.functions";

export const passkeysQuery = queryOptions({ queryKey: ["passkeys"], queryFn: () => listPasskeys(), staleTime: 30_000 });

export async function platformPasskeysAvailable() {
  if (!window.isSecureContext || typeof PublicKeyCredential === "undefined") return false;
  try { return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch { return false; }
}

export function passkeyError(error: unknown) {
  if (error instanceof Error) {
    if (error.name === "NotAllowedError" || error.name === "AbortError") return "Подтверждение отменено. Можно войти по паролю.";
    if (error.name === "InvalidStateError") return "На этом устройстве уже есть ключ доступа.";
    if (error.name === "SecurityError") return "Откройте Банк напрямую в браузере телефона: moybank.lovable.app";
  }
  return "Не удалось подтвердить вход. Попробуйте ещё раз или используйте пароль.";
}