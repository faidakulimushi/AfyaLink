# System Architecture - AfyaLink

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    CLIENT (Browser)                       │
│  React 18 + Vite + React Router + Chart.js               │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌────────────┐ │
│  │  Login   │ │Dashboard │ │Emergency │ │ Analytics  │ │
│  └──────────┘ └──────────┘ └──────────┘ └────────────┘ │
│         ↕ Axios HTTP (JWT Bearer Token)                   │
└─────────────────────────────────────────────────────────┘
                         │
                         ↓ HTTPS
┌─────────────────────────────────────────────────────────┐
│                 API SERVER (Node.js + Express)            │
│                                                          │
│  ┌──────────┐  ┌────────────┐  ┌──────────────────────┐│
│  │  Helmet  │  │ Rate Limit │  │ CORS (origin-locked) ││
│  └──────────┘  └────────────┘  └──────────────────────┘│
│                                                          │
│  ┌────────────────────────────────────────────────────┐ │
│  │                  Express Router                     │ │
│  │  /api/auth  /api/facilities  /api/users             │ │
│  │  /api/patients  /api/emergency  /api/referrals      │ │
│  │  /api/notifications  /api/analytics  /api/dashboard │ │
│  └────────────────────────────────────────────────────┘ │
│                                                          │
│  ┌──────────┐  ┌──────────────┐  ┌──────────────────┐  │
│  │JWT Auth  │  │  Role Check  │  │ Facility Scope   │  │
│  │Middleware│  │  Middleware  │  │ Middleware       │  │
│  └──────────┘  └──────────────┘  └──────────────────┘  │
│                                                          │
│  ┌────────────────────────────────────────────────────┐ │
│  │                  Controllers                        │ │
│  │  Auth | Facility | User | Patient | Emergency      │ │
│  │  Referral | Notification | Analytics | Dashboard   │ │
│  └────────────────────────────────────────────────────┘ │
│                         │                               │
│  ┌────────────────────────────────────────────────────┐ │
│  │               Mongoose ODM (Models)                 │ │
│  │  Facility | User | Patient | EmergencyCase          │ │
│  │  Referral | Notification                            │ │
│  └────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────┘
                         │
                         ↓
┌─────────────────────────────────────────────────────────┐
│                    MongoDB Database                       │
│  Collections: facilities | users | patients              │
│               emergencycases | referrals | notifications │
└─────────────────────────────────────────────────────────┘
```

## Security Layers

1. **HTTPS** — All production traffic encrypted
2. **Helmet** — Secure HTTP headers
3. **CORS** — Origin-locked to frontend URL
4. **Rate Limiting** — 200 req/15min general, 20 req/15min auth
5. **JWT Authentication** — Stateless token verification
6. **Role-Based Authorization** — Super administrator, facility administrator, and facility staff permissions
7. **Facility Scope** — facility-owned records are filtered by the authenticated user's facility
8. **Input Validation** — express-validator and Mongoose schema validation
9. **Password Hashing** — bcrypt with 12 salt rounds
10. **Mongoose Validation** — Schema validation at the persistence layer

The configured system-administrator email is the only account granted
cross-facility administration. Facility administrators are restricted to their
assigned, active facility. Public registration creates refugee accounts only.

## Frontend Architecture

```
src/
├── context/      # React Context (Auth, Notifications)
├── hooks/        # Reusable custom hooks
├── services/     # Axios API service layer
├── routes/       # Protected routing (ProtectedRoute + AppRoutes)
├── components/   # Reusable UI components
│   ├── common/       # Layout, Sidebar, Navbar, Spinner
│   ├── dashboard/    # StatCard
│   ├── emergency/    # EmergencyCard
│   ├── patients/     # ReferralCard
│   └── notifications/ # NotificationItem
└── pages/        # Full page components (Login, Dashboard, etc.)
```

## Data Flow: Emergency Reporting

```
Refugee → Report Emergency Form
    ↓ POST /api/emergency
Backend: Verify patient and active facility, create EmergencyCase
    ↓
NotificationService: Notify only the relevant active staff or donor
    ↓ Notification.insertMany()
Relevant users receive in-app notifications
    ↓ Notification bell (20s polling and refresh on focus)
HW updates status → Patient receives treatment
```
