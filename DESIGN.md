# Design system — proposed baseline

## Direction
Modern clinical workspace: quiet, crisp, efficient and trustworthy. Product UI rather than landing-page decoration. Favor useful tables, a calendar, a queue and focused details over decorative KPI cards. Use generous whitespace where it improves scanning, compact rows where staff need density. No unnecessary gradients, glass effects, nested cards, giant headings or repetitive icon tiles.

## Tokens
| Token | Value |
|---|---|
| Primary | #115E59 |
| Primary hover | #134E4A |
| Main text | #0F172A |
| Secondary text | #475569 |
| Canvas | #F8FAFC |
| Surface | #FFFFFF |
| Border | #DDE5E9 |
| Input boundary | #84949E |
| Success | #166534 |
| Warning | #92400E |
| Danger | #B91C1C |
| In progress | #1D4ED8 |
| Focus | #0D9488 |

Use semantic surface/tint tokens and test contrast rather than using status colors blindly. Always include readable text, not color alone. IBM Plex Sans Arabic preferred, with suitable local fallback; bundle only properly licensed font assets. Body 14–16px, headings 20–28px, tabular numerals for times. Spacing scale 4/8/12/16/24/32; restrained radii 6–10px. Lucide icons with accessible labels; mirror directional icons when appropriate.

## Layout
- Arabic `lang=ar`, `dir=rtl` at root; logical CSS properties. Date/time, phone, IDs and numeric ranges may use isolated LTR spans. Format dates in Cairo timezone.
- Desktop-first staff workspace (1280–1440px target), responsive tablet and usable narrower widths. Right sidebar, top global search, bell, user menu; collapsible nav. Public form mobile-first from 320px.
- Calendar day view: six fixed specialty columns ordered from the right, time axis, clear shift/blocked/background regions, buffers, now line, compact appointment cards and sticky headers. Week view filters by clinic/doctor; month is summary and day navigation. At narrow width allow horizontal scroll and a list/agenda alternative.
- Appointment details via drawer. Primary action follows current status. Clear confirmation of time/duration/doctor changes with before/after and affected dependent stages. Avoid surprise navigation. Never show an action as successful before server commit.
- During drag show ghost, original reservation and target time; accessible valid/invalid label plus visual state. Return to origin on cancel/conflict, explain why and offer alternatives. Keyboard/button reschedule is equivalent; touch via deliberate handle/long press without hijacking scrolling.
- Case detail: chronological visits, planned vs scheduled stages, dependencies, status, next action and outstanding follow-ups. No fabricated completion percentages for open-ended cases.
- Live operations: actual room state separate from booked capacity; current patient, actual elapsed time, next appointment, queue and ready/cleaning controls.
- Forms: Arabic labels, inline validation, error summary where necessary; no placeholder-only labels. Search by phone/name/ID, choose family members explicitly; do not auto-merge.

## Accessibility & interaction
Visible focus, logical tab order, labelled fields, focus trap/restore for dialogs, reduced-motion support, readable status text and keyboard alternatives. Target WCAG 2.2 AA; test contrast and 200% zoom. Use meaningful loading/empty/error/stale/offline states. Polling must not steal focus, reset scroll or overwrite draft edits.

On staff sign-in, the input boundary meets 3:1 contrast against the white surface. The form labels and actions follow Arabic RTL, while username and password values use an isolated LTR direction. The demo notice is visible on the sign-in and staff account states.

## Impeccable workflow
Install from https://github.com/pbakaus/impeccable (`npx impeccable install` from repo root, review and approve hooks if desired). Reload agent; Codex uses `$impeccable init` (consult installed version), then shape core screens before coding; reconcile PRODUCT.md with requirements, document actual tokens in DESIGN.md, run critique/audit/harden/adapt/polish on each surface. Review generated diffs; don't let styling tools modify domain rules. Test rendered pages including RTL, keyboard, mobile and conflicts. No paid feature required; do not enable telemetry or purchase services without approval. Record actual results and limitations; never claim an audit ran if unavailable.
