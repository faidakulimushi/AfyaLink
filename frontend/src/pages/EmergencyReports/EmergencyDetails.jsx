import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { emergencyService } from '../../services/emergencyService';
import { CASE_STATUS_LABELS, PRIORITY_LABELS } from '../../utils/constants';
import { formatDateTime } from '../../utils/helpers';
import styles from '../RecordDetails.module.css';

const EmergencyDetails = () => {
  const { id } = useParams();
  const [emergencyCase, setEmergencyCase] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    emergencyService.getById(id)
      .then((record) => {
        if (!cancelled) setEmergencyCase(record);
      })
      .catch((requestError) => {
        if (!cancelled) {
          setError(requestError.response?.data?.message || 'Unable to load this emergency case.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) return <LoadingSpinner fullPage />;

  return (
    <div className={styles.page}>
      <Link to="/emergency" className="btn btn-outline">Back to emergency cases</Link>
      {error ? (
        <p className={styles.error} role="alert">{error}</p>
      ) : (
        <>
          <header className={styles.header}>
            <div>
              <h1 className={styles.title}>Emergency case</h1>
              <p className={styles.subtitle}>Reported {formatDateTime(emergencyCase.reportedAt)}</p>
            </div>
            <span className={styles.badge}>
              {PRIORITY_LABELS[emergencyCase.priorityLevel] || emergencyCase.priorityLevel}
              {' · '}
              {CASE_STATUS_LABELS[emergencyCase.status] || emergencyCase.status}
            </span>
          </header>

          <section className={styles.card}>
            <h2 className={styles.sectionTitle}>Patient</h2>
            <dl className={styles.details}>
              <div><dt>Name</dt><dd>{emergencyCase.patient?.fullName || 'Not available'}</dd></div>
              <div><dt>Age</dt><dd>{emergencyCase.patient?.age ?? 'Not recorded'}</dd></div>
              <div><dt>Gender</dt><dd className={styles.capitalize}>{emergencyCase.patient?.gender || 'Not recorded'}</dd></div>
              <div><dt>Camp location</dt><dd>{emergencyCase.patient?.campLocation || 'Not recorded'}</dd></div>
              <div><dt>Phone</dt><dd>{emergencyCase.patient?.phone || 'Not recorded'}</dd></div>
              {emergencyCase.patient?._id && (
                <div><dt>Patient record</dt><dd><Link to={`/patients/${emergencyCase.patient._id}`}>View patient history</Link></dd></div>
              )}
            </dl>
          </section>

          <section className={styles.card}>
            <h2 className={styles.sectionTitle}>Case details</h2>
            <dl className={styles.details}>
              <div><dt>Priority</dt><dd>{PRIORITY_LABELS[emergencyCase.priorityLevel] || emergencyCase.priorityLevel}</dd></div>
              <div><dt>Status</dt><dd>{CASE_STATUS_LABELS[emergencyCase.status] || emergencyCase.status}</dd></div>
              <div><dt>Reported at</dt><dd>{formatDateTime(emergencyCase.reportedAt)}</dd></div>
              <div><dt>Reported by</dt><dd>{emergencyCase.reportedBy?.fullName || 'Not recorded'}</dd></div>
              <div><dt>Assigned to</dt><dd>{emergencyCase.assignedTo?.fullName || 'Not assigned'}</dd></div>
              {emergencyCase.location && <div><dt>Current location</dt><dd>{emergencyCase.location}</dd></div>}
              {emergencyCase.responseTime !== undefined && (
                <div><dt>Response time</dt><dd>{emergencyCase.responseTime} minutes</dd></div>
              )}
              {emergencyCase.resolvedAt && <div><dt>Resolved at</dt><dd>{formatDateTime(emergencyCase.resolvedAt)}</dd></div>}
              <div className={styles.fullWidth}><dt>Symptoms</dt><dd>{emergencyCase.symptoms}</dd></div>
              {emergencyCase.notes && <div className={styles.fullWidth}><dt>Notes</dt><dd>{emergencyCase.notes}</dd></div>}
            </dl>
          </section>
        </>
      )}
    </div>
  );
};

export default EmergencyDetails;
