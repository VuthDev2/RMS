# Low-digital-literacy UX — designing so the app teaches the landlord

Context: many Cambodian room landlords kept paper books, collect cash, and use a phone
socially (Telegram/Facebook) but not spreadsheets. The UI must assume zero training:
if a screen needs a manual, the screen is wrong.

## Audit findings (Dec 2026, dashboard area)

Already good:
- Meters page has a 3-step Khmer guide; dashboard has task cards ("invoices still
  unpaid", "repairs waiting") and monthly shortcut tiles with descriptions.
- Rooms table has a teaching empty state ("Add your first room…").
- Khmer-first i18n throughout; money shown in both $ and ៛.

Gaps found:
1. **No ordered "what do I do today" path.** Tiles exist but in no sequence; a new
   landlord doesn't know meters come before invoices before payments.
2. **Jargon without explanation.** "Outstanding", "Net cash flow" (លំហូរសាច់ប្រាក់សុទ្ធ),
   "Occupancy" — no plain-word gloss or ? help anywhere.
3. **Small touch targets.** Sidebar items are text-xs/py-2; header buttons h-9 text-xs —
   hard for older users on phones, and for anyone tapping one-handed.
4. **No completion state.** Nothing says "you're done this month" — landlords re-check
   nervously or double-enter meters.
5. **Action language is abstract.** "Register Tenant", "Record Meters" don't say what
   happens next or that it's safe to retry (billing is idempotent, but UI never says so).

## Principles (applied in this pass, reusable everywhere)

1. **Number the job, one job per screen.** Monthly rhythm as steps 1→4 with checkmarks:
   rooms+tenants ready → read meters → make bills → collect money. Progress is derived
   from real data, never a stored flag.
2. **Plain Khmer first, jargon second — with a ?.** Every technical term keeps its short
   label but gains a one-line plain explanation via `HelpTip` (tap/click, works on touch —
   not hover-only tooltips). Examples: Outstanding = "money tenants still owe you this
   month"; Net cash flow = "money in minus money spent".
3. **44px minimum touch targets for primary actions** on touch-first screens (header
   buttons, sidebar rows). Dense data tables may stay compact; actions may not.
4. **Say what happens next, and that retrying is safe.** Buttons name the outcome
   ("បង្កើតវិក្កយបត្រខែនេះ" / "Create this month's bills"); destructive/money confirms
   state the consequence in one plain sentence before acting.
5. **Done is a state, celebrate it.** When all 4 monthly steps are complete the guide
   shows a calm "finished for this month" state instead of empty space.
6. **Empty states teach the first action** (already the pattern for rooms; copy it).

## Components added

- `components/dashboard/help-tip.tsx`
  - `HelpTip` — accessible ? button (44px hit area) toggling a plain-language panel;
    keyboard-focusable, closes on Escape/second tap; no hover-only behaviour.
  - `Glossary` — a term + plain explanation pair for KPI/label rows.
  - `StepGuide` — numbered steps with done/active/todo states, each step a link;
    used for the monthly rhythm. Purely presentational: callers pass derived status.

## Applied in this pass

- Dashboard: **"ការងារប្រចាំខែ — Monthly jobs, step by step"** guide under the header,
  status derived from live summary data (rooms exist, bills exist, all paid);
  header action buttons raised to h-11 text-sm; KPI cards for Outstanding and
  Net cash flow gain plain-word help.
- Sidebar: nav rows enlarged (py-2.5, larger text) on desktop + mobile drawer.

## Deferred (deliberately not in this pass)

- Full wizard conversion of move-out / check-in (multi-step modal already exists for
  move-out; a guided wizard is a larger UI pass — see landlord-workflow-design.md).
- Khmer voice/video walkthroughs and a Telegram onboarding bot.
- HelpTip rollout to settings forms (tariff modes, deposit guidance) — next slice.
- Font-size setting ("big text mode") — needs a design pass on density trade-offs.
