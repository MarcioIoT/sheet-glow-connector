import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Convite para instalar o app; aparece só quando o navegador permite e o app ainda não está instalado. */
export function InstallButton() {
  const [evt, setEvt] = useState<PromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
    if (standalone || localStorage.getItem("fluxo.install-dismissed")) return;
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (isIos) { setIos(true); setHidden(false); }
    const h = (e: Event) => { e.preventDefault(); setEvt(e as PromptEvent); setHidden(false); };
    window.addEventListener("beforeinstallprompt", h);
    const done = () => setHidden(true);
    window.addEventListener("appinstalled", done);
    return () => { window.removeEventListener("beforeinstallprompt", h); window.removeEventListener("appinstalled", done); };
  }, []);

  if (hidden) return null;
  const dismiss = () => { localStorage.setItem("fluxo.install-dismissed", "1"); setHidden(true); };

  return (
    <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-card px-4 py-3 sm:flex">
      <p className="min-w-0 text-sm text-muted-foreground sm:flex-1">
        {ios ? "Instale o fluxo: toque em Compartilhar e depois em “Adicionar à Tela de Início”." : "Instale o fluxo no seu aparelho e use até sem internet."}
      </p>
      <div className="flex shrink-0 items-center gap-1">
        {evt && (
          <button type="button" onClick={async () => { await evt.prompt(); await evt.userChoice; setEvt(null); setHidden(true); }}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
            <Download className="size-4" /> Instalar
          </button>
        )}
        <button type="button" aria-label="Fechar aviso de instalação" onClick={dismiss} className="grid size-9 place-items-center rounded-full text-muted-foreground hover:text-foreground">
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
