# Acceptance checklist — initially NOT RUN

Local ready requires A01–A19 and applicable quality checks. Online client UAT additionally requires A20–A24. Critical/high defects must be resolved or release withheld; other known limitations disclosed. Do not tick until verified.

- [ ] A01 Fresh checkout setup creates local SQLite and valid synthetic seed; restart preserves edits; no JSON data files.
- [ ] A02 Admin/reception login, logout and permissions enforced server-side.
- [ ] A03 Six fixed rooms, multiple doctors/shifts, editable settings/service durations.
- [ ] A04 Search/register patient, distinguish relatives sharing number; no unsafe auto-merge.
- [ ] A05 Mobile public form creates pending ticket; staff sees within target polling interval under normal connectivity.
- [ ] A06 Accept atomically creates canonical confirmed booking and case linkage; reject/edit/contact work; duplicate acceptance safe.
- [ ] A07 Earliest slot correctly respects specialty, doctor, room, patient, shift, blocks and buffer; no wrong-specialty fallback.
- [ ] A08 Concurrent competing writes via independent connections: one wins, other conflicts, no orphan records.
- [ ] A09 Calendar day/week/month, click/drag-create, valid drag, cross-day, resize and doctor reassignment.
- [ ] A10 Invalid drag (wrong specialty/buffer/overlap/closed) blocked; concurrent stale change restores canonical state.
- [ ] A11 Calendar confirmation, keyboard/touch alternatives, undo with validation, audited changes.
- [ ] A12 Phone and walk-in booking; queue, check-in, call/start/complete/no-show/cancel; no displacement.
- [ ] A13 Actual room occupancy, manual preparation/ready confirmation; overrun alert prevents concurrent start.
- [ ] A14 Doctor-directed internal transfer retains same patient/case; visits/stages and dependencies preserved.
- [ ] A15 Follow-up date derived from entered interval, no premature booking; case cannot close with unresolved required work.
- [ ] A16 WhatsApp ticket accurate, URL encoded, manually opened for authorized test contact; no delivery claim/API.
- [ ] A17 Notifications persist, update across tabs, reconnect safely; stale/error states visible.
- [ ] A18 Admin changes/audit/reset guard, backup/restore tested on isolated DB.
- [ ] A19 RTL, responsiveness, keyboard, focus, contrast, loading/error states; lint/typecheck/build/unit/integration/E2E and actual Impeccable review recorded.
- [ ] A20 Vercel eligible plan and authorized environment; remote migrations and seed applied once; no filesystem DB.
- [ ] A21 Remote Turso transaction/trigger/concurrency parity and rollback demonstrated.
- [ ] A22 Client-accessible HTTPS link, staff auth and separate patient form; cross-device request workflow.
- [ ] A23 Data survives redeploy, remote DB never silently resets; isolated preview/test credentials and protected reset.
- [ ] A24 No real patient data; deploy URL, instructions, test evidence, known limitations and client UAT script delivered.
