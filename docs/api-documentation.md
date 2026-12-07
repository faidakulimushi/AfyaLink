# API Documentation - AfyaLink

Base URL: `http://localhost:5000/api`

## Authentication

All protected endpoints require: `Authorization: Bearer <token>`

---

## Auth Endpoints

### POST /auth/register
Register a new user.

**Body:**
```json
{
  "fullName": "John Doe",
  "email": "john@example.com",
  "password": "password123"
}
```

Public registration creates a `refugee` account in the active default facility.
The optional `role` field may only be `refugee`; staff accounts must be created
through the authorized staff-management API.

**Response (201):**
```json
{ "success": true, "token": "jwt...", "user": { ... } }
```

---

### POST /auth/login
Login.

**Body:**
```json
{ "email": "john@example.com", "password": "password123" }
```

**Response (200):**
```json
{ "success": true, "token": "jwt...", "user": { ... } }
```

---

### GET /auth/me
Get current user. **[Protected]**

---

### POST /auth/logout
Logout. **[Protected]**

---

## Facility Endpoints

| Method | Endpoint | Description | Roles |
|--------|----------|-------------|-------|
| GET | /facilities | List visible facilities | Super Admin, Facility Admin |
| GET | /facilities/:id | Get facility details | Super Admin, Facility Admin |
| POST | /facilities | Create a facility | Configured Super Admin |
| PUT | /facilities/:id | Update facility details | Super Admin, assigned Facility Admin |
| PATCH | /facilities/:id/status | Activate, suspend, or deactivate | Configured Super Admin |

Facility administrators see and edit only their assigned facility. Facility
status changes are restricted to the configured system administrator.

## Staff Endpoints

| Method | Endpoint | Description | Roles |
|--------|----------|-------------|-------|
| GET | /users | List facility staff | Super Admin, Facility Admin |
| GET | /users/:id | Get staff account | Super Admin, Facility Admin |
| POST | /users | Create a facility staff account | Super Admin, Facility Admin |
| PUT | /users/:id | Update name, role, or active status | Super Admin, Facility Admin |
| DELETE | /users/:id | Deactivate staff account | Super Admin, Facility Admin |
| PUT | /users/profile | Update own profile | Authenticated |

The configured Super Admin must provide `facilityId` when creating staff.
Facility Admin requests are always assigned to their own facility; they cannot
create another Facility Admin or assign users to a different facility. New
staff passwords must contain at least 8 characters. Deactivation is reversible
by an authorized administrator.

## Patients Endpoints [Protected: Facility Staff]

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /patients | Search patients by name/ID; clinical staff can filter by condition and event dates (paginated) |
| POST | /patients | Create patient |
| GET | /patients/:id | Get patient profile and complete medical timeline (Clinical Staff) |
| POST | /patients/:id/visits | Append a dated staff-recorded clinical event (Clinical Staff) |
| GET | /patients/:id/audit | View recent patient access/change audit (System/Facility Admin) |
| PUT | /patients/:id | Update patient |
| DELETE | /patients/:id | Soft-delete patient (Super Admin or Facility Admin) |
| GET | /patients/handover | List patients currently receiving care (Clinical Staff) |
| GET | /patients/handover/staff?patientId=:id | List active clinical staff assigned to the patient's facility |
| POST | /patients/:id/handovers | Record outgoing/incoming staff, shift times, notes, and pending tasks |

**Query params for GET /patients:** `search` (name or exact Mongo patient ID), `condition`, `from`,
`to`, `campLocation`, `page`, `limit`. Condition and treatment-date filters are available only
to clinical staff. Date filters use the clinical event date; older records without an event date
are matched using their original creation date. Date-only values are treated as UTC boundaries;
the frontend sends local-day boundaries as ISO timestamps.

Clinical events record event type/date/time, symptoms, staff-entered diagnosis, optional vitals,
allergies, medical history, tests/results, medication, treatment, follow-up, care status, and
pending tasks. Entries are appended rather than replacing earlier history. Patient detail,
handover, and audit endpoints are facility-scoped; receptionists cannot access clinical records.
Active-care status is based on the latest clinical event marked ongoing or an emergency case
currently marked receiving treatment. Access/change audit entries include new patient views,
visits, handovers, patient updates, emergency updates, and referral updates; historic actions
before audit tracking was added are not reconstructed.

The shift-handover request accepts `incomingStaff`, `shiftStartedAt`, `shiftEndedAt`, `notes`,
and optional `pendingTasks` (an array). The outgoing staff member is taken from the authenticated
account; the incoming member must be active clinical staff at the same facility.

---

## Emergency Endpoints [Protected]

