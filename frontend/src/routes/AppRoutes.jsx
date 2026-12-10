import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import Landing from '../pages/Landing/Landing';
import Login from '../pages/Login/Login';
import Dashboard from '../pages/Dashboard/Dashboard';
import EmergencyReports from '../pages/EmergencyReports/EmergencyReports';
import NewEmergency from '../pages/EmergencyReports/NewEmergency';
import EmergencyDetails from '../pages/EmergencyReports/EmergencyDetails';
import Patients from '../pages/Patients/Patients';
import NewPatient from '../pages/Patients/NewPatient';
import PatientDetails from '../pages/Patients/PatientDetails';
import ShiftHandover from '../pages/Patients/ShiftHandover';
import Referrals from '../pages/Referrals/Referrals';
import NewReferral from '../pages/Referrals/NewReferral';
import ReferralDetails from '../pages/Referrals/ReferralDetails';
import Analytics from '../pages/Analytics/Analytics';
import Profile from '../pages/Profile/Profile';
import Facilities from '../pages/Facilities/Facilities';
import StaffManagement from '../pages/StaffManagement/StaffManagement';
import Campaigns from '../pages/Fundraising/Campaigns';
import CampaignDetails from '../pages/Fundraising/CampaignDetails';
import DonationHistory from '../pages/Fundraising/DonationHistory';
import DonationResult from '../pages/Fundraising/DonationResult';
import FundraisingAdmin from '../pages/Fundraising/FundraisingAdmin';
import { DASHBOARD_ADMIN_EMAIL } from '../utils/constants';

const ALL_ROLES = [
  'refugee',
  'community_health_worker',
  'healthcare_worker',
  'admin',
  'super_admin',
  'facility_admin',
  'doctor',
  'nurse',
  'pharmacist',
  'receptionist',
  'laboratory_technician',
];
const STAFF_ROLES = ALL_ROLES.filter((role) => role !== 'refugee');
const CLINICAL_ROLES = STAFF_ROLES.filter((role) => role !== 'receptionist');
const ADMIN_ROLES = ['super_admin', 'facility_admin'];
const MAIN_ADMIN_EMAILS = DASHBOARD_ADMIN_EMAIL
  ? { super_admin: [DASHBOARD_ADMIN_EMAIL] }
  : {};

const AppRoutes = () => (
  <Routes>
    {/* Public */}
    <Route path="/" element={<Landing />} />
    <Route path="/login" element={<Login />} />
    <Route path="/fundraising" element={<Campaigns />} />
    <Route path="/fundraising/:id" element={<CampaignDetails />} />

    {/* Main administrator and facility administrators */}
    <Route
      element={(
        <ProtectedRoute
          roles={ADMIN_ROLES}
          allowedEmailsByRole={MAIN_ADMIN_EMAILS}
        />
      )}
    >
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/facilities" element={<Facilities />} />
      <Route path="/staff" element={<StaffManagement />} />
      <Route path="/admin/users" element={<StaffManagement />} />
      <Route path="/fundraising/admin" element={<FundraisingAdmin />} />
    </Route>

    {/* Staff analytics */}
    <Route element={<ProtectedRoute roles={STAFF_ROLES} />}>
      <Route path="/analytics" element={<Analytics />} />
    </Route>

    {/* All authenticated roles */}
    <Route element={<ProtectedRoute roles={ALL_ROLES} />}>
      <Route path="/emergency" element={<EmergencyReports />} />
      <Route path="/emergency/new" element={<NewEmergency />} />
      <Route path="/emergency/:id" element={<EmergencyDetails />} />
      <Route path="/profile" element={<Profile />} />
      <Route path="/fundraising/history" element={<DonationHistory />} />
      <Route path="/fundraising/payment-result" element={<DonationResult />} />
    </Route>

    {/* Facility staff */}
    <Route element={<ProtectedRoute roles={STAFF_ROLES} />}>
      <Route path="/patients" element={<Patients />} />
      <Route path="/patients/new" element={<NewPatient />} />
      <Route path="/referrals" element={<Referrals />} />
      <Route path="/referrals/new" element={<NewReferral />} />
      <Route path="/referrals/:id" element={<ReferralDetails />} />
    </Route>

    {/* Patient medical records and handovers are restricted to clinical staff */}
    <Route element={<ProtectedRoute roles={CLINICAL_ROLES} />}>
      <Route path="/patients/:id" element={<PatientDetails />} />
      <Route path="/shift-handover" element={<ShiftHandover />} />
    </Route>

    {/* 404 → landing */}
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
);

export default AppRoutes;
