// Lembrete diário local (Web Notifications). Preferência por aparelho, guardada em localStorage.
export const REMINDER_KEY = "fluxo.reminder";
export type ReminderPrefs = { enabled: boolean; time: string; lastShown: string | null };
export const DEFAULT_REMINDER: ReminderPrefs = { enabled: false, time: "21:30", lastShown: null };
export const REMINDER_TEXT = { title: "fluxo.", body: "Teve algum gasto hoje? Registre em 5 segundos no Fluxo" };

const pad = (n: number) => String(n).padStart(2, "0");
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function at(now: Date, time: string): Date {
  const [h, m] = time.split(":").map(Number);
  const d = new Date(now);
  d.setHours(h ?? 21, m ?? 30, 0, 0);
  return d;
}

/** Hoje já passou do horário e o aviso de hoje ainda não saiu? */
export function isDue(now: Date, p: ReminderPrefs): boolean {
  return p.enabled && now >= at(now, p.time) && p.lastShown !== dayKey(now);
}

/** Milissegundos até o próximo aviso (hoje, ou amanhã se o de hoje já saiu/passou). */
export function msUntilNext(now: Date, p: ReminderPrefs): number {
  const t = at(now, p.time);
  if (now >= t || p.lastShown === dayKey(now)) t.setDate(t.getDate() + 1);
  return t.getTime() - now.getTime();
}

export function loadReminder(): ReminderPrefs {
  try { const r = localStorage.getItem(REMINDER_KEY); if (r) return { ...DEFAULT_REMINDER, ...(JSON.parse(r) as Partial<ReminderPrefs>) }; } catch { /* padrão */ }
  return DEFAULT_REMINDER;
}
export function saveReminder(p: ReminderPrefs) {
  try { localStorage.setItem(REMINDER_KEY, JSON.stringify(p)); } catch { /* sem armazenamento */ }
}

export async function showReminder() {
  const opts: NotificationOptions = { body: REMINDER_TEXT.body, icon: "/icon-192.png", badge: "/icon-192.png", tag: "fluxo-reminder", data: { url: "/?novo=1" } };
  const reg = await navigator.serviceWorker?.getRegistration().catch(() => undefined);
  if (reg) return reg.showNotification(REMINDER_TEXT.title, opts);
  const n = new Notification(REMINDER_TEXT.title, opts);
  n.onclick = () => { window.focus(); focusQuickAdd(); n.close(); };
}

export function focusQuickAdd() {
  window.scrollTo({ top: 0 });
  document.getElementById("quick-add")?.focus();
}
