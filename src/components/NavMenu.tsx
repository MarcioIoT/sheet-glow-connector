import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, RotateCcw, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuLabel, ContextMenuSeparator, ContextMenuTrigger } from "@/components/ui/context-menu";
import { hideNav, moveNav, NAV_PREFS_KEY, normalizeNav, showNav, visibleNav, type NavPrefs } from "@/lib/nav-prefs";

type Item<K extends string> = { key: K; label: string; icon: LucideIcon };

/** Main navigation. Long-press (touch) or right-click an item to move or hide it. */
export function NavMenu<K extends string>({ items, tab, onSelect }: { items: readonly Item<K>[]; tab: K; onSelect: (key: K) => void }) {
  const keys = items.map((i) => i.key);
  const [prefs, setPrefs] = useState<NavPrefs>(() => normalizeNav(null, keys));

  // Saved layout is read after hydration so server and first client render match.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(NAV_PREFS_KEY);
      if (raw) setPrefs(normalizeNav(JSON.parse(raw) as Partial<NavPrefs>, keys));
    } catch { /* keep default menu */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Phones: the bottom bar slides away while scrolling down and returns on scroll up (CSS limits it to below md).
  const [away, setAway] = useState(false);
  useEffect(() => {
    let last = Math.max(0, window.scrollY);
    const onScroll = () => {
      const y = Math.max(0, window.scrollY);
      if (y < 24) setAway(false);
      else if (Math.abs(y - last) < 8) return;
      else setAway(y > last);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const update = (next: NavPrefs) => {
    setPrefs(next);
    try { localStorage.setItem(NAV_PREFS_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
  };

  const byKey = (k: string) => items.find((i) => i.key === k);
  const visible = visibleNav(prefs).map(byKey).filter((i): i is Item<K> => !!i);
  const hidden = prefs.hidden.map(byKey).filter((i): i is Item<K> => !!i);
  const first = visible[0]?.key;

  // Never leave the user on a page whose menu item is hidden.
  useEffect(() => {
    if (first && !visible.some((i) => i.key === tab)) onSelect(first);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, first, visible.length]);

  return (
    <nav aria-label="Navegação principal" style={{ gridTemplateColumns: `repeat(${visible.length}, minmax(0, 1fr))` }} onFocus={() => setAway(false)} className={`mobile-navigation fixed inset-x-0 bottom-0 z-40 grid border-t border-border bg-card transition-[translate,opacity] duration-500 ease-out ${away ? "max-md:pointer-events-none max-md:translate-y-full max-md:opacity-0" : ""} md:static md:my-6 md:flex md:gap-2 md:border-0 md:bg-transparent`}>
      {visible.map(({ key, label, icon: Icon }, i) => (
        <ContextMenu key={key}>
          <ContextMenuTrigger asChild>
            <Button variant="ghost" aria-current={tab === key ? "page" : undefined} onClick={() => { onSelect(key); window.scrollTo({ top: 0, behavior: "instant" }); }} className={`h-16 min-w-0 select-none flex-col gap-1 rounded-none px-1 text-[11px] font-semibold md:h-10 md:flex-row md:rounded-full md:px-4 md:text-sm ${tab === key ? "bg-primary/10 text-primary md:bg-primary md:text-primary-foreground" : "text-muted-foreground md:bg-card"}`}>
              <Icon className="size-5 md:hidden" />{label}
            </Button>
          </ContextMenuTrigger>
          <ContextMenuContent className="w-56">
            <ContextMenuLabel>{label}</ContextMenuLabel>
            <ContextMenuItem className="min-h-11" disabled={i === 0} onSelect={() => update(moveNav(prefs, key, -1))}><ArrowLeft className="size-4" />Mover para a esquerda</ContextMenuItem>
            <ContextMenuItem className="min-h-11" disabled={i === visible.length - 1} onSelect={() => update(moveNav(prefs, key, 1))}><ArrowRight className="size-4" />Mover para a direita</ContextMenuItem>
            <ContextMenuItem className="min-h-11" disabled={visible.length <= 1} onSelect={() => update(hideNav(prefs, key))}><EyeOff className="size-4" />Ocultar</ContextMenuItem>
            {hidden.length > 0 && <ContextMenuSeparator />}
            {hidden.map((h) => (
              <ContextMenuItem key={h.key} className="min-h-11" onSelect={() => update(showNav(prefs, h.key))}><Eye className="size-4" />Mostrar {h.label}</ContextMenuItem>
            ))}
            <ContextMenuSeparator />
            <ContextMenuItem className="min-h-11" onSelect={() => update(normalizeNav(null, keys))}><RotateCcw className="size-4" />Restaurar menu padrão</ContextMenuItem>
          </ContextMenuContent>
        </ContextMenu>
      ))}
    </nav>
  );
}
