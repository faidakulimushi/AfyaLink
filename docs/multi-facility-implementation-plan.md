# AfyaLink Multi-Facility Implementation Plan

## Architecture and data-model review

AfyaLink currently runs as a React 18/Vite single-page application calling a
Node.js/Express REST API. The API uses JWT authentication, role checks, Mongoose
models, and one shared MongoDB database. Existing operational entities are
`User`, `Patient`, `EmergencyCase`, `Referral`, and `Notification`.

The original data model had no facility boundary, so authenticated staff could
query shared collections without a tenant filter. Public registration also
accepted a role from the request body. Those gaps are addressed in Phase 1:

- A `Facility` owns users and facility records through `facilityId`.
- A configured system administrator can manage facilities and view aggregate
  data; facility administrators and staff are constrained to their active
  assigned facility.
- Public registration creates refugee accounts only.
- Patient, emergency, referral, and notification records require a facility.
- Emergency notifications are sent to responders in the relevant facility.

The implementation uses a shared database with application-enforced facility
scoping rather than a database or collection per facility. This keeps the
existing deployment model and records intact while establishing a consistent
tenant key. Cross-facility referral access is intentionally not enabled yet:
`Referral.destinationFacility` remains a string and must be replaced with a
reviewed facility reference and explicit receiving-facility permissions before
that workflow is exposed.

The initial facility is **AfyaLink Main Facility**, a clinic in Nairobi, Kenya.
The existing patient was assigned to it. The idempotent migration was run and
rerun; current collection counts remain 2 users, 1 patient, 0 emergency cases,
0 referrals, and 0 notifications, with 1 facility.

## Phase 1 — Facility and staff foundation (complete)

### Delivered

- Facility model, indexes, initial-facility migration, and facility API.
- Super-admin, facility-admin, and clinical/operational role support.
- Facility scoping and active-facility checks on patient, emergency, referral,
  notification, dashboard, analytics, and staff endpoints.
- Safe public registration and facility-aware staff creation and deactivation.
- Facility management, staff management, and facility-selectable super-admin
  dashboard screens.
- Existing records preserved and associated with the initial facility where
  they had no facility assignment.

### Acceptance evidence

- Main administrator login and dashboard API return HTTP 200.
- New staff can be created and sign in; public attempts to register staff roles
  are rejected.
- Facility staff can read their facility's data but receive HTTP 403 when
  requesting a different facility.
- Facility administrators see only their own facility; clinicians cannot access
  the administrator dashboard.
- The migration can be rerun without changing already-assigned records.

## Remaining phases

| Phase | Scope and deliverables | Completion checks |
|---|---|---|
| 2. Patient care records | Define patient identifiers, consent/privacy fields, clinical encounters, and care history; add facility-scoped APIs and staff screens; migrate without overwriting existing patient data. | Validate patient-to-encounter ownership, role access, required consent behavior, and cross-facility denial. |
| 3. Emergency operations | Formalize case transitions, triage and assignment rules, escalation history, response-time capture, and notification delivery/retry behavior. | Test allowed and rejected transitions, assignment to active staff in the same facility, notification audience, and no-data analytics states. |
| 4. Inter-facility referrals | Replace the referral destination string with a facility reference; define sender/receiver visibility, acceptance and completion transitions, and minimum shared patient data. | Verify source and destination users see only authorized referral data; test cancellation, duplicate actions, and unavailable facilities. |
| 5. Remaining clinical/operational modules | Implement the additional modules named in the complete product requirements (for example appointments, laboratory, pharmacy, or inventory) as separate facility-owned models, APIs, screens, and role policies. | Each module must enforce facility scoping, document lifecycle rules, and include targeted API and UI tests before release. |
| 6. Analytics and reporting | Expand dashboards from persisted operational data; add facility/group filters, date ranges, export formats, and meaningful empty states. Avoid placeholder or success-shaped metrics. | Reconcile aggregates against source records and verify filters, empty periods, and facility isolation. |
| 7. Production hardening | Add an audit trail for access and sensitive changes, operational backup/restore procedures, secret/configuration checks, observability, and end-to-end regression coverage. | Restore a backup in a non-production environment; run role/tenant regression tests and deployment smoke tests. |

## Cross-phase implementation rules

1. Every facility-owned model must carry a required `facilityId`; every
   controller query and mutation must enforce the authenticated user's scope.
2. Cross-facility access must be an explicit, audited workflow, not a bypass of
   the facility-scope middleware.
3. Use additive, idempotent migrations. Preserve existing patient and user
   documents; validate counts and representative relationships before and after
   each migration.
4. Keep role assignment server-controlled. Public registration must never
   create staff or administrator roles.
5. Add focused tests for authorization, tenant isolation, lifecycle transitions,
   and empty-data behavior as each phase is implemented.
