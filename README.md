# AfyaLink - Emergency Healthcare Alert System

**Tagline:** Every Alert Can Save a Life

## Overview

AfyaLink is a web-based healthcare alert and patient tracking platform designed to help refugees access healthcare services faster by enabling emergency reporting, patient prioritization, and real-time communication between healthcare workers and clinics.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite, React Router v6 |
| Backend | Node.js, Express.js |
| Database | MongoDB with Mongoose |
| Authentication | JWT (JSON Web Tokens) |
| Authorization | Role-Based Access Control (RBAC) |
| Charts | Chart.js + React-Chartjs-2 |
| Form Handling | React Hook Form |
| Notifications | React Hot Toast |

## User Roles

| Role | Capabilities |
|------|-------------|
| **Refugee** | Report emergencies, view own reports |
| **Community Health Worker** | Register patients, create/update reports |
| **Doctor / Nurse / Pharmacist / Receptionist / Laboratory Technician** | Facility-scoped clinical and operational access |
| **Facility Administrator** | Manage staff and view data for their assigned facility |
| **System Administrator** | Manage facilities and staff, view cross-facility dashboards |

Facility and staff data are isolated by facility. Public registration creates
refugee accounts only; staff accounts are created by an authorized administrator.

## Quick Start

For Vercel and hosted backend deployment instructions, see
[docs/deployment-vercel.md](./docs/deployment-vercel.md).

### Prerequisites

- Node.js 18+
- MongoDB (local or Atlas)
- npm or yarn

### 1. Clone and setup

```bash
cd afyalink
```

### 2. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your MongoDB URI and JWT secret
npm run migrate:facilities
npm run dev
```

### 3. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

### 4. Access the Application

- Frontend: http://localhost:5173
- Backend API: http://localhost:5000/api
- Health Check: http://localhost:5000/health

### 5. Docker (Optional)

```bash
docker-compose up -d
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/register | Register new user |
| POST | /api/auth/login | Login |
| GET | /api/auth/me | Get current user |
| GET | /api/facilities | List facilities visible to the current administrator |
| POST | /api/facilities | Create a facility (system administrator) |
| GET | /api/users | List facility staff |
| POST | /api/users | Create a facility staff account |
| GET | /api/patients | List all patients |
| POST | /api/patients | Create patient |
| GET | /api/emergency | List emergency cases |
| POST | /api/emergency | Report emergency |
| PATCH | /api/emergency/:id/status | Update case status |
| GET | /api/referrals | List referrals |
| POST | /api/referrals | Create referral |
| GET | /api/notifications | Get notifications |
| GET | /api/analytics/dashboard | Dashboard stats |

## Project Structure

```
afyalink/
├── frontend/          # React + Vite frontend
├── backend/           # Node.js + Express API
├── docs/              # Documentation
├── docker-compose.yml # Docker configuration
└── README.md
```

## Branding

- **Primary Green:** #22C55E — Health, healing, growth, hope
- **Primary Blue:** #2563EB — Trust, professionalism, reliability
- **Alert Red:** #EF4444 — Emergency alerts

## License

MIT
