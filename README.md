# Sairam Castalloy — Stock, Bills & Production

Modern, minimal, mobile-first Cloudflare Worker webapp (single file, no build step).

**Live:** https://sairam-stock.sairamcastalloy.workers.dev

## Features
- Dashboard: total stock, grades, day/night production, pending payments, alerts
- Daily summary card with **Copy for WhatsApp** (no auto-send; paste it yourself)
- Raw material inward, alloy grade-wise stock, fixed grade list
  (LM6, LM24, ADC12…), grade spelling normalised (LM-6 = LM6)
- **Outward = dispatch only:** in the In / Out tab, Outward (dispatch)
  selects a part from the parts list — weight per piece shows
  automatically, enter dispatch pieces and total kg (pieces × weight/pc).
  Dispatch deducts from **production OK balance** (ready stock =
  produced OK − dispatched), **never from raw-material stock again**
  (production already deducted the raw kg — no double minus).
  **Production vs Dispatch card** (Home, In / Out and Production tabs,
  plus Report/CSV and the daily summary) shows per part: produced OK,
  dispatch pcs/kg and balance pcs. Dispatch beyond the balance is
  blocked (admin can confirm-override for old ready stock, flagged);
  a part is required for dispatch, and parts without weight/grade set
  are blocked until admin edits them in the Parts list
- Validation: dispatch cannot exceed production balance, paid cannot
  exceed bill amount, duplicate bill numbers blocked, quantities checked
- Sale / purchase bills with **bill date, GST rate**, due-date alerts for both
  sale (receive) and purchase (pay), party-wise outstanding
- **Payment ledger**: every payment with date, mode (cash/UPI/bank/cheque),
  note and who recorded it; partial-payment history per bill
- Employee day/night production (OK / reject), employee totals, reject %
- **Parts list (admin-managed):** add / edit / delete parts in Production
  tab — each part has **weight per piece (kg) + alloy grade + material**
  (material name must match inward stock). Production entry shows live
  calculation and on save **(OK + Reject) x weight auto-deducts** from
  that grade's stock (snapshot per record, so edit/delete/restore of a
  production record reverses/re-deducts stock; changing a part's weight
  applies to new production only). Stock insufficient: employee is
  blocked, admin can confirm override (stock goes negative, flagged).
  Parts without weight/grade (old list) block production until admin
  edits them. Admin can add a new part inline in the entry form;
  employees select from the list only
- **Edit** any record (admin), **delete goes to Trash with Undo/Restore**,
  permanent delete from Trash, full **activity log** (who did what, when)
- Reports: section + date-range **Save PDF** — builds a real PDF file in
  the app (no print dialog, which does not save reliably in the iPhone
  installed app) and opens the share sheet on phones (**Save to Files**),
  downloads directly on desktop; **View PDF** preview and CSV for Excel,
  totals and **GST summary**
- **Automatic dated backups** (first change of each day + daily cron),
  restore from Report tab; manual backup download/restore too
- **Installable PWA:** company SC logo icon (white SC on dark charcoal, generated from the company logo),
  manifest with shortcuts (Production / In-Out / Stock), install prompt on
  first open + **Install App button on login page and header** — Chrome/Android
  one-tap install (`beforeinstallprompt`), iPhone Safari Share → Add to
  Home Screen instructions
- **Auto-update, no stale cache:** network-first service worker (API never
  cached), version check on open/focus/every 5 min, open apps auto-reload
  to the newest deployed version — changes reflect immediately
- Loading + error/retry fallback (never a blank page), light colour scheme forced for iPhone dark mode
- **Fully responsive (320px phone → desktop):** bottom menu always fits
  (equal columns, labels never go off-screen), header title truncates
  instead of pushing Install/Logout out, form rows wrap/stack on small
  screens, long names/amounts wrap inside cards, report tables scroll
  sideways *inside* their card only — no page-level horizontal scroll.
  Verified in a real browser harness at 320/360/390/768/1024px on every
  tab + login with long-name test data (zero overflow)

## Access & safety
- **Admin:** PIN only (no ID) — full access
- **Employee:** own PIN per employee (add in Report → Employees) — the PIN
  identifies the employee, name is auto-filled in production, and every
  login is recorded. Old shared employee PIN still works.
  Employees: production + inward/outward + stock only. No bills, no rates,
  cannot edit/delete (enforced server-side)
- **Per-record, version-checked saving:** each entry/bill/production record
  saves individually; editing a record someone else just changed is
  rejected with a refresh message instead of silently overwriting
- **Offline queue:** entries made without network are queued on the phone
  and sync automatically when network returns (idempotent, no duplicates)
- Sessions: 7-day sliding login, proper Logout, back-button guard,
  session-expired return to login; 5 wrong PINs = 5-minute lock;
  PIN change / employee deactivation ends old sessions immediately;
  PINs stored only as SHA-256 hashes

## Data & deploy
- Data: Durable Object `StockDO` (serialized, strongly consistent —
  simultaneous saves cannot overwrite), mirrored to KV binding `DATA`
  (`state`, `backup:YYYY-MM-DD`)
- Deploy: `npx wrangler deploy` (see `wrangler.toml`, includes daily cron
  for the automatic backup)
- Code is structured in `worker.js`: 1) Page 2) Helpers/validation 3) API
