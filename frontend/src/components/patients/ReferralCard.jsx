import { Link } from 'react-router-dom';
import { REFERRAL_STATUS_LABELS } from '../../utils/constants';
import { formatDate } from '../../utils/helpers';
import styles from './ReferralCard.module.css';

const statusColors = {
  pending: '#CA8A04',
  accepted: '#2563EB',
  completed: '#16A34A',
  cancelled: '#DC2626',
};

const ReferralCard = ({ referral }) => {
  const { _id, patient, destinationFacility, referralDate, status, reason } = referral;

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <h3 className={styles.facility}>{destinationFacility}</h3>
        <span
          className="badge"
          style={{
            background: `${statusColors[status]}18`,
            color: statusColors[status],
          }}
        >
          {REFERRAL_STATUS_LABELS[status] || status}
        </span>
      </div>

      <div className={styles.body}>
        <p className={styles.patient}>
          <strong>Patient:</strong> {patient?.fullName || '—'}
        </p>
        <p className={styles.date}>
          <strong>Referral Date:</strong> {formatDate(referralDate)}
        </p>
        {reason && <p className={styles.reason}>{reason}</p>}
      </div>

      <div className={styles.footer}>
        <Link to={`/referrals/${_id}`} className="btn btn-outline" style={{ fontSize: '0.8rem', padding: '0.4rem 0.875rem' }}>
          View Details
        </Link>
      </div>
    </div>
  );
};

export default ReferralCard;
