import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { referralService } from '../../services/referralService';
import { REFERRAL_STATUS_LABELS } from '../../utils/constants';
import { formatDate, formatDateTime } from '../../utils/helpers';
import styles from '../RecordDetails.module.css';

const ReferralDetails = () => {
  const { id } = useParams();
  const [referral, setReferral] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    referralService.getById(id)
      .then((record) => {
        if (!cancelled) setReferral(record);
      })
      .catch((requestError) => {
        if (!cancelled) {
          setError(requestError.response?.data?.message || 'Unable to load this referral.');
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
      <Link to="/referrals" className="btn btn-outline">Back to referrals</Link>
      {error ? (
        <p className={styles.error} role="alert">{error}</p>
      ) : (
        <>
          <header className={styles.header}>
            <div>
              <h1 className={styles.title}>Referral details</h1>
              <p className={styles.subtitle}>Referral to {referral.destinationFacility}</p>
            </div>
            <span className={styles.badge}>{REFERRAL_STATUS_LABELS[referral.status] || referral.status}</span>
          </header>

          <section className={styles.card}>
            <h2 className={styles.sectionTitle}>Patient</h2>
            <dl className={styles.details}>
              <div><dt>Name</dt><dd>{referral.patient?.fullName || 'Not available'}</dd></div>
              <div><dt>Age</dt><dd>{referral.patient?.age ?? 'Not recorded'}</dd></div>
              <div><dt>Gender</dt><dd className={styles.capitalize}>{referral.patient?.gender || 'Not recorded'}</dd></div>
              <div><dt>Phone</dt><dd>{referral.patient?.phone || 'Not recorded'}</dd></div>
              <div><dt>Camp location</dt><dd>{referral.patient?.campLocation || 'Not recorded'}</dd></div>
              {referral.patient?._id && (
                <div><dt>Patient record</dt><dd><Link to={`/patients/${referral.patient._id}`}>View patient history</Link></dd></div>
              )}
            </dl>
          </section>

          <section className={styles.card}>
            <h2 className={styles.sectionTitle}>Referral information</h2>
            <dl className={styles.details}>
              <div><dt>Destination</dt><dd>{referral.destinationFacility}</dd></div>
              <div><dt>Referral date</dt><dd>{formatDate(referral.referralDate)}</dd></div>
              <div><dt>Status</dt><dd>{REFERRAL_STATUS_LABELS[referral.status] || referral.status}</dd></div>
              <div><dt>Created</dt><dd>{formatDateTime(referral.createdAt)}</dd></div>
              <div><dt>Created by</dt><dd>{referral.createdBy?.fullName || 'Not recorded'}</dd></div>
              {referral.completedAt && <div><dt>Completed</dt><dd>{formatDateTime(referral.completedAt)}</dd></div>}
              {referral.reason && <div className={styles.fullWidth}><dt>Reason</dt><dd>{referral.reason}</dd></div>}
              {referral.notes && <div className={styles.fullWidth}><dt>Notes</dt><dd>{referral.notes}</dd></div>}
            </dl>
          </section>

          {referral.emergencyCase && (
            <section className={styles.card}>
              <h2 className={styles.sectionTitle}>Linked emergency case</h2>
              <dl className={styles.details}>
                <div><dt>Priority</dt><dd className={styles.capitalize}>{referral.emergencyCase.priorityLevel || 'Not recorded'}</dd></div>
                <div><dt>Reported</dt><dd>{formatDateTime(referral.emergencyCase.reportedAt)}</dd></div>
                {referral.emergencyCase.symptoms && (
                  <div className={styles.fullWidth}><dt>Symptoms</dt><dd>{referral.emergencyCase.symptoms}</dd></div>
                )}
                {referral.emergencyCase.notes && (
                  <div className={styles.fullWidth}><dt>Notes</dt><dd>{referral.emergencyCase.notes}</dd></div>
                )}
              </dl>
            </section>
          )}
        </>
      )}
    </div>
  );
};

export default ReferralDetails;
