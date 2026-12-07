# Database Design - AfyaLink

## Database: MongoDB (NoSQL)

## Collections

### facilities
```json
{
  "_id": "ObjectId",
  "name": "String (required)",
  "code": "String (required, unique, uppercase)",
  "type": "Enum: pharmacy | clinic | hospital | medical_centre | other",
  "location": "String (required)",
  "physicalAddress": "String",
  "contactNumber": "String",
  "email": "String",
  "administrator": "ObjectId → users",
  "status": "Enum: active | suspended | deactivated",
  "isDefault": "Boolean (at most one default facility)",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

**Indexes:** Unique `code`; at most one facility with `isDefault: true`; `{ status, name }`

### users
```json
{
  "_id": "ObjectId",
  "fullName": "String (required)",
  "email": "String (required, unique)",
  "password": "String (hashed, bcrypt)",
  "role": "Enum: super_admin | facility_admin | doctor | nurse | pharmacist | receptionist | laboratory_technician | refugee | community_health_worker | healthcare_worker | admin",
  "facilityId": "ObjectId → facilities (required for facility users; null for super_admin)",
  "isActive": "Boolean (default: true)",
  "lastLogin": "Date",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

**Indexes:** `{ facilityId, role, isActive }`

### patients
```json
{
  "_id": "ObjectId",
  "facilityId": "ObjectId → facilities (required)",
  "fullName": "String (required)",
  "age": "Number (0-150)",
  "gender": "Enum: male | female | other",
  "phone": "String",
  "campLocation": "String (required)",
  "registeredBy": "ObjectId → users",
  "isActive": "Boolean (default: true)",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

**Indexes:** Text index on `fullName`, `campLocation`; `{ facilityId, createdAt: -1 }`

### clinicalvisits
```json
{
  "_id": "ObjectId",
  "facilityId": "ObjectId → facilities (required)",
  "patient": "ObjectId → patients (required)",
  "recordedBy": "ObjectId → users (required)",
  "eventType": "Enum: clinical_visit | diagnosis | treatment | medication | medical_review | lab_result | admission | discharge | staff_note",
  "occurredAt": "Date/time of the documented event",
  "careStatus": "Enum: ongoing | completed",
  "symptoms": "String (required)",
  "diagnosis": "String (staff-entered)",
  "vitals": {
    "temperatureC": "Number",
    "bloodPressureSystolic": "Number",
    "bloodPressureDiastolic": "Number",
    "heartRateBpm": "Number",
    "respiratoryRate": "Number",
    "oxygenSaturationPercent": "Number",
    "weightKg": "Number"
  },
  "allergies": "String",
  "medicalHistory": "String",
  "testsAndResults": "String",
  "medication": "String",
  "treatment": "String",
  "followUpPlan": "String",
  "pendingTasks": "Array of staff-entered task strings",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

**Indexes:** `{ facilityId, patient, occurredAt: -1, createdAt: -1 }`, `{ facilityId, eventType, occurredAt: -1 }`

### shifthandovers
```json
{
  "_id": "ObjectId",
  "facilityId": "ObjectId → facilities (required)",
  "patient": "ObjectId → patients (required)",
  "outgoingStaff": "ObjectId → users (required)",
  "incomingStaff": "ObjectId → users (required, active clinical staff at same facility)",
  "shiftStartedAt": "Date",
  "shiftEndedAt": "Date",
  "handedOverAt": "Date",
  "notes": "String (required)",
  "pendingTasks": "Array of staff-entered task strings",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

**Indexes:** `{ facilityId, patient, handedOverAt: -1 }`, `{ incomingStaff, handedOverAt: -1 }`

### patientaccessaudits
```json
{
  "_id": "ObjectId",
  "facilityId": "ObjectId → facilities (required)",
  "patient": "ObjectId → patients (required)",
  "performedBy": "ObjectId → users (required)",
  "action": "Enum describing a record view or change",
  "resourceId": "ObjectId of the affected patient, visit, handover, emergency, or referral",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

**Indexes:** `{ facilityId, patient, createdAt: -1 }`, `{ performedBy, createdAt: -1 }`

### emergencycases
```json
{
  "_id": "ObjectId",
  "facilityId": "ObjectId → facilities (required)",
  "patient": "ObjectId → patients (required)",
  "symptoms": "String (required)",
  "priorityLevel": "Enum: critical | high | medium | low",
  "status": "Enum: reported | under_review | receiving_treatment | referred | completed",
  "location": "String",
  "notes": "String",
  "reportedBy": "ObjectId → users",
  "assignedTo": "ObjectId → users",
  "reportedAt": "Date",
  "resolvedAt": "Date",
  "responseTime": "Number (minutes)",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

**Indexes:** `{ status, priorityLevel }`, `{ reportedAt: -1 }`, `{ facilityId, reportedAt: -1 }`

### referrals
```json
{
  "_id": "ObjectId",
  "facilityId": "ObjectId → facilities (required)",
  "patient": "ObjectId → patients (required)",
  "emergencyCase": "ObjectId → emergencycases",
  "destinationFacility": "String (required)",
  "referralDate": "Date (required)",
  "status": "Enum: pending | accepted | completed | cancelled",
  "reason": "String",
  "notes": "String",
  "createdBy": "ObjectId → users",
  "completedAt": "Date",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

**Indexes:** `{ status }`, `{ referralDate: -1 }`, `{ facilityId, referralDate: -1 }`

### notifications
```json
{
  "_id": "ObjectId",
  "facilityId": "ObjectId → facilities (required)",
  "recipient": "ObjectId → users (required)",
  "message": "String (required)",
  "type": "Enum: emergency | referral | status_update | general | patient_registration | medical_update | donation | payment_success | payment_failed | handover | medical_alert",
  "isRead": "Boolean (default: false)",
  "relatedId": "ObjectId",
  "relatedModel": "Enum: EmergencyCase | Referral | Patient | ShiftHandover | FundraisingCampaign | Donation",
  "createdAt": "Date"
}
```

**Indexes:** `{ recipient, isRead }`, `{ facilityId, recipient, createdAt: -1 }`, `{ createdAt: -1 }`

## Relationships

```
users ─── registers ──→ patients
users ─── reports ───→ emergencycases
users ─── assigned ──→ emergencycases
patients ─── has ──→ emergencycases
patients ─── has ──→ clinicalvisits
patients ─── has ──→ shifthandovers
patients ─── access/change history ──→ patientaccessaudits
patients ─── has ──→ referrals
emergencycases ─── linked ──→ referrals
users ─── receives ──→ notifications
facilities ─── owns ──→ users, patients, clinicalvisits, emergencycases, referrals, notifications
facilities ─── administered by ──→ users (facility_admin)
patients ─── fundraising campaigns ──→ fundraisingcampaigns
fundraisingcampaigns ─── receives ──→ donations
users ─── makes ──→ donations
```

`super_admin` accounts are system-wide and are not assigned a facility.
Facility-owned records require a `facilityId`; API handlers apply the
authenticated user's facility scope before reading or mutating those records.
Cross-facility access is reserved for the configured system administrator.

The current `referrals.destinationFacility` is a string for compatibility.
Cross-facility referral acceptance should introduce a reviewed destination
facility reference and explicit access rules before enabling receiving-facility
staff to access the referral.

## Security Considerations

- Passwords hashed with bcrypt (salt rounds: 12)
- Sensitive fields excluded from query results with `select: false`
- ObjectId validation on all ID fields
- Input sanitization via express-validator

## Fundraising and payment collections

### FundraisingCampaign

Stores the patient/facility association, campaign title and goal, administrator
verification state, active/draft/paused/closed state, and consent record. Consent
is separately scoped to the campaign title, patient's name, medical condition,
and story. Public campaign responses include only fields whose corresponding
consent scope is true. Each scope defaults to false, keeping the patient's
identity and medical story private unless explicit consent is recorded.
The patient and fundraising request must both be verified before activation.

### Donation

Stores a unique transaction reference, donor account, campaign/facility, whole-KES
amount, payment method (`mpesa` or `stripe`), provider transaction identifier,
and pending/successful/failed status. Donor/idempotency-key pairs and provider
transaction identifiers are unique. Successful totals are aggregated from
successful donation records rather than maintained as a separately mutable
counter, preventing duplicate callbacks from increasing totals twice.

M-Pesa phone numbers are not persisted in clear text. A keyed HMAC is retained
temporarily for provider callback matching; provider PINs and card details are
never stored by AfyaLink. Stripe Checkout session URLs and provider identifiers
are kept on the private donation record and are not included in public campaign
responses.
