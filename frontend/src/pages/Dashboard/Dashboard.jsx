import { useEffect, useState, useCallback } from 'react';
import {
  MdPeople, MdWarning, MdSwapHoriz, MdCheckCircle,
  MdLocalHospital, MdSupervisorAccount, MdRefresh, MdBusiness,
} from 'react-icons/md';
import StatCard from '../../components/dashboard/StatCard';
import { dashboardService } from '../../services/dashboardService';
import { facilityService } from '../../services/facilityService';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useAuth } from '../../context/AuthContext';
import { ROLE_LABELS } from '../../utils/constants';
import styles from './Dashboard.module.css';

const PRIORITY_COLORS = {
  critical: '#EF4444',
  high: '#F97316',
  medium: '#EAB308',
  low: '#22C55E',
};

const STATUS_LABELS = {
  reported: 'Reported',
  under_review: 'Under Review',
  receiving_treatment: 'Receiving Treatment',
  referred: 'Referred',
  completed: 'Completed',
};

const Dashboard = () => {
  const { user, hasRole } = useAuth();
  const [stats, setStats] = useState(null);
  const [facilities, setFacilities] = useState([]);
  const [selectedFacilityId, setSelectedFacilityId] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const isSuperAdmin = hasRole('super_admin');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = selectedFacilityId === 'all' ? {} : { facilityId: selectedFacilityId };
      const [data, facilityList] = await Promise.all([
        dashboardService.getStats(params),
        isSuperAdmin ? facilityService.getAll() : Promise.resolve([]),
      ]);
      setStats(data);
      if (isSuperAdmin) setFacilities(facilityList);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [selectedFacilityId, isSuperAdmin]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingSpinner fullPage />;

  return (
    <div className={styles.page}>
      <div className={styles.welcomeBanner}>
        <div>
          <h1 className={styles.welcome}>
            Welcome back, {user?.fullName?.split(' ')[0]}
          </h1>
          <p className={styles.role}>
            {ROLE_LABELS[user?.role]}
            {isSuperAdmin && selectedFacilityId === 'all' ? ' · All facilities' : ''}
          </p>
        </div>
        <div className={styles.headerActions}>
          {isSuperAdmin && (
            <label className={styles.facilitySelector}>
              <span>Facility view</span>
              <select
                className="form-control"
                value={selectedFacilityId}
                onChange={(event) => setSelectedFacilityId(event.target.value)}
              >
                <option value="all">All facilities</option>
                {facilities.map((facility) => (
                  <option key={facility._id} value={facility._id}>{facility.name}</option>
                ))}
              </select>
            </label>
          )}
          <button className="btn btn-outline" onClick={load} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem' }}>
            <MdRefresh size={18} /> Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className={styles.errorBanner}>
          <MdWarning size={18} />
          <span>{error}</span>
          <button onClick={load} className={styles.retryBtn}>Retry</button>
        </div>
      )}

      {!hasRole('refugee') && stats && (
        <div className={styles.statsGrid}>
          <StatCard
            title="Facilities"
            value={stats.totalFacilities}
            icon={MdBusiness}
            color="#0891B2"
            subtitle={`${stats.activeFacilities} active`}
          />
          <StatCard
            title="Total Patients"
            value={stats.totalPatients}
            icon={MdPeople}
            color="#2563EB"
          />
          <StatCard
            title="Active Emergencies"
            value={stats.activeEmergencies}
            icon={MdWarning}
            color="#EF4444"
            subtitle={`${stats.criticalEmergencies} critical`}
          />
          <StatCard
            title="Total Referrals"
            value={stats.totalReferrals}
            icon={MdSwapHoriz}
            color="#7C3AED"
            subtitle={`${stats.pendingReferrals} pending`}
          />
          <StatCard
            title="Completed Cases"
            value={stats.completedCases}
            icon={MdCheckCircle}
            color="#22C55E"
          />
          <StatCard
            title="Active Staff"
            value={stats.totalHealthcareWorkers}
            icon={MdLocalHospital}
            color="#EA580C"
            subtitle={`${stats.totalDoctors} doctors · ${stats.totalNurses} nurses`}
          />
          <StatCard
            title="Pharmacists"
            value={stats.totalPharmacists}
            icon={MdSupervisorAccount}
            color="#7C3AED"
          />
          <StatCard
            title="Total Cases"
            value={stats.totalCases}
            icon={MdLocalHospital}
            color="#EA580C"
          />
          <StatCard
            title="System Users"
            value={stats.systemUsers}
            icon={MdSupervisorAccount}
            color="#475569"
          />
        </div>
      )}

      {!hasRole('refugee') && stats && (
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>Recent Emergency Reports</h2>
            <a href="/emergency" className="btn btn-outline" style={{ fontSize: '0.8rem' }}>
              View All
            </a>
          </div>

          {stats.recentReports.length === 0 ? (
            <div className={styles.empty}>
              <MdWarning size={40} color="#CBD5E1" />
              <p>No emergency cases reported yet.</p>
            </div>
          ) : (
            <div className={styles.tableWrapper}>
              <table className={styles.recentTable}>
                <thead>
                  <tr>
                    <th>Patient Name</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Date Reported</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.recentReports.map((report) => (
                    <tr key={report._id}>
                      <td>{report.patientName}</td>
                      <td>
                        <span
                          className={styles.priorityBadge}
                          style={{ background: PRIORITY_COLORS[report.priorityLevel] || '#94A3B8' }}
                        >
                          {report.priorityLevel}
                        </span>
                      </td>
                      <td>
                        <span className={styles.statusBadge}>
                          {STATUS_LABELS[report.status] || report.status}
                        </span>
                      </td>
                      <td>{new Date(report.dateReported).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {hasRole('refugee') && (
        <div className={styles.empty}>
          <MdCheckCircle size={40} color="#22C55E" />
          <p>Your account is active. Contact a health worker to report an emergency.</p>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
