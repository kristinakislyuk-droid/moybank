import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Fingerprint, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { passkeyError, passkeysQuery, platformPasskeysAvailable } from "@/lib/passkeys";
import { beginPasskeyRegistration, deletePasskey, finishPasskeyRegistration } from "@/lib/passkeys.functions";

export function PasskeySettings() {
  const { data: keys } = useSuspenseQuery(passkeysQuery);
  const queryClient = useQueryClient();
  const begin = useServerFn(beginPasskeyRegistration);
  const finish = useServerFn(finishPasskeyRegistration);
  const remove = useServerFn(deletePasskey);
  const [available, setAvailable] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("Мой телефон");
  useEffect(() => { void platformPasskeysAvailable().then(setAvailable); }, []);

  async function register() {
    setBusy(true);
    try {
      const { startRegistration } = await import("@simplewebauthn/browser");
      const request = await begin();
      const response = await startRegistration({ optionsJSON: JSON.parse(request.options) });
      await finish({ data: { challengeId: request.challengeId, response, name: name.trim() || "Мой телефон" } });
      await queryClient.invalidateQueries({ queryKey: ["passkeys"] });
      toast.success("Вход по биометрии включён");
    } catch (error) { toast.error(passkeyError(error)); } finally { setBusy(false); }
  }

  async function revoke(id: string) {
    setBusy(true);
    try {
      await remove({ data: { id } });
      await queryClient.invalidateQueries({ queryKey: ["passkeys"] });
      toast.success("Ключ доступа отключён");
    } catch { toast.error("Не удалось отключить ключ доступа"); } finally { setBusy(false); }
  }

  return <section className="grid min-w-0 gap-4 border-t pt-5">
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3">
      <Fingerprint className="mt-1 size-6 shrink-0 text-income" />
      <div className="min-w-0"><h2 className="font-semibold">Вход по биометрии</h2><p className="mt-1 text-sm text-muted-foreground">Лицо, отпечаток пальца или код телефона. Пароль остаётся доступен.</p></div>
    </div>
    {keys.length > 0 && <ul className="divide-y">{keys.map((key) => <li key={key.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3"><div className="min-w-0"><p className="font-medium">{key.name}</p><p className="mt-1 text-xs text-muted-foreground">{key.rp_id.startsWith("id-preview--") ? "Предпросмотр" : key.rp_id} · {new Date(key.created_at).toLocaleDateString("ru-RU")}</p></div><Button variant="ghost" size="icon" aria-label={`Отключить ключ ${key.name}`} disabled={busy} onClick={() => void revoke(key.id)}><Trash2 /></Button></li>)}</ul>}
    {available && <div className="grid min-w-0 gap-2"><Label htmlFor="passkey-name">Название устройства</Label><Input id="passkey-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></div>}
    <Button variant="outline" size="lg" disabled={!available || busy} onClick={() => void register()}><Fingerprint />{busy ? "Подтверждение…" : keys.length ? "Добавить ключ доступа" : "Включить вход по биометрии"}</Button>
    {available === false && <p className="text-sm text-muted-foreground">Биометрический вход недоступен в этом браузере или на этом устройстве.</p>}
    <p className="text-xs text-muted-foreground">Ключ действует для адреса сайта, где он создан. Данные лица и отпечатка остаются на устройстве.</p>
  </section>;
}