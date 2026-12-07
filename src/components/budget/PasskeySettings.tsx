import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ExternalLink, Fingerprint, RotateCcw, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { passkeyError, passkeysQuery, platformPasskeysAvailable, prepareRegistration } from "@/lib/passkeys";
import { usePreparedPasskey } from "@/hooks/use-prepared-passkey";
import { beginPasskeyRegistration, deletePasskey, finishPasskeyRegistration } from "@/lib/passkeys.functions";

export function PasskeySettings() {
  const { data: keys } = useSuspenseQuery(passkeysQuery);
  const queryClient = useQueryClient();
  const begin = useServerFn(beginPasskeyRegistration);
  const finish = useServerFn(finishPasskeyRegistration);
  const remove = useServerFn(deletePasskey);
  const [available, setAvailable] = useState<boolean | null>(null);
  const [embedded, setEmbedded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("Мой телефон");
  useEffect(() => { setEmbedded(window.top !== window.self); void platformPasskeysAvailable().then(setAvailable); }, []);
  const { prepared, error: preparationError, renew } = usePreparedPasskey(begin, prepareRegistration, available === true && !embedded);

  async function register() {
    if (!prepared) return;
    setBusy(true);
    try {
      const response = await prepared.start();
      await finish({ data: { challengeId: prepared.challengeId, response, name: name.trim() || "Мой телефон" } });
      await queryClient.invalidateQueries({ queryKey: ["passkeys"] });
      toast.success("Вход по биометрии включён");
    } catch (error) { toast.error(passkeyError(error)); } finally { setBusy(false); renew(); }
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
    {embedded ? <div className="grid gap-2"><p className="text-sm text-muted-foreground">Во встроенном окне настройка биометрии недоступна. Откройте сайт напрямую в браузере телефона.</p><Button asChild variant="outline"><a href="https://moybank.lovable.app/settings" target="_blank" rel="noopener noreferrer"><ExternalLink /> Открыть Банк в браузере</a></Button></div> : <>
      <Button variant="outline" size="lg" disabled={!available || busy || !prepared} onClick={() => void register()}><Fingerprint />{busy ? "Подтверждение…" : available && !prepared && !preparationError ? "Подготовка…" : keys.length ? "Добавить ключ доступа" : "Включить вход по биометрии"}</Button>
      {preparationError && <div className="grid gap-2"><p role="alert" className="text-sm text-destructive">{preparationError}</p><Button variant="outline" onClick={renew}><RotateCcw /> Повторить</Button></div>}
    </>}
    {available === false && <p className="text-sm text-muted-foreground">Биометрический вход недоступен в этом браузере или на этом устройстве.</p>}
    <p className="text-xs text-muted-foreground">Ключ действует для адреса сайта, где он создан. Данные лица и отпечатка остаются на устройстве.</p>
  </section>;
}