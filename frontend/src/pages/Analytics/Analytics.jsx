import { useState, useEffect } from 'react';
import {
  Chart as ChartJS,
  ArcElement,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  LineElement,
  PointElement,
} from 'chart.js';
import { Pie, Bar, Line } from 'react-chartjs-2';
import { Link } from 'react-router-dom';
import { analyticsService } from '../../services/analyticsService';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import StatCard from '../../components/dashboard/StatCard';
import { MdWarning, MdPeople, MdSwapHoriz, MdCheckCircle } from 'react-icons/md';
import styles from './Analytics.module.css';

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend, LineElement, PointElement);

const PRIORITY_COLORS = {
  critical: '#DC2626',
  high: '#EA580C',
  medium: '#CA8A04',
  low: '#16A34A',
};

const Analytics = () => {
  const [dashboard, setDashboard] = useState(null);
  const [emergency, setEmergency] = useState(null);
  const [referrals, setReferrals] = useState(null);
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState(30);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [d, e, r] = await Promise.all([
          analyticsService.getDashboardStats(),
          analyticsService.getEmergencyAnalytics({ days }),
          analyticsService.getReferralAnalytics(),
        ]);
        setDashboard(d);
        setEmergency(e);
        setReferrals(r);
      } catch {
        // handled via toast
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [days]);

  if (loading) return <LoadingSpinner fullPage />;

  const priorityChartData = emergency?.byPriority
    ? {
        labels: emergency.byPriority.map((b) => b._id?.toUpperCase()),
        datasets: [{
          data: emergency.byPriority.map((b) => b.count),
          backgroundColor: emergency.byPriority.map((b) => PRIORITY_COLORS[b._id] || '#94A3B8'),
          borderWidth: 0,
        }],
      }
    : null;

  const dailyChartData = emergency?.dailyCases
    ? {
        labels: emergency.dailyCases.map((d) => d._id),
        datasets: [{
          label: 'Emergency Cases',
          data: emergency.dailyCases.map((d) => d.count),
          borderColor: '#2563EB',
          backgroundColor: 'rgba(37,99,235,0.08)',
          fill: true,
          tension: 0.4,
          pointRadius: 4,
          pointBackgroundColor: '#2563EB',
        }],
      }
    : null;

  const referralStatusData = referrals?.byStatus
    ? {
        labels: referrals.byStatus.map((s) => s._id?.charAt(0).toUpperCase() + s._id?.slice(1)),
        datasets: [{
          label: 'Referrals',
          data: referrals.byStatus.map((s) => s.count),
          backgroundColor: ['#FEF9C3', '#DBEAFE', '#DCFCE7', '#FEE2E2'],
          borderColor: ['#CA8A04', '#2563EB', '#16A34A', '#DC2626'],
          borderWidth: 2,
        }],
      }
    : null;

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.title}>Analytics & Reports</h1>
        <select
          className="form-control"
          style={{ width: 'auto' }}
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
        >
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
        </select>
      </div>

      {dashboard && (
        <div className={styles.statsGrid}>
          <StatCard title="Total Patients" value={dashboard.totalPatients} icon={MdPeople} color="#2563EB" />
          <StatCard title="Active Emergencies" value={dashboard.activeCases} icon={MdWarning} color="#EF4444" />
          <StatCard title="Total Referrals" value={dashboard.totalReferrals} icon={MdSwapHoriz} color="#7C3AED" />
          <StatCard title="Completed Cases" value={dashboard.completedCases} icon={MdCheckCircle} color="#22C55E" />
        </div>
      )}

      <div className={styles.chartsGrid}>
        {priorityChartData && (
          <div className={styles.chartCard}>
            <h3 className={styles.chartTitle}>Cases by Priority</h3>
            <div className={styles.pieWrapper}>
              <Pie data={priorityChartData} options={{ plugins: { legend: { position: 'bottom' } } }} />
            </div>
          </div>
        )}

        {referralStatusData && (
          <div className={styles.chartCard}>
            <h3 className={styles.chartTitle}>Referrals by Status</h3>
            <Bar
              data={referralStatusData}
              options={{
                responsive: true,
                plugins: { legend: { display: false } },
                scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } },
              }}
            />
          </div>
        )}

        {emergency && (
          <div className={`${styles.chartCard} ${styles.fullWidth}`}>
            <h3 className={styles.chartTitle}>Emergency Cases Trend ({days} days)</h3>
            {dailyChartData?.labels.length ? (
              <Line
                data={dailyChartData}
                options={{
                  responsive: true,
                  plugins: { legend: { display: false } },
                  scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } },
                }}
              />
            ) : (
              <div className={styles.emptyState}>
                <MdWarning size={36} />
                <p>No emergency cases were reported in the last {days} days.</p>
                <Link to="/emergency/new" className="btn btn-outline">
                  Report an emergency
                </Link>
              </div>
            )}
          </div>
        )}

        {referrals?.topFacilities?.length > 0 && (
          <div className={`${styles.chartCard} ${styles.fullWidth}`}>
            <h3 className={styles.chartTitle}>Top Referral Destinations</h3>
            <div className={styles.facilityList}>
              {referrals.topFacilities.map((f, i) => (
                <div key={i} className={styles.facilityItem}>
                  <span className={styles.facilityRank}>{i + 1}</span>
                  <span className={styles.facilityName}>{f._id}</span>
                  <span className={styles.facilityCount}>{f.count} referral{f.count !== 1 ? 's' : ''}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {emergency && (
        <div className={styles.metric}>
          <strong>Average Response Time:</strong>{' '}
          {emergency.avgResponseTime === null
            ? 'No response-time data yet'
            : `${emergency.avgResponseTime} minutes`}
        </div>
      )}
    </div>
  );
};

export default Analytics;
