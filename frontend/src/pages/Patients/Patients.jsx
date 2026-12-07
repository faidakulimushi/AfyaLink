import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { MdAdd, MdSearch, MdRefresh } from 'react-icons/md';
import { patientService } from '../../services/patientService';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useAuth } from '../../context/AuthContext';
import { formatDate } from '../../utils/helpers';
import styles from './Patients.module.css';

const localDayBoundary = (day, endOfDay = false) => {
  if (!day) return '';
  return new Date(`${day}T${endOfDay ? '23:59:59.999' : '00:00:00'}`).toISOString();
};

const Patients = () => {
  const { hasRole } = useAuth();
  const [patients, setPatients] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [condition, setCondition] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [error, setError] = useState('');

  const fetchPatients = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 15 };
      if (search) params.search = search;
      if (condition) params.condition = condition;
      if (from) params.from = localDayBoundary(from);
      if (to) params.to = localDayBoundary(to, true);
      const result = await patientService.getAll(params);
      setPatients(result.data);
      setTotal(result.total);
      setPages(result.pages);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load patients.');
    } finally {
      setLoading(false);
    }
  }, [page, search, condition, from, to]);

  useEffect(() => { fetchPatients(); }, [fetchPatients]);

  const canCreate = hasRole(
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
  const canViewRecords = hasRole(
    'super_admin',
    'facility_admin',
    'doctor',
    'nurse',
    'pharmacist',
    'laboratory_technician',
    'healthcare_worker',
    'community_health_worker',
    'admin'
  );

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Patients</h1>
          <p className={styles.subtitle}>{total} registered patients</p>
        </div>
        <div className={styles.headerActions}>
          <button onClick={fetchPatients} className="btn btn-outline" title="Refresh">
            <MdRefresh size={18} />
          </button>
          {canCreate && (
            <Link to="/patients/new" className="btn btn-primary">
              <MdAdd size={18} /> Add Patient
            </Link>
          )}
        </div>
      </div>

      <div className={styles.searchBox}>
        <MdSearch size={18} color="#94A3B8" />
        <input
          type="text"
          className="form-control"
          placeholder="Search by patient name or ID..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          style={{ border: 'none', boxShadow: 'none' }}
        />
      </div>
      {canViewRecords && (
        <div className={styles.searchFilters}>
          <label>
            Medical condition
            <input
              className="form-control"
              type="search"
              placeholder="e.g. malaria"
              value={condition}
              onChange={(event) => { setCondition(event.target.value); setPage(1); }}
            />
          </label>
          <label>
            Treatment from
            <input
              className="form-control"
              type="date"
              value={from}
              onChange={(event) => { setFrom(event.target.value); setPage(1); }}
            />
          </label>
          <label>
            Treatment to
            <input
              className="form-control"
              type="date"
              value={to}
              onChange={(event) => { setTo(event.target.value); setPage(1); }}
            />
          </label>
        </div>
      )}

      {error && <p className={styles.error} role="alert">{error}</p>}
      {loading ? (
        <LoadingSpinner fullPage />
      ) : patients.length === 0 ? (
        <div className={styles.empty}>
          <p>No patients found.</p>
          {canCreate && <Link to="/patients/new" className="btn btn-primary">Register First Patient</Link>}
        </div>
      ) : (
        <>
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Patient ID</th>
                  <th>Age</th>
                  <th>Gender</th>
                  <th>Camp Location</th>
                  <th>Phone</th>
                  <th>Registered</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {patients.map((p) => (
                  <tr key={p._id}>
                    <td className={styles.nameCell}>{p.fullName}</td>
                    <td>{p._id}</td>
                    <td>{p.age}</td>
                    <td className={styles.capitalize}>{p.gender}</td>
                    <td>{p.campLocation}</td>
                    <td>{p.phone || '—'}</td>
                    <td>{formatDate(p.createdAt)}</td>
                    <td>
                      {canViewRecords ? (
                        <Link to={`/patients/${p._id}`} className="btn btn-outline" style={{ fontSize: '0.75rem', padding: '0.3rem 0.75rem' }}>
                          View record
                        </Link>
                      ) : <span>Medical record access restricted</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pages > 1 && (
            <div className={styles.pagination}>
              <button className="btn btn-outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              <span className={styles.pageInfo}>Page {page} of {pages}</span>
              <button className="btn btn-outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default Patients;
