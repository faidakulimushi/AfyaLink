import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { MdArrowBack, MdFavorite, MdLock } from 'react-icons/md';
import { useAuth } from '../../context/AuthContext';
import { fundraisingService } from '../../services/fundraisingService';
import styles from './Fundraising.module.css';

const formatKes = (amount) => `KES ${Number(amount || 0).toLocaleString('en-KE')}`;

const CampaignDetails = () => {
  const { id } = useParams();
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const [campaign, setCampaign] = useState(null);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [amountKes, setAmountKes] = useState('');
  const [method, setMethod] = useState('mpesa');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [donation, setDonation] = useState(null);
  const [error, setError] = useState('');
  const [statusError, setStatusError] = useState('');
  const wasCancelled = new URLSearchParams(location.search).get('payment') === 'cancelled';

  const loadCampaign = useCallback(async () => {
    try {
      const [campaignData, methods] = await Promise.all([
        fundraisingService.getCampaign(id),
        fundraisingService.getPaymentMethods(),
      ]);
      setCampaign(campaignData);
      setPaymentMethods(methods);
      setMethod((current) => methods.includes(current) ? current : methods[0] || 'mpesa');
    } catch {
      setError('This campaign could not be found or is no longer available.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { loadCampaign(); }, [loadCampaign]);

  useEffect(() => {
    if (!donation || donation.status !== 'pending' || donation.method !== 'mpesa') return undefined;
    let active = true;
    const pollStatus = async () => {
      try {
        const updated = await fundraisingService.getDonation(donation.reference);
        if (active) {
          setDonation(updated);
          setStatusError('');
          if (updated.status === 'successful') loadCampaign();
        }
      } catch {
        if (active) setStatusError('Payment status could not refresh. Your reference remains available in contribution history.');
      }
    };
    const timer = window.setInterval(pollStatus, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [donation, loadCampaign]);

  const submitDonation = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const created = await fundraisingService.createDonation({
        campaignId: id,
        amountKes: Number(amountKes),
        method,
        ...(method === 'mpesa' ? { phoneNumber } : {}),
      });
      if (created.checkoutUrl) {
        window.location.assign(created.checkoutUrl);
        return;
      }
      setDonation(created);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Payment could not be started. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <main className={styles.publicPage}><p className={styles.notice}>Loading campaign…</p></main>;
  if (!campaign) {
    return (
      <main className={styles.publicPage}>
        <p className={styles.error}>{error}</p>
        <Link to="/fundraising" className={styles.backLink}><MdArrowBack /> Browse campaigns</Link>
      </main>
    );
  }

  return (
    <main className={styles.publicPage}>
      <header className={styles.publicHeader}>
        <Link to="/fundraising" className={styles.brand}>AfyaLink</Link>
        <nav className={styles.publicNav}><Link to="/fundraising">All campaigns</Link><Link to="/login">Sign in</Link></nav>
      </header>
      <div className={styles.detailLayout}>
        <section className={styles.detailMain}>
          <Link to="/fundraising" className={styles.backLink}><MdArrowBack /> All campaigns</Link>
          <span className={styles.verified}>Verified campaign</span>
          <h1>{campaign.title}</h1>
          <p className={styles.patientName}>Fundraising for {campaign.patientName}</p>
          {campaign.medicalCondition && <p className={styles.condition}>{campaign.medicalCondition}</p>}
          {campaign.story ? (
            <article className={styles.story}><h2>The story</h2><p>{campaign.story}</p></article>
          ) : (
            <p className={styles.notice}>The patient's medical story has not been shared publicly.</p>
          )}
          <div className={styles.progressCard}>
            <div className={styles.progressTrack}><span style={{ width: `${campaign.progressPercent}%` }} /></div>
            <div className={styles.amountRow}>
              <strong>{formatKes(campaign.raisedAmountKes)} raised</strong>
              <span>{campaign.progressPercent}% of {formatKes(campaign.goalAmountKes)}</span>
            </div>
            <p className={styles.goal}>{formatKes(campaign.remainingAmountKes)} remaining · {campaign.donationCount} contributions</p>
          </div>
          <p className={styles.privacyNote}><MdLock /> Only information approved for publication is shown.</p>
        </section>

        <aside className={styles.donatePanel}>
          <div className={styles.donateIcon}><MdFavorite size={23} /></div>
          <h2>Make a contribution</h2>
          <p>Payments are confirmed by the payment provider before appearing in the total.</p>
          {wasCancelled && <p className={styles.notice}>Card checkout was cancelled; no payment was recorded as successful.</p>}
          {donation && (
            <div className={donation.status === 'successful' ? styles.success : styles.pendingNotice}>
              <strong>Payment {donation.status}</strong>
              <span>Reference: {donation.reference}</span>
              {donation.status === 'pending' && <span>Waiting for provider confirmation. Keep this reference.</span>}
            </div>
          )}
          {statusError && <p className={styles.notice}>{statusError}</p>}
          {error && <p className={styles.error}>{error}</p>}
          {!isAuthenticated ? (
            <div className={styles.loginPrompt}>
              <p>Sign in to donate and keep a private contribution history.</p>
              <Link to="/login" className={styles.primaryLink}>Sign in to continue</Link>
            </div>
          ) : paymentMethods.length === 0 ? (
            <p className={styles.notice}>Secure payment is not configured yet. Please contact the AfyaLink administrator.</p>
          ) : (
            <form onSubmit={submitDonation} className={styles.form}>
              <label>
                Contribution amount (KES)
                <input
                  type="number"
                  min="1"
                  max="150000"
                  step="1"
                  required
                  value={amountKes}
                  onChange={(event) => setAmountKes(event.target.value)}
                  placeholder="e.g. 500"
                />
              </label>
              <label>
                Payment method
                <select value={method} onChange={(event) => setMethod(event.target.value)}>
                  {paymentMethods.includes('mpesa') && <option value="mpesa">M-Pesa</option>}
                  {paymentMethods.includes('stripe') && <option value="stripe">Card (Stripe Checkout)</option>}
                </select>
              </label>
              {method === 'mpesa' && (
                <label>
                  M-Pesa phone number
                  <input
                    type="tel"
                    autoComplete="tel"
                    value={phoneNumber}
                    onChange={(event) => setPhoneNumber(event.target.value)}
                    placeholder="07XXXXXXXX or +2547XXXXXXXX"
                    required
                  />
                </label>
              )}
              <button type="submit" className={styles.primaryButton} disabled={submitting}>
                {submitting ? 'Starting secure payment…' : `Continue with ${method === 'mpesa' ? 'M-Pesa' : 'card'}`}
              </button>
              <small><MdLock /> AfyaLink never collects your M-Pesa PIN or card details.</small>
            </form>
          )}
          {isAuthenticated && <Link className={styles.historyLink} to="/fundraising/history">View my donation history</Link>}
        </aside>
      </div>
    </main>
  );
};

export default CampaignDetails;
