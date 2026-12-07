import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MdFavorite, MdVerifiedUser } from 'react-icons/md';
import { fundraisingService } from '../../services/fundraisingService';
import styles from './Fundraising.module.css';

const PAGE_SIZE = 24;
const formatKes = (amount) => `KES ${Number(amount || 0).toLocaleString('en-KE')}`;

const Campaigns = () => {
  const [campaigns, setCampaigns] = useState([]);
  const [searchValue, setSearchValue] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const requestId = useRef(0);

  const loadCampaigns = useCallback(async (query, requestedPage = 1, append = false) => {
    const currentRequestId = ++requestId.current;
    setError('');
    if (append) setLoadingMore(true);
    else setLoading(true);
    try {
      const result = await fundraisingService.getCampaigns({
        search: query,
        page: requestedPage,
        limit: PAGE_SIZE,
      });
      if (currentRequestId !== requestId.current) return;
      setCampaigns((current) => (
        append ? [...current, ...result.campaigns] : result.campaigns
      ));
      setPage(result.page);
      setPages(result.pages);
    } catch {
      if (currentRequestId === requestId.current) {
        setError('We could not load campaigns. Please try again later.');
      }
    } finally {
      if (currentRequestId === requestId.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, []);

  useEffect(() => {
    const debounce = window.setTimeout(() => {
      setSearchTerm(searchValue.trim());
    }, 300);
    return () => window.clearTimeout(debounce);
  }, [searchValue]);

  useEffect(() => {
    const refresh = () => loadCampaigns(searchTerm);
    refresh();
    const interval = window.setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    return () => {
      requestId.current += 1;
      window.clearInterval(interval);
      window.removeEventListener('focus', refresh);
    };
  }, [loadCampaigns, searchTerm]);

  const loadMore = () => loadCampaigns(searchTerm, page + 1, true);

  return (
    <main className={styles.publicPage}>
      <header className={styles.publicHeader}>
        <Link to="/" className={styles.brand}>AfyaLink</Link>
        <nav className={styles.publicNav}>
          <Link to="/">Home</Link>
          <Link to="/login">Sign in</Link>
        </nav>
      </header>
      <section className={styles.hero}>
        <div className={styles.heroIcon}><MdFavorite size={24} /></div>
        <p className={styles.eyebrow}>Medical fundraising</p>
        <h1>Help someone access the care they need</h1>
        <p>Support verified campaigns. Contributions are reflected only after the payment provider confirms them.</p>
      </section>

      <section className={styles.campaignSection}>
        <div className={styles.sectionHeading}>
          <div>
            <h2>Verified campaigns</h2>
            <p>Medical details are shared only with recorded consent.</p>
          </div>
          <label className={styles.campaignSearch}>
            <span>Search campaigns or patients</span>
            <input
              type="search"
              value={searchValue}
              onChange={(event) => setSearchValue(event.target.value)}
              placeholder="Name, campaign, or approved details"
              maxLength={100}
            />
          </label>
        </div>
        {loading && campaigns.length === 0 && !error ? (
          <p className={styles.notice}>Loading campaigns…</p>
        ) : null}
        {error && <p className={styles.error} role="alert">{error}</p>}
        {!error && !loading && campaigns.length === 0 ? (
          <div className={styles.empty}>
            <MdVerifiedUser size={32} />
            <h3>{searchTerm ? 'No matching verified campaigns' : 'No verified campaigns yet'}</h3>
            <p>{searchTerm
              ? 'Try another patient name, campaign title, or detail that has been approved for public sharing.'
              : 'Campaigns will appear here after administrators verify the patient, request, and consent.'}</p>
          </div>
        ) : (
          campaigns.length > 0 && (
            <div className={styles.campaignGrid}>
              {campaigns.map((campaign) => (
                <article className={styles.campaignCard} key={campaign.id}>
                  <div className={styles.cardTop}>
                    <span className={styles.verified}><MdVerifiedUser size={16} /> Verified</span>
                    <span>{campaign.donationCount} contributions</span>
                  </div>
                  <h3>{campaign.title}</h3>
                  <p className={styles.patientName}>{campaign.patientName}</p>
                  {campaign.medicalCondition && <p className={styles.condition}>{campaign.medicalCondition}</p>}
                  {campaign.story && <p className={styles.storyPreview}>{campaign.story}</p>}
                  <div
                    className={styles.progressTrack}
                    role="progressbar"
                    aria-label={`${campaign.progressPercent}% funded`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={campaign.progressPercent}
                  >
                    <span style={{ width: `${campaign.progressPercent}%` }} />
                  </div>
                  <div className={styles.amountRow}>
                    <span><strong>{formatKes(campaign.raisedAmountKes)}</strong> raised</span>
                    <span>{campaign.progressPercent}%</span>
                  </div>
                  <p className={styles.goal}>Target: {formatKes(campaign.goalAmountKes)}</p>
                  <p className={styles.goal}>Remaining: {formatKes(campaign.remainingAmountKes)}</p>
                  <Link className={styles.primaryLink} to={`/fundraising/${campaign.id}`}>Donate Now</Link>
                </article>
              ))}
            </div>
          )
        )}
        {page < pages && (
          <button
            type="button"
            className={styles.loadMoreCampaigns}
            onClick={loadMore}
            disabled={loadingMore}
          >
            {loadingMore ? 'Loading…' : 'Load more campaigns'}
          </button>
        )}
      </section>
      <footer className={styles.publicFooter}>AfyaLink · Secure medical fundraising</footer>
    </main>
  );
};

export default Campaigns;
