# Sairam Castalloy — Stock, Bills & Production

Modern, minimal, mobile-first Cloudflare Worker webapp (single file, no build step).

**Live:** https://sairam-stock.sairamcastalloy.workers.dev

## Features
- Dashboard: total stock, grades, day/night production, pending payments, alerts
- Raw material inward / outward with alloy grade-wise stock (LM6, LM24, ADC12…)
- Low-stock alerts (limit adjustable in Settings)
- Sale / purchase bills, due-date payment alerts (overdue in red), record payment
- Employee day/night production (OK / reject), employee totals, reject %
- Search + filters everywhere
- Reports: date range, PDF (Print → Save as PDF), CSV for Excel
- Backup download / restore (admin)
- Installable on phone home screen (Add to Home Screen)

## Access
- **Admin:** PIN only (no ID) — full access
- **Employee:** separate PIN — production + inward/outward + stock only.
  No bills, no rates, cannot edit/delete existing records (enforced server-side)

## Data & deploy
- Data: Cloudflare KV, binding `DATA`, key `state`
- Deploy: `npx wrangler deploy` (see `wrangler.toml`)
- Code is structured in `worker.js`: 1) Page 2) Helpers 3) API routes
- Sessions: 7-day sliding login (refresh-safe), proper Logout button,
  back-button/bfcache guard, session-expired auto return to login
- Security: 5 wrong PINs = 5-minute lock, PIN change ends all old
  sessions for that role, PINs stored only as SHA-256 hashes
