import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { MdAdd, MdFilterList, MdRefresh } from 'react-icons/md';
import { emergencyService } from '../../services/emergencyService';
import EmergencyCard from '../../components/emergency/EmergencyCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useAuth } from '../../context/AuthContext';
import { PRIORITY_LABELS, CASE_STATUS_LABELS } from '../../utils/constants';
import styles from './EmergencyReports.module.css';

const EmergencyReports = () => {
  const { hasRole } = useAuth();
  const [cases, setCases] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ status: '', priorityLevel: '' });

  const fetchCases = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 12, ...filters };
      Object.keys(params).forEach((k) => { if (!params[k]) delete params[k]; });
      const result = await emergencyService.getAll(params);
      setCases(result.data);
      setTotal(result.total);
      setPages(result.pages);
    } catch {
      // errors handled via toast
    } finally {
      setLoading(false);
    }
  }, [page, filters]);

  useEffect(() => { fetchCases(); }, [fetchCases]);

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const canCreate = hasRole(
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
    'laboratory_technician'
  );

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Emergency Reports</h1>
          <p className={styles.subtitle}>{total} total cases</p>
        </div>
        <div className={styles.headerActions}>
          <button onClick={fetchCases} className="btn btn-outline" title="Refresh">
            <MdRefresh size={18} />
          </button>
          {canCreate && (
            <Link to="/emergency/new" className="btn btn-danger">
              <MdAdd size={18} /> Report Emergency
            </Link>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className={styles.filters}>
        <MdFilterList size={18} color="#64748B" />
        <select
          className="form-control"
          style={{ width: 'auto' }}
          value={filters.status}
          onChange={(e) => handleFilterChange('status', e.target.value)}
        >
          <option value="">All Statuses</option>
          {Object.entries(CASE_STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <select
          className="form-control"
          style={{ width: 'auto' }}
          value={filters.priorityLevel}
          onChange={(e) => handleFilterChange('priorityLevel', e.target.value)}
        >
          <option value="">All Priorities</option>
          {Object.entries(PRIORITY_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingSpinner fullPage />
      ) : cases.length === 0 ? (
        <div className={styles.empty}>
          <p>No emergency cases found.</p>
          {canCreate && <Link to="/emergency/new" className="btn btn-danger">Report First Emergency</Link>}
        </div>
      ) : (
        <>
          <div className={styles.grid}>
            {cases.map((c) => <EmergencyCard key={c._id} emergencyCase={c} />)}
          </div>

          {pages > 1 && (
            <div className={styles.pagination}>
              <button
                className="btn btn-outline"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </button>
              <span className={styles.pageInfo}>Page {page} of {pages}</span>
              <button
                className="btn btn-outline"
                disabled={page >= pages}
                onClick={() => setPage(page + 1)}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default EmergencyReports;
