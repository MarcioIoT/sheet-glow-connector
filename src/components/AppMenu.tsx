import { useEffect, useState } from "react";
import { Download, FileSpreadsheet, Bell, Check, MoreVertical, Palette } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { applyTheme, loadTheme, THEMES, type ThemeId } from "@/lib/theme";
import { Input } from "@/components/ui/input";
import { testSheet } from "@/lib/sheets.functions";
import { getSheetId, parseSheetId, setSheetId } from "@/lib/sheet-config";
import { Switch } from "@/components/ui/switch";
import { dayKey, DEFAULT_REMINDER, focusQuickAdd, isDue, loadReminder, msUntilNext, saveReminder, showReminder, type ReminderPrefs } from "@/lib/reminder";

type Perm = NotificationPermission | "unsupported";

/** Menu de três pontinhos do topo: lembrete diário e aparência. */
export function AppMenu() {
  const [open, setOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [link, setLink] = useState("");
  const [current, setCurrent] = useState("");
  const [sheetMsg, setSheetMsg] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const openSheet = () => { const id = getSheetId(); setCurrent(id); setLink(id ? `https://docs.google.com/spreadsheets/d/${id}/edit` : ""); setSheetMsg(null); setSheetOpen(true); };
  const connect = async () => {
    const id = parseSheetId(link);
    if (!id) { setSheetMsg("Cole o link da planilha do Google (docs.google.com/spreadsheets/...)."); return; }
    if ((JSON.parse(localStorage.getItem("fluxo.pending") ?? "[]") as unknown[]).length) { setSheetMsg("Ainda há lançamentos aguardando envio. Sincronize antes de trocar de planilha."); return; }
    setChecking(true); setSheetMsg(null);
    try {
      const r = await testSheet({ data: { sheet: id } });
      if (r.error) { setSheetMsg(r.error); return; }
      setSheetId(id); location.reload();
    } catch { setSheetMsg("Sem conexão. Tente de novo quando estiver online."); }
    finally { setChecking(false); }
  };
  const useDefault = () => { setSheetId(""); location.reload(); };
  const [prefs, setPrefs] = useState<ReminderPrefs>(DEFAULT_REMINDER);
  const [perm, setPerm] = useState<Perm>("default");
  const [looks, setLooks] = useState(false);
  const [theme, setTheme] = useState<ThemeId>("classico");
  const pick = (id: ThemeId) => { setTheme(id); applyTheme(id); };

  useEffect(() => {
    setPrefs(loadReminder());
    setTheme(loadTheme());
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
          <DropdownMenuItem className="min-h-11" onSelect={() => setLooks(true)}><Palette className="size-4" />Aparência</DropdownMenuItem>
          <DropdownMenuItem className="min-h-11" onSelect={openSheet}><FileSpreadsheet className="size-4" />Minha planilha</DropdownMenuItem>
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

      <Dialog open={looks} onOpenChange={setLooks}>
        <DialogContent className="rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Aparência</DialogTitle>
            <DialogDescription>Escolha o visual do fluxo. Só muda as cores neste aparelho; seus dados continuam iguais.</DialogDescription>
          </DialogHeader>
          <div role="radiogroup" aria-label="Tema" className="grid gap-2">
            {THEMES.map((t) => (
              <button key={t.id} type="button" role="radio" aria-checked={theme === t.id} onClick={() => pick(t.id)}
                className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border p-3 text-left transition active:scale-[0.98] ${theme === t.id ? "border-primary bg-secondary" : "border-border hover:bg-secondary/60"}`}>
                <span className="flex shrink-0 -space-x-1.5" aria-hidden>
                  {t.colors.map((c) => <span key={c} className="size-6 rounded-full border border-border" style={{ background: c }} />)}
                </span>
                <span className="min-w-0"><span className="block font-semibold">{t.label}</span><span className="block truncate text-xs text-muted-foreground">{t.desc}</span></span>
                <Check className={`size-5 shrink-0 text-primary ${theme === t.id ? "" : "invisible"}`} />
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={sheetOpen} onOpenChange={setSheetOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Minha planilha</DialogTitle>
            <DialogDescription>{current ? "Este aparelho está usando a sua planilha." : "Este aparelho está usando a planilha padrão do fluxo."}</DialogDescription>
          </DialogHeader>
          <ol className="grid gap-3 text-sm">
            <li className="grid gap-2">
              <span><b>1.</b> Baixe o modelo e envie para o seu Google Drive.</span>
              <Button asChild variant="secondary" className="min-h-11 justify-start rounded-2xl">
                <a href="/modelo-fluxo.xlsx" download><Download className="size-4" />Baixar planilha modelo</a>
              </Button>
            </li>
            <li><b>2.</b> No Drive, abra o arquivo e toque em <i>Arquivo → Salvar como Planilhas Google</i>.</li>
            <li><b>3.</b> Toque em <i>Compartilhar</i> e, em "Acesso geral", escolha <i>Qualquer pessoa com o link</i> como <i>Editor</i>.</li>
            <li className="grid gap-2">
              <span><b>4.</b> Copie o link e cole aqui:</span>
              <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://docs.google.com/spreadsheets/d/..." aria-label="Link da planilha" className="min-h-11 rounded-2xl" />
            </li>
          </ol>
          {sheetMsg && <p role="alert" className="text-sm text-destructive">{sheetMsg}</p>}
          <div className="grid gap-2">
            <Button onClick={() => void connect()} disabled={checking || !link.trim()} className="min-h-11 rounded-2xl">{checking ? "Conferindo planilha…" : "Conectar planilha"}</Button>
            {current && <Button variant="ghost" onClick={useDefault} className="min-h-11 rounded-2xl">Voltar para a planilha padrão</Button>}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
