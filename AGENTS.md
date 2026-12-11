<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->



- Use CSS media queries at the md breakpoint for mobile navigation and layout; this adapts automatically without user-agent detection or hydration differences.
- Keep health-history aggregation browser-safe and reuse the existing monthly healthScore formula; annual views aggregate calendar-year transactions and scale monthly goals to twelve months, so annual and monthly comparisons use matching periods.
- Use one MetricDetails dialog for income, expenses and balance, reusing healthHistory totals to keep dashboard and period details consistent.
- Transactions' source of truth is the Google Sheet (tab "Lancamentos", via the Google Sheets connector in src/lib/sheets.server.ts); localStorage is only a fast-open cache and goals stay local, because the user edits the sheet directly too.
- Projects come from the sheet tab "Metas_Projetos" (rows pre-seeded with IDs PRJ###): new projects fill the first row with an ID but no name, delete clears B:M keeping the ID, so the sheet's ID sequence stays intact.
- Main menu order/visibility is a per-device preference in localStorage (src/lib/nav-prefs.ts, rendered by NavMenu via the shadcn ContextMenu, which handles both right-click and touch long-press); the last visible item can't be hidden so navigation never disappears.
- RuleDetails (50/30/20 card and dialog) derives its buckets from rule503020 over healthHistory summaries and its verdict from rule503020Status, so the dashboard, the Métodos tab and period comparisons never disagree.
- SplitDetails is the one card-and-dialog for two-group outflow splits (kind "essential", "type" or "payment"), over healthHistory summaries; the essential split is the same essentialSplit rule503020 uses, so the cards always agree; credit-card detection lives only in isCredit (finance.ts), and card spending counts in the purchase month because the Lancamentos tab has no bill due date.
- Offline PWA uses vite-plugin-pwa generateSW (/sw.js, NetworkFirst navigations) registered only from src/lib/pwa.ts, which refuses dev/preview hosts; writes made offline go to a localStorage queue (src/lib/offline-queue.ts) flushed before each sheet read, so offline entries are never lost or overwritten by the sheet.
- Daily reminder (src/lib/reminder.ts, AppMenu): local Web Notification per device, scheduled while the app is open/backgrounded and caught up on next open; notification clicks are handled by public/notify-sw.js imported into the generated SW, because there is no push server.
- New transactions are inserted at sheet row 2 (insertDimension, inheriting row 3 formatting) so the newest entries are on top.
- Editing a transaction rewrites its sheet row found by ID (updateTx, columns A:J) and goes through the offline queue as an "update" op; editing a not-yet-sent add just replaces that add.
- Visual themes (src/lib/theme.ts, AppMenu "Aparência") only override the color tokens under html[data-theme] in styles.css, set before paint by an inline script in __root and stored per device in localStorage, so themes never touch app logic or data.
- Each device can point the app at its own Google Sheet (src/lib/sheet-config.ts, AppMenu "Minha planilha"); every sheet server fn takes an optional `sheet` ID falling back to SPREADSHEET_ID, and switching is refused while the offline queue has items so entries never land in the wrong sheet. The template is public/modelo-fluxo.xlsx.
