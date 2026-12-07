import { Link } from 'react-router-dom';
import { PRIORITY_LABELS, CASE_STATUS_LABELS } from '../../utils/constants';
import { formatDateTime } from '../../utils/helpers';
import styles from './EmergencyCard.module.css';

const EmergencyCard = ({ emergencyCase, onStatusUpdate }) => {
  const { _id, patient, symptoms, priorityLevel, status, reportedAt, reportedBy } = emergencyCase;

  return (
    <div className={`${styles.card} ${styles[priorityLevel]}`}>
      <div className={styles.header}>
        <div className={styles.priority}>
          <span className={`badge badge-${priorityLevel}`}>{PRIORITY_LABELS[priorityLevel]}</span>
          <span className={`badge badge-${status}`}>{CASE_STATUS_LABELS[status]}</span>
        </div>
        <span className={styles.time}>{formatDateTime(reportedAt)}</span>
      </div>

      <div className={styles.body}>
        <h3 className={styles.patientName}>
          {patient?.fullName || 'Unknown Patient'}
        </h3>
        <p className={styles.location}>
          📍 {patient?.campLocation || '—'}
        </p>
        <p className={styles.symptoms}>{symptoms}</p>
      </div>

      <div className={styles.footer}>
        <span className={styles.reporter}>
          Reported by: {reportedBy?.fullName || '—'}
        </span>
        <Link to={`/emergency/${_id}`} className="btn btn-outline" style={{ fontSize: '0.8rem', padding: '0.4rem 0.875rem' }}>
          View Details
        </Link>
      </div>
    </div>
  );
};

export default EmergencyCard;
