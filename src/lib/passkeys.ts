import { queryOptions } from "@tanstack/react-query";
import { listPasskeys } from "./passkeys.functions";

export const passkeysQuery = queryOptions({ queryKey: ["passkeys"], queryFn: () => listPasskeys(), staleTime: 30_000 });

export async function platformPasskeysAvailable() {
  if (!window.isSecureContext || typeof PublicKeyCredential === "undefined") return false;
  try { return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch { return false; }
}

export async function prepareRegistration(options: string) {
  const { startRegistration } = await import("@simplewebauthn/browser");
  const optionsJSON = JSON.parse(options);
  return () => startRegistration({ optionsJSON });
}

export async function prepareAuthentication(options: string) {
  const { startAuthentication } = await import("@simplewebauthn/browser");
  const optionsJSON = JSON.parse(options);
  return () => startAuthentication({ optionsJSON });
}

export function passkeyError(error: unknown) {
  if (error instanceof Error) {
    if (error.message.includes("PASSKEY_NOT_CONFIGURED")) return "Биометрия ещё не настроена для этого адреса. Войдите по паролю и включите её в настройках.";
    if (error.name === "NotAllowedError") return "Телефон не подтвердил создание или использование ключа. Откройте moybank.lovable.app напрямую в Safari или Chrome и повторите попытку. Пароль остаётся доступен.";
    if (error.name === "AbortError") return "Подтверждение прервано. Повторите попытку или войдите по паролю.";
    if (error.name === "InvalidStateError") return "На этом устройстве уже есть ключ доступа.";
    if (error.name === "SecurityError") return "Откройте Банк напрямую в браузере телефона: moybank.lovable.app";
  }
  return "Не удалось подтвердить вход. Попробуйте ещё раз или используйте пароль.";
}