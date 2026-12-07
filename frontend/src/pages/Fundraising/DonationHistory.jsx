import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { fundraisingService } from '../../services/fundraisingService';
import styles from './Fundraising.module.css';

const PAGE_SIZE = 25;
const REFRESH_INTERVAL_MS = 15000;
const formatKes = (amount) => `KES ${Number(amount || 0).toLocaleString('en-KE')}`;

const mergeDonations = (donations) => {
  const unique = new Map();
  donations.forEach((donation) => unique.set(donation._id, donation));
  return Array.from(unique.values()).sort(
    (left, right) => new Date(right.createdAt) - new Date(left.createdAt)
  );
};

const DonationHistory = () => {
  const [donations, setDonations] = useState([]);
  const [summary, setSummary] = useState({ totalAmountKes: 0, donationCount: 0 });
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const requestInFlight = useRef(false);
  const loadedPage = useRef(1);

  const loadHistory = useCallback(async ({
    requestedPage = 1,
    append = false,
    refreshLoaded = false,
  } = {}) => {
    if (requestInFlight.current) return;
    requestInFlight.current = true;
    if (append) setLoadingMore(true);
    else if (!refreshLoaded) setLoading(true);
    setError('');

    try {
      const firstPage = refreshLoaded ? 1 : requestedPage;
      const firstResult = await fundraisingService.getMyDonations({
        page: firstPage,
        limit: PAGE_SIZE,
      });
      const results = [firstResult];

      if (refreshLoaded) {
        const lastPageToRefresh = Math.min(loadedPage.current, firstResult.pages);
        const additionalPages = Array.from(
          { length: Math.max(lastPageToRefresh - 1, 0) },
          (_, index) => index + 2
        );
        const refreshedPages = await Promise.all(additionalPages.map((pageNumber) => (
          fundraisingService.getMyDonations({ page: pageNumber, limit: PAGE_SIZE })
        )));
        results.push(...refreshedPages);
      }

      if (append) {
        setDonations((current) => mergeDonations([
          ...current,
          ...results.flatMap((result) => result.donations),
        ]));
      } else {
        setDonations(mergeDonations(results.flatMap((result) => result.donations)));
      }
      setSummary(firstResult.summary);
      setTotal(firstResult.total);
      setPages(firstResult.pages);
      const visiblePage = append
        ? requestedPage
        : Math.max(1, Math.min(results.length, firstResult.pages || 1));
      loadedPage.current = visiblePage;
      setPage(visiblePage);
    } catch {
      setError('Your contribution history could not be loaded. Please try again.');
    } finally {
      requestInFlight.current = false;
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
    const refresh = () => {
      if (!requestInFlight.current) loadHistory({ refreshLoaded: true });
    };
    const interval = window.setInterval(refresh, REFRESH_INTERVAL_MS);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', refresh);
    };
  }, [loadHistory]);

  return (
    <main className={styles.privatePage}>
      <div className={styles.privateHeading}>
        <div><h1>My contributions</h1><p>Your donation history is private to your account.</p></div>
        <Link to="/fundraising" className={styles.secondaryLink}>Browse campaigns</Link>
      </div>

      <section className={styles.summaryGrid} aria-label="Contribution totals">
        <div className={styles.summaryCard}>
          <span>Total successful contributions</span>
          <strong>{formatKes(summary.totalAmountKes)}</strong>
        </div>
        <div className={styles.summaryCard}>
          <span>Successful payments</span>
          <strong>{summary.donationCount}</strong>
        </div>
        <div className={styles.summaryCard}>
          <span>All payment records</span>
          <strong>{total}</strong>
        </div>
      </section>

      {error && <p className={styles.error} role="alert">{error}</p>}
      {loading ? (
        <p className={styles.notice}>Loading contributions…</p>
      ) : donations.length === 0 ? (
        !error && (
          <div className={styles.empty}>
            <h2>No contributions yet</h2>
            <p>When you donate, your payment status and reference will appear here.</p>
          </div>
        )
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Campaign</th>
                <th>Amount</th>
                <th>Method</th>
                <th>Status</th>
                <th>Reference</th>
                <th>Payment date</th>
              </tr>
            </thead>
            <tbody>
              {donations.map((donation) => (
                <tr key={donation._id}>
                  <td>{donation.campaign?.title || 'Medical support campaign'}</td>
                  <td>{formatKes(donation.amountKes)}</td>
                  <td>{donation.method === 'mpesa' ? 'M-Pesa' : 'Card'}</td>
                  <td><span className={`${styles.status} ${styles[donation.status]}`}>{donation.status}</span></td>
                  <td>{donation.reference}</td>
                  <td>{new Date(donation.confirmedAt || donation.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {page < pages && (
        <button
          type="button"
          className={styles.loadMoreCampaigns}
          onClick={() => loadHistory({ requestedPage: page + 1, append: true })}
          disabled={loadingMore}
        >
          {loadingMore ? 'Loading…' : 'Load more contributions'}
        </button>
      )}
    </main>
  );
};

export default DonationHistory;