| Method | Endpoint | Description | Roles |
|--------|----------|-------------|-------|
| GET | /emergency | List cases | All |
| POST | /emergency | Create case | All |
| GET | /emergency/:id | Get case | All |
| PATCH | /emergency/:id/status | Update status | Super Admin, Facility Admin, Doctor, Nurse, Healthcare Worker, CHW |
| PATCH | /emergency/:id/assign | Assign to facility staff | Super Admin, Facility Admin, Doctor, Healthcare Worker |

**Query params:** `status`, `priorityLevel`, `page`, `limit`

**Priority Levels:** `critical`, `high`, `medium`, `low`

**Case Statuses:** `reported`, `under_review`, `receiving_treatment`, `referred`, `completed`

---

## Referrals Endpoints [Protected: Facility Staff]

| Method | Endpoint | Description | Roles |
|--------|----------|-------------|-------|
| GET | /referrals | List referrals | Facility Staff |
| POST | /referrals | Create referral | Super Admin, Facility Admin, Doctor, Healthcare Worker |
| GET | /referrals/:id | Get referral | Facility Staff |
| PATCH | /referrals/:id/status | Update status | Super Admin, Facility Admin, Doctor, Healthcare Worker |

---

## Notifications Endpoints [Protected]

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /notifications | Get paginated notifications for the signed-in user, with total and unread counts |
| PATCH | /notifications/:id/read | Mark one owned notification read or unread (`{ "isRead": false }` marks unread) |
| PATCH | /notifications/read-all | Mark all of the signed-in user's notifications as read |
| DELETE | /notifications/:id | Delete one owned notification |
| DELETE | /notifications/read | Clear the signed-in user's read notifications |

---

## Analytics Endpoints [Protected: Staff]

| Method | Endpoint | Description | Roles |
|--------|----------|-------------|-------|
| GET | /analytics/dashboard | Summary stats | Facility Staff |
| GET | /analytics/emergencies | Emergency analytics | Facility Staff |
| GET | /analytics/referrals | Referral analytics | Super Admin, Facility Admin, Doctor, Healthcare Worker |

**Query params for /analytics/emergencies:** `days` (7, 30, 90)

All patient, emergency, referral, analytics, and dashboard queries are
facility-scoped for facility users. The configured Super Admin may provide a
`facilityId` query parameter to view one facility; without it, the Super Admin
views aggregate data across facilities. Facility users cannot override their
assigned scope.

## System Dashboard

| Method | Endpoint | Description | Roles |
|--------|----------|-------------|-------|
| GET | /dashboard/stats | Facility or cross-facility counts and recent reports | Configured Super Admin, Facility Admin |

The configured Super Admin is the only cross-facility administrator.

---

## Error Responses

All errors follow this format:
```json
{ "success": false, "message": "Error description" }
```

| Status | Meaning |
|--------|---------|
| 400 | Validation error / Bad request |
| 401 | Unauthorized / Invalid token |
| 403 | Forbidden / Insufficient role |
| 404 | Resource not found |
| 429 | Too many requests (rate limited) |
| 500 | Internal server error |

## Medical Fundraising and Payments

See [fundraising-payments.md](./fundraising-payments.md) for provider setup,
environment variables, callback configuration, consent workflow, and security
details.

| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/fundraising/campaigns` | Public | List active, verified campaigns and consented details |
| GET | `/fundraising/campaigns/:id` | Public | View one active, verified campaign |
| GET | `/fundraising/payment-methods` | Public | Return only provider methods configured for this deployment |
| POST | `/fundraising/donations` | Authenticated donor | Initiate M-Pesa STK Push or Stripe Checkout; requires an `Idempotency-Key` |
| GET | `/fundraising/donations/me` | Authenticated donor | View the current donor's private contribution history |
| GET | `/fundraising/donations/:reference` | Authenticated donor | Read the donor-owned transaction status |
| POST | `/fundraising/mpesa/callback` | Daraja callback | Query and verify an STK Push result before settlement |
| POST | `/fundraising/stripe/webhook` | Stripe webhook | Verify the raw-body webhook signature before settlement |
| GET | `/fundraising/admin/campaigns` | Facility/System Admin | List campaigns in the administrator's facility scope |
| POST | `/fundraising/admin/campaigns` | Facility/System Admin | Create a consent-recorded draft campaign |
| PATCH | `/fundraising/admin/campaigns/:id/review` | Facility/System Admin | Verify, reject, pause, or close a campaign |
| GET | `/fundraising/admin/donations` | Facility/System Admin | View scoped donation records and successful totals |

The donation request accepts `campaignId`, integer `amountKes`, and `method`.
For `method: "mpesa"`, also provide `phoneNumber`; card payments return a hosted
Stripe Checkout URL. Provider redirects do not mark a payment successful.
