import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MdCheckCircle, MdHourglassTop, MdErrorOutline } from 'react-icons/md';
import { fundraisingService } from '../../services/fundraisingService';
import styles from './Fundraising.module.css';

const DonationResult = () => {
  const [searchParams] = useSearchParams();
  const reference = searchParams.get('reference');
  const [donation, setDonation] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!reference) {
      setError('A transaction reference was not provided.');
      return undefined;
    }
    let active = true;
    let attempts = 0;
    const check = async () => {
      try {
        const result = await fundraisingService.getDonation(reference);
        if (active) setDonation(result);
        if (result.status !== 'pending' || attempts >= 20) window.clearInterval(timer);
      } catch {
        if (active) setError('We could not retrieve this payment. Sign in with the donor account and check your history.');
        window.clearInterval(timer);
      }
      attempts += 1;
    };
    const timer = window.setInterval(check, 3000);
    check();
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [reference]);

  const status = donation?.status;
  const Icon = status === 'successful' ? MdCheckCircle : status === 'failed' ? MdErrorOutline : MdHourglassTop;

  return (
    <main className={styles.resultPage}>
      <div className={styles.resultCard}>
        <Icon size={42} className={status === 'successful' ? styles.successIcon : status === 'failed' ? styles.failureIcon : styles.pendingIcon} />
        <h1>{status === 'successful' ? 'Contribution confirmed' : status === 'failed' ? 'Payment not completed' : 'Confirming your payment'}</h1>
        <p>{status === 'successful'
          ? 'The payment provider confirmed your contribution. It has been included in the campaign total.'
          : status === 'failed'
            ? 'The provider did not complete this payment. You can try again from the campaign page.'
            : 'We are waiting for the payment provider. This page checks status automatically; do not make a second payment while it is pending.'}</p>
        {reference && <p className={styles.reference}>Reference: <strong>{reference}</strong></p>}
        {error && <p className={styles.error}>{error}</p>}
        {donation && <p>{donation.campaign?.title} · KES {Number(donation.amountKes).toLocaleString('en-KE')}</p>}
        <div className={styles.resultActions}>
          <Link to="/fundraising/history" className={styles.primaryLink}>My contributions</Link>
          {donation?.campaign?._id && <Link to={`/fundraising/${donation.campaign._id}`} className={styles.secondaryLink}>Campaign page</Link>}
        </div>
      </div>
    </main>
  );
};

export default DonationResult;
