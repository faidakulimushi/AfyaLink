# Project Overview - AfyaLink

## Problem Statement

Refugee camps face critical healthcare challenges:
- Delayed emergency response due to communication gaps
- No centralized patient tracking system
- Healthcare workers lack real-time situational awareness
- Preventable deaths from delayed medical attention

## Solution

AfyaLink provides a web-based, multi-facility platform that:
1. **Enables rapid emergency reporting** by refugees and community health workers
2. **Automatically alerts healthcare workers** with priority-based notifications
3. **Tracks patient journeys** from first report through treatment and referral
4. **Separates facility data** while allowing a configured system administrator to oversee all facilities
5. **Provides facility-aware analytics** for operational visibility and reporting

## Core Modules

### 1. Authentication & Authorization
- JWT-based stateless authentication
- Roles: System Administrator, Facility Administrator, Doctor, Nurse, Pharmacist, Receptionist, Laboratory Technician, Community Health Worker, Healthcare Worker, Refugee
- Role-based access and facility-level data isolation
- Public registration creates refugee accounts only; administrators create staff

### 2. Emergency Reporting
- Authenticated users can report an emergency for a patient in their facility
- Priority classification: Critical, High, Medium, Low
- Auto-notification to active responders in the same facility and the system administrator

### 3. Patient Management
- Patient registry with demographics
- Search by name and camp location
- Linked to emergency cases and referrals

### 4. Alert Management
- Real-time notification system
- Priority-based color coding
- Status lifecycle: Reported → Under Review → Receiving Treatment → Referred → Completed

### 5. Referral Management
- Healthcare workers create referrals with destination facility
- Status tracking: Pending → Accepted → Completed/Cancelled
- Linked to emergency cases and patients

### 6. Dashboard & Analytics
- Facility-scoped summary statistics for quick situational awareness
- System administrator can select one facility or view aggregate counts
- Charts: priority distribution, case trends, referral statistics
- Configurable time range (7, 30, 90 days)

### 7. Facility & Staff Administration
- Maintain facility profile, status, and administrator
- Create and manage facility staff accounts
- Restrict facility administrators and staff to their assigned active facility
- Preserve legacy records through an idempotent facility migration

## Success Metrics

- Reduction in emergency response time
- Faster patient prioritization
- Improved referral tracking and completion rates
- Better healthcare reporting and analytics
- Reduced preventable healthcare delays
