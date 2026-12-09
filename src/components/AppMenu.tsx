import { useEffect, useState } from "react";
import { Bell, MoreVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { dayKey, DEFAULT_REMINDER, focusQuickAdd, isDue, loadReminder, msUntilNext, saveReminder, showReminder, type ReminderPrefs } from "@/lib/reminder";

type Perm = NotificationPermission | "unsupported";

/** Menu de três pontinhos do topo: por enquanto só a configuração do lembrete diário. */
export function AppMenu() {
  const [open, setOpen] = useState(false);
  const [prefs, setPrefs] = useState<ReminderPrefs>(DEFAULT_REMINDER);
  const [perm, setPerm] = useState<Perm>("default");

  useEffect(() => {
    setPrefs(loadReminder());
    setPerm(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
    if (new URLSearchParams(location.search).get("novo") === "1") {
      history.replaceState(null, "", location.pathname);
      setTimeout(focusQuickAdd, 300);
    }
    const onMsg = (e: MessageEvent) => { if ((e.data as { type?: string })?.type === "fluxo-new-entry") focusQuickAdd(); };
    navigator.serviceWorker?.addEventListener("message", onMsg);
    return () => navigator.serviceWorker?.removeEventListener("message", onMsg);
  }, []);

  // Agenda o aviso; se o app abrir depois do horário sem ter avisado hoje, avisa na hora.
  useEffect(() => {
    if (!prefs.enabled || perm !== "granted") return;
    const fire = () => {
      const now = new Date();
      if (!isDue(now, prefs)) return;
      void showReminder();
      update({ ...prefs, lastShown: dayKey(now) });
    };
    fire();
    const id = setTimeout(fire, Math.min(msUntilNext(new Date(), prefs) + 500, 2 ** 31 - 1));
    const onVis = () => { if (document.visibilityState === "visible") fire(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { clearTimeout(id); document.removeEventListener("visibilitychange", onVis); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefs, perm]);

  const update = (p: ReminderPrefs) => { setPrefs(p); saveReminder(p); };

  const toggle = async (on: boolean) => {
    if (on && perm !== "granted" && perm !== "unsupported") {
      const r = await Notification.requestPermission();
      setPerm(r);
      if (r !== "granted") return;
    }
    // Ligar depois do horário de hoje não avisa na hora: começa amanhã.
    const now = new Date();
    update({ ...prefs, enabled: on, lastShown: on && isDue(now, { ...prefs, enabled: true }) ? dayKey(now) : prefs.lastShown });
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Mais opções" className="size-11 shrink-0 rounded-full bg-card hover:bg-secondary hover:text-foreground"><MoreVertical className="size-5" /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuItem className="min-h-11" onSelect={() => setOpen(true)}><Bell className="size-4" />Configuração de lembrete</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Lembrete diário</DialogTitle>
            <DialogDescription>Um aviso no celular: "Teve algum gasto hoje? Registre em 5 segundos no Fluxo". Tocar nele abre o app pronto para lançar.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <label className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-secondary p-4">
              <span className="font-semibold">Ativar lembrete</span>
              <Switch checked={prefs.enabled && perm === "granted"} disabled={perm === "unsupported" || perm === "denied"} onCheckedChange={(v) => void toggle(v)} aria-label="Ativar lembrete" />
            </label>
            <label className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-secondary p-4">
              <span className="font-semibold">Horário</span>
              <input type="time" value={prefs.time} onChange={(e) => e.target.value && update({ ...prefs, time: e.target.value, lastShown: null })} className="min-h-11 rounded-lg bg-card px-3 font-mono text-base" aria-label="Horário do lembrete" />
            </label>
            {perm === "denied" && <p className="text-sm text-destructive">As notificações estão bloqueadas para o fluxo. Libere nas configurações do navegador ou do celular e volte aqui.</p>}
            {perm === "unsupported" && <p className="text-sm text-muted-foreground">Este navegador não tem notificações. No iPhone, instale o fluxo na Tela de Início primeiro.</p>}
            {perm === "granted" && <Button variant="secondary" className="h-11 w-full rounded-xl" onClick={() => void showReminder()}>Enviar aviso de teste</Button>}
            <p className="text-xs text-muted-foreground">O aviso sai no horário enquanto o fluxo estiver aberto ou em segundo plano; se ele estiver fechado, aparece assim que você abrir o app depois do horário.</p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
