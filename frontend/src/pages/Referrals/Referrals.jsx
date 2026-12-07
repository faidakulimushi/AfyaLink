import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { MdAdd, MdRefresh } from 'react-icons/md';
import { referralService } from '../../services/referralService';
import ReferralCard from '../../components/patients/ReferralCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useAuth } from '../../context/AuthContext';
import { REFERRAL_STATUS_LABELS } from '../../utils/constants';
import styles from './Referrals.module.css';

const Referrals = () => {
  const { hasRole } = useAuth();
  const [referrals, setReferrals] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');

  const fetchReferrals = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 12 };
      if (statusFilter) params.status = statusFilter;
      const result = await referralService.getAll(params);
      setReferrals(result.data);
      setTotal(result.total);
      setPages(result.pages);
    } catch {
      // handled via toast
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => { fetchReferrals(); }, [fetchReferrals]);

  const canCreate = hasRole('healthcare_worker', 'admin', 'super_admin', 'facility_admin', 'doctor');

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Referrals</h1>
          <p className={styles.subtitle}>{total} total referrals</p>
        </div>
        <div className={styles.headerActions}>
          <button onClick={fetchReferrals} className="btn btn-outline" title="Refresh">
            <MdRefresh size={18} />
          </button>
          {canCreate && (
            <Link to="/referrals/new" className="btn btn-primary">
              <MdAdd size={18} /> New Referral
            </Link>
          )}
        </div>
      </div>

      <div className={styles.filters}>
        <select
          className="form-control"
          style={{ width: 'auto' }}
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
        >
          <option value="">All Statuses</option>
          {Object.entries(REFERRAL_STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingSpinner fullPage />
      ) : referrals.length === 0 ? (
        <div className={styles.empty}>
          <p>No referrals found.</p>
          {canCreate && <Link to="/referrals/new" className="btn btn-primary">Create First Referral</Link>}
        </div>
      ) : (
        <>
          <div className={styles.grid}>
            {referrals.map((r) => <ReferralCard key={r._id} referral={r} />)}
          </div>
          {pages > 1 && (
            <div className={styles.pagination}>
              <button className="btn btn-outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              <span>{page} / {pages}</span>
              <button className="btn btn-outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default Referrals;
