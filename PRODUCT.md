# Dental Center — Product context

<!-- impeccable:product-schema 1 -->

**Version:** 1.0 functional online demo • **Audience:** Egyptian dental-center reception staff, administrators and a prospective client • **Language:** Arabic RTL, English identifiers in code • **Timezone:** Africa/Cairo.

## Platform

web

## Stack

React, TypeScript and Vite for the web app, with a Fastify API and Prisma for database access. The hosted demo targets Vercel.

## Purpose
One central reception operates six fixed-specialty rooms in one branch. Reduce manual entry, prevent schedule conflicts, track actual room occupancy, and keep a patient's multi-specialty journey together as one treatment case. The external booking form creates a pending request, not a confirmed appointment. The receptionist remains responsible for operational actions and records doctor-directed decisions; no clinical decision-making by software.

## Users and primary jobs
- Reception: search/register patient, accept or edit requests, find slots, schedule and reschedule, manage arrival/queue/room readiness, add stages and follow-ups, prepare WhatsApp confirmation.
- Admin: all reception tasks plus staff accounts, doctors, shifts, services, exceptions, settings, audit and controlled demo reset.
- Patient: mobile-friendly request form, no account and no access to internal records.
- Doctors: no login or separate dashboard in V1.

## Experience priorities
A fast, calm, data-dense workspace rather than a marketing dashboard; Arabic-first layout, six-room day calendar as the center of daily work, keyboard-accessible drag alternatives, clear status text, visible conflict reasons and minimal repeated entry. Public form is mobile-first. No clinical data beyond the minimum operational description and doctor-directed instructions. Always display demo/fictitious-data notices.

## Constraints
Local SQLite; hosted Turso/libSQL (SQLite-compatible) for durable Vercel demo; no JSON data store or JSON seed files, no Supabase or paid calendar dependency. Seed directly with TypeScript. Same domain logic and API in both environments. Near-real-time polling, not persistent WebSocket infrastructure. Manual WhatsApp via wa.me, no WhatsApp API. No billing, stock, prescriptions, clinical charting, diagnostics, insurance, multi-branch or native app.

## Accessibility & Inclusion

- Target WCAG 2.2 AA. Verify contrast, visible focus, logical tab order, labeled fields, reduced-motion support and usability at 200% zoom. Use readable text for statuses and conflicts alongside visual cues.
- Support keyboard and touch for key workflows, including calendar creation, rescheduling and resizing. Keep the public request form usable at 320 CSS pixels.

See docs/PRD.md, docs/BUSINESS_RULES.md and docs/ACCEPTANCE_CRITERIA.md for binding details. DESIGN.md is the proposed design baseline; validate it with Impeccable before implementation.
