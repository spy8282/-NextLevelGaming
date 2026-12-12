# Architecture Index

This index is not the full contract. Do not implement from this file alone; follow the artifact paths below.

## Implementation Guide

### Global artifacts

- `unit_graph.yaml`: route-level unit boundaries, dependencies, and frozen frontend API signatures.
- `wire_contracts.yaml`: preserve existing REST paths, request shapes, response shapes, auth, and errors.
- `shared_modules.yaml`: preserve app-shell and auth-session behavior while extracting reusable UI.
- `cross_unit_state.yaml`: preserve the `nextlevel-auth` local-storage JWT session and role behavior.
- `project-structure.md`, `tech-stack.md`, `data-model.md`: existing structure and data evidence; no redesign of backend schema.

### Unit: authentication

- Must read `units/authentication/behavior.yaml`, `bindings.yaml`, and `unit_decomposition.yaml`.
- Filter `wire_contracts.yaml` for `unit: authentication` and preserve login/register outcomes.
- Completion evidence: login, register, validation, timeout, and role redirect behavior remain functional.

### Unit: customer-booking

- Must read `units/customer-booking/behavior.yaml`, `bindings.yaml`, and `unit_decomposition.yaml`.
- Filter `wire_contracts.yaml` for `unit: customer-booking`; preserve availability, one-hour slot, overlap, and booking contracts.
- Completion evidence: real API availability, booking creation, price display, and booking history remain functional on mobile and desktop.

### Unit: admin-operations

- Must read `units/admin-operations/behavior.yaml`, `bindings.yaml`, and `unit_decomposition.yaml`.
- Filter `wire_contracts.yaml` for `unit: admin-operations`; do not add unsupported backend features as real data.
- Completion evidence: real revenue, bookings, pricing, operating hours, cancel, delete, refresh, and Admin-role protection remain functional.

## Proposed design sequence

1. Establish global design tokens, typography, layout, focus states, and reduced-motion rules.
2. Extract shared shell/navigation, button, card, badge, loader, toast, empty-state, and page-header primitives.
3. Redesign authentication with a split visual layout while preserving API and redirects.
4. Redesign customer booking into hero, screen cards, availability/slot picker, summary, and booking history sections.
5. Redesign admin into sidebar/topbar, KPI cards, responsive booking table/list, pricing, and hours panels.
6. Add only backend-supported empty states for future tournaments/reports; do not fabricate production data.
7. Build, run route/API smoke checks, and verify responsive behavior.
