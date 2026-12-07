import { useCallback, useEffect, useRef, useState } from 'react';
import { patientService } from '../../services/patientService';
import { fundraisingService } from '../../services/fundraisingService';
import styles from './Fundraising.module.css';

const initialForm = {
  patientId: '',
  title: '',
  medicalCondition: '',
  story: '',
  goalAmountKes: '',
  authority: 'patient',
  consentConfirmed: false,
  showCampaignTitle: false,
  showPatientName: false,
  showCondition: false,
  showStory: false,
};

const formatKes = (amount) => `KES ${Number(amount || 0).toLocaleString('en-KE')}`;

const FundraisingAdmin = () => {
  const [patients, setPatients] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [donations, setDonations] = useState([]);
  const [summary, setSummary] = useState({ totalAmountKes: 0, donationCount: 0 });
  const [payoutCampaigns, setPayoutCampaigns] = useState([]);
  const [payouts, setPayouts] = useState([]);
  const [payoutRecipients, setPayoutRecipients] = useState([]);
  const [auditEntries, setAuditEntries] = useState([]);
  const [payoutsEnabled, setPayoutsEnabled] = useState(false);
  const [payoutConfigurationMessage, setPayoutConfigurationMessage] = useState('');
  const [form, setForm] = useState(initialForm);
  const [selectedPayoutCampaignId, setSelectedPayoutCampaignId] = useState('');
  const [recipientType, setRecipientType] = useState('patient');
  const [recipientVerification, setRecipientVerification] = useState({
    phoneNumber: '',
    notes: '',
    confirmed: false,
  });
  const [payoutForm, setPayoutForm] = useState({
    recipientId: '',
    phoneNumber: '',
    amountKes: '',
    confirmed: false,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [verifyingRecipient, setVerifyingRecipient] = useState(false);
  const [sendingPayout, setSendingPayout] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [consentError, setConsentError] = useState('');
  const consentCheckboxRef = useRef(null);
  const payoutAttemptRef = useRef(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [patientResult, campaignResult, donationResult, payoutResult, auditResult] = await Promise.all([
        patientService.getAll({ limit: 100 }),
        fundraisingService.getAdminCampaigns(),
        fundraisingService.getAdminDonations(),
        fundraisingService.getAdminPayouts(),
        fundraisingService.getFinancialAudit(),
      ]);
      setPatients(patientResult.data);
      setCampaigns(campaignResult);
      setDonations(donationResult.donations);
      setSummary(donationResult.summary);
      setPayoutCampaigns(payoutResult.campaigns);
      setPayouts(payoutResult.payouts);
      setPayoutsEnabled(payoutResult.payoutsEnabled);
      setPayoutConfigurationMessage(payoutResult.payoutConfigurationMessage);
      setAuditEntries(auditResult);
      setSelectedPayoutCampaignId((current) => current || payoutResult.campaigns[0]?._id || '');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load fundraising administration data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  useEffect(() => {
    let active = true;
    if (!selectedPayoutCampaignId) {
      setPayoutRecipients([]);
      return () => { active = false; };
    }
    fundraisingService.getPayoutRecipients(selectedPayoutCampaignId)
      .then((result) => {
        if (active) {
          setPayoutRecipients(result);
          setPayoutForm((current) => ({
            ...current,
            recipientId: result.some((recipient) => recipient.recipientId === current.recipientId)
              ? current.recipientId
              : '',
          }));
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.response?.data?.message || 'Unable to load verified payout recipients.');
        }
      });
    return () => { active = false; };
  }, [selectedPayoutCampaignId]);

  const selectedPayoutCampaign = payoutCampaigns.find(
    (campaign) => campaign._id === selectedPayoutCampaignId
  );
  const verificationRecipientId = recipientType === 'patient'
    ? selectedPayoutCampaign?.patient?._id
    : selectedPayoutCampaign?.facilityId;

  const verifyRecipient = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    if (!selectedPayoutCampaign || !verificationRecipientId) {
      setError('Select a verified campaign before adding a payout recipient.');
      return;
    }
    setVerifyingRecipient(true);
    try {
      await fundraisingService.verifyPayoutRecipient({
        campaignId: selectedPayoutCampaignId,
        recipientType,
        recipientId: verificationRecipientId,
        phoneNumber: recipientVerification.phoneNumber,
        verificationNotes: recipientVerification.notes,
        confirmRecipient: recipientVerification.confirmed,
      });
      setMessage('Recipient verification was recorded. No funds have been sent.');
      setRecipientVerification({ phoneNumber: '', notes: '', confirmed: false });
      setPayoutRecipients(await fundraisingService.getPayoutRecipients(selectedPayoutCampaignId));
      await loadData();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Recipient verification could not be saved.');
    } finally {
      setVerifyingRecipient(false);
    }
  };

  const createPayout = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    const recipient = payoutRecipients.find((item) => item.recipientId === payoutForm.recipientId);
    if (!selectedPayoutCampaign || !recipient) {
      setError('Select a verified campaign recipient before requesting a payout.');
      return;
    }
    if (!payoutForm.confirmed) {
      setError('Confirm your administrator authorization before submitting the payout.');
      return;
    }
    const amountKes = Number(payoutForm.amountKes);
    const confirmation = window.confirm(
      `Send KES ${amountKes.toLocaleString('en-KE')} to ${recipient.recipientName} ending ${recipient.phoneLast4}? The payout remains pending until Safaricom confirms it.`
    );
    if (!confirmation) return;

    const requestSignature = JSON.stringify({
      campaignId: selectedPayoutCampaignId,
      recipientId: recipient.recipientId,
      amountKes,
      phoneNumber: payoutForm.phoneNumber,
    });
    if (!payoutAttemptRef.current || payoutAttemptRef.current.signature !== requestSignature) {
      const idempotencyKey = globalThis.crypto?.randomUUID
        ? globalThis.crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
      payoutAttemptRef.current = { signature: requestSignature, idempotencyKey };
    }
    setSendingPayout(true);
    try {
      const result = await fundraisingService.createPayout({
        campaignId: selectedPayoutCampaignId,
        recipientType: recipient.recipientType,
        recipientId: recipient.recipientId,
        phoneNumber: payoutForm.phoneNumber,
        amountKes,
        confirmed: payoutForm.confirmed,
      }, payoutAttemptRef.current.idempotencyKey);
      setMessage(result.message);
      setPayoutForm((current) => ({ ...current, phoneNumber: '', amountKes: '', confirmed: false }));
      await loadData();
    } catch (requestError) {
      if (requestError.response?.data?.payout?.status === 'failed') {
        payoutAttemptRef.current = null;
      }
      setError(requestError.response?.data?.message || 'Payout request outcome is unknown. Refresh the ledger before attempting another payout.');
      await loadData();
    } finally {
      setSendingPayout(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    if (!form.consentConfirmed) {
      setConsentError('Confirm patient or authorized representative consent before saving this campaign.');
      consentCheckboxRef.current?.focus();
      return;
    }
    setConsentError('');
    setSaving(true);
    try {
      await fundraisingService.createCampaign({
        patientId: form.patientId,
        title: form.title,
        medicalCondition: form.medicalCondition,
        story: form.story,
        goalAmountKes: Number(form.goalAmountKes),
        consent: {
          confirmed: form.consentConfirmed,
          authority: form.authority,
          campaignTitle: form.showCampaignTitle,
          patientName: form.showPatientName,
          medicalCondition: form.showCondition,
          story: form.showStory,
        },
      });
      setMessage('Campaign saved as a draft. It will remain private until verified.');
      setForm(initialForm);
      setConsentError('');
      await loadData();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Campaign could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const review = async (campaign, action) => {
    setError('');
    setMessage('');
    try {
      await fundraisingService.reviewCampaign(campaign._id, {
        action,
        patientVerified: action === 'verify',
        requestVerified: action === 'verify',
        verificationNotes: '',
      });
      setMessage(action === 'verify' ? 'Patient and request verified; campaign is now public.' : `Campaign ${action === 'reject' ? 'rejected' : `${action}d`}.`);
      await loadData();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Campaign review could not be saved.');
    }
  };

  return (
    <main className={styles.privatePage}>
      <div className={styles.privateHeading}>
        <div><h1>Medical fundraising</h1><p>Manage campaigns, patient consent, verification, and donations.</p></div>
        <button type="button" className={styles.secondaryButton} onClick={loadData}>Refresh</button>
      </div>
      {error && <p className={styles.error}>{error}</p>}
      {message && <p className={styles.success}>{message}</p>}

      <section className={styles.summaryGrid}>
        <div className={styles.summaryCard}><span>Successful donations</span><strong>{formatKes(summary.totalAmountKes)}</strong></div>
        <div className={styles.summaryCard}><span>Confirmed contributions</span><strong>{summary.donationCount}</strong></div>
        <div className={styles.summaryCard}><span>Campaigns</span><strong>{campaigns.length}</strong></div>
      </section>

      <section className={styles.adminSection}>
        <h2>Create a campaign</h2>
        <p className={styles.formHint}>Medical information is private by default. Record the patient’s explicit choices; only checked details can be shown to donors, and only after campaign verification.</p>
        <form className={styles.adminForm} onSubmit={handleSubmit}>
          <label>Patient
            <select required value={form.patientId} onChange={(event) => setForm({ ...form, patientId: event.target.value })}>
              <option value="">Select an active patient</option>
              {patients.map((patient) => <option key={patient._id} value={patient._id}>{patient.fullName} · {patient.campLocation}</option>)}
            </select>
          </label>
          <label>Campaign title
            <input required maxLength="120" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
          </label>
          <label>Goal (KES)
            <input required type="number" min="1" max="100000000" step="1" value={form.goalAmountKes} onChange={(event) => setForm({ ...form, goalAmountKes: event.target.value })} />
          </label>
          <label>Medical condition (private unless consented)
            <input maxLength="160" value={form.medicalCondition} onChange={(event) => setForm({ ...form, medicalCondition: event.target.value })} />
          </label>
          <label className={styles.fullWidth}>Medical story (private unless consented)
            <textarea maxLength="5000" rows="4" value={form.story} onChange={(event) => setForm({ ...form, story: event.target.value })} />
          </label>
          <label>Consent provided by
            <select value={form.authority} onChange={(event) => setForm({ ...form, authority: event.target.value })}>
              <option value="patient">Patient</option>
              <option value="guardian">Guardian</option>
              <option value="representative">Authorized representative</option>
            </select>
          </label>
          <fieldset className={`${styles.consentFieldset} ${styles.fullWidth}`}>
            <legend>Patient-approved public information</legend>
            <label className={styles.checkLabel}><input type="checkbox" checked={form.showPatientName} onChange={(event) => setForm({ ...form, showPatientName: event.target.checked })} /> Patient consents to showing their name</label>
            <label className={styles.checkLabel}><input type="checkbox" checked={form.showCampaignTitle} onChange={(event) => setForm({ ...form, showCampaignTitle: event.target.checked })} /> Patient consents to showing this campaign title</label>
            <label className={styles.checkLabel}><input type="checkbox" checked={form.showCondition} onChange={(event) => setForm({ ...form, showCondition: event.target.checked })} /> Patient consents to showing their medical condition</label>
            <label className={styles.checkLabel}><input type="checkbox" checked={form.showStory} onChange={(event) => setForm({ ...form, showStory: event.target.checked })} /> Patient consents to showing their medical story</label>
          </fieldset>
          <div className={`${styles.fullWidth} ${styles.consentConfirmation}`}>
            <label className={styles.checkLabel}>
              <input
                ref={consentCheckboxRef}
                type="checkbox"
                checked={form.consentConfirmed}
                aria-required="true"
                aria-invalid={Boolean(consentError)}
                aria-describedby={consentError ? 'campaign-consent-error' : undefined}
                onChange={(event) => {
                  const confirmed = event.target.checked;
                  setForm({ ...form, consentConfirmed: confirmed });
                  if (confirmed) setConsentError('');
                }}
              />
              I confirm the patient or authorized representative explicitly agreed to this fundraising request and that these display choices reflect their decision.
            </label>
            {consentError && <p className={styles.validationError} id="campaign-consent-error" role="alert">{consentError}</p>}
          </div>
          <div className={`${styles.fullWidth} ${styles.formActions}`}>
            <button type="submit" className={styles.primaryButton} disabled={saving}>{saving ? 'Saving…' : 'Save draft for verification'}</button>
          </div>
        </form>
      </section>

      <section className={styles.adminSection}>
        <h2>Campaign review</h2>
        {loading ? <p className={styles.notice}>Loading campaigns…</p> : campaigns.length === 0 ? (
          <p className={styles.notice}>No campaigns have been created.</p>
        ) : (
          <div className={styles.adminCampaigns}>
            {campaigns.map((campaign) => (
              <article key={campaign._id} className={styles.adminCampaign}>
                <div>
                  <h3>{campaign.title}</h3>
                  <p>{campaign.patient?.fullName || 'Patient'} · Goal {formatKes(campaign.goalAmountKes)} · Raised {formatKes(campaign.raisedAmountKes)}</p>
                  <p>Patient verification: {campaign.patientVerificationStatus} · Request verification: {campaign.requestVerificationStatus} · Status: {campaign.status}</p>
                  <p>Consent recorded: {campaign.consent?.confirmed ? 'Yes' : 'No'} · Public name/condition/story: {[
                    campaign.consent?.patientName && 'name',
                    campaign.consent?.medicalCondition && 'condition',
                    campaign.consent?.story && 'story',
                  ].filter(Boolean).join(', ') || 'none'}</p>
                  <p>Campaign title public: {campaign.consent?.campaignTitle ? 'Yes' : 'No (generic title shown)'}</p>
                </div>
                <div className={styles.reviewActions}>
                  {campaign.status !== 'active' && campaign.status !== 'closed' && (
                    <button className={styles.primaryButton} onClick={() => review(campaign, 'verify')}>Verify & publish</button>
                  )}
                  {campaign.status === 'active' && <button className={styles.secondaryButton} onClick={() => review(campaign, 'pause')}>Pause</button>}
                  {campaign.status !== 'closed' && <button className={styles.dangerButton} onClick={() => review(campaign, 'close')}>Close</button>}
                  {campaign.status === 'draft' && <button className={styles.dangerButton} onClick={() => review(campaign, 'reject')}>Reject</button>}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className={styles.adminSection}>
        <h2>Donation records</h2>
        {loading ? <p className={styles.notice}>Loading donations…</p> : donations.length === 0 ? (
          <p className={styles.notice}>No donation records yet.</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead><tr><th>Donor</th><th>Campaign</th><th>Amount</th><th>Method</th><th>Status</th><th>AfyaLink reference</th><th>Provider receipt/reference</th><th>Date</th></tr></thead>
              <tbody>
                {donations.map((donation) => (
                  <tr key={donation._id}>
                    <td>{donation.donor?.fullName || 'Account'}</td>
                    <td>{donation.campaign?.title || 'Campaign'}</td>
                    <td>{formatKes(donation.amountKes)}</td>
                    <td>{donation.method === 'mpesa' ? 'M-Pesa' : 'Card'}</td>
                    <td><span className={`${styles.status} ${styles[donation.status]}`}>{donation.status}</span></td>
                    <td>{donation.reference}</td>
                    <td>{donation.providerReceipt || donation.providerTransactionId || 'Awaiting provider reference'}</td>
                    <td>{new Date(donation.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className={styles.adminSection}>
        <h2>Fundraising payouts</h2>
        <p className={styles.formHint}>
          Only verified campaigns and administrator-verified recipients are eligible. Pending payouts reduce the available balance. Safaricom callbacks—not the browser—determine the final status.
        </p>
        {!payoutsEnabled && (
          <p className={styles.notice}>
            B2C payouts are disabled until Safaricom approval and the required sandbox settings are configured. {payoutConfigurationMessage}
          </p>
        )}
        <label className={styles.campaignSelector}>Campaign
          <select
            value={selectedPayoutCampaignId}
            onChange={(event) => {
              setSelectedPayoutCampaignId(event.target.value);
              setPayoutForm({ recipientId: '', phoneNumber: '', amountKes: '', confirmed: false });
            }}
          >
            <option value="">Select a verified campaign</option>
            {payoutCampaigns.map((campaign) => (
              <option key={campaign._id} value={campaign._id}>
                {campaign.title} · {campaign.patient?.fullName || 'Patient'}
              </option>
            ))}
          </select>
        </label>

        {selectedPayoutCampaign ? (
          <>
            <div className={styles.summaryGrid}>
              <div className={styles.summaryCard}><span>Confirmed donations</span><strong>{formatKes(selectedPayoutCampaign.financials.raisedAmountKes)}</strong></div>
              <div className={styles.summaryCard}><span>Pending payouts reserved</span><strong>{formatKes(selectedPayoutCampaign.financials.pendingPayoutAmountKes)}</strong></div>
              <div className={styles.summaryCard}><span>Confirmed payouts</span><strong>{formatKes(selectedPayoutCampaign.financials.paidOutAmountKes)}</strong></div>
              <div className={styles.summaryCard}><span>Available for payout</span><strong>{formatKes(selectedPayoutCampaign.financials.availableAmountKes)}</strong></div>
            </div>

            <div className={styles.payoutForms}>
              <form className={styles.payoutForm} onSubmit={verifyRecipient}>
                <h3>Verify a recipient</h3>
                <p className={styles.formHint}>Independently verify the person and M-Pesa account using your organization’s approved process. AfyaLink does not verify account ownership by sending a test transfer.</p>
                <label>Recipient type
                  <select value={recipientType} onChange={(event) => setRecipientType(event.target.value)}>
                    <option value="patient">Verified campaign patient</option>
                    <option value="facility">Campaign facility / hospital</option>
                  </select>
                </label>
                <label>Verified M-Pesa number
                  <input
                    required
                    type="tel"
                    autoComplete="off"
                    value={recipientVerification.phoneNumber}
                    onChange={(event) => setRecipientVerification({ ...recipientVerification, phoneNumber: event.target.value })}
                    placeholder="07XXXXXXXX or +2547XXXXXXXX"
                  />
                </label>
                <label>Verification record
                  <textarea
                    required
                    minLength="10"
                    maxLength="500"
                    rows="3"
                    value={recipientVerification.notes}
                    onChange={(event) => setRecipientVerification({ ...recipientVerification, notes: event.target.value })}
                    placeholder="Record how recipient identity and account ownership were checked; do not enter PINs."
                  />
                </label>
                <label className={styles.checkLabel}>
                  <input
                    type="checkbox"
                    required
                    checked={recipientVerification.confirmed}
                    onChange={(event) => setRecipientVerification({ ...recipientVerification, confirmed: event.target.checked })}
                  />
                  I confirm this recipient and M-Pesa number were independently verified.
                </label>
                <button className={styles.secondaryButton} disabled={verifyingRecipient || !selectedPayoutCampaignId}>
                  {verifyingRecipient ? 'Saving verification…' : 'Record verified recipient'}
                </button>
              </form>

              <form className={styles.payoutForm} onSubmit={createPayout}>
                <h3>Authorize and send payout</h3>
                <label>Verified recipient
                  <select
                    required
                    value={payoutForm.recipientId}
                    onChange={(event) => setPayoutForm({ ...payoutForm, recipientId: event.target.value })}
                  >
                    <option value="">Select a verified recipient</option>
                    {payoutRecipients.map((recipient) => (
                      <option key={recipient._id} value={recipient.recipientId}>
                        {recipient.recipientName} · {recipient.recipientType} · •••• {recipient.phoneLast4}
                      </option>
                    ))}
                  </select>
                </label>
                <label>Re-enter verified M-Pesa number
                  <input
                    required
                    type="tel"
                    autoComplete="off"
                    value={payoutForm.phoneNumber}
                    onChange={(event) => setPayoutForm({ ...payoutForm, phoneNumber: event.target.value })}
                    placeholder="07XXXXXXXX or +2547XXXXXXXX"
                  />
                </label>
                <label>Amount (KES)
                  <input
                    required
                    type="number"
                    min="1"
                    max={Math.min(150000, selectedPayoutCampaign.financials.availableAmountKes)}
                    step="1"
                    value={payoutForm.amountKes}
                    onChange={(event) => setPayoutForm({ ...payoutForm, amountKes: event.target.value })}
                  />
                </label>
                <label className={styles.checkLabel}>
                  <input
                    type="checkbox"
                    required
                    checked={payoutForm.confirmed}
                    onChange={(event) => setPayoutForm({ ...payoutForm, confirmed: event.target.checked })}
                  />
                  I am authorized to release these funds and confirm the campaign, recipient, number, and amount.
                </label>
                <button
                  className={styles.primaryButton}
                  disabled={!payoutsEnabled || sendingPayout || !payoutRecipients.length || selectedPayoutCampaign.financials.availableAmountKes < 1}
                >
                  {sendingPayout ? 'Submitting to Safaricom…' : 'Authorize and submit payout'}
                </button>
                <p className={styles.formHint}>The request remains pending until Safaricom confirms it. If the result is uncertain, do not submit another payout; reconcile the reference first.</p>
              </form>
            </div>
          </>
        ) : (
          <p className={styles.notice}>No verified fundraising campaigns are available for payout.</p>
        )}

        <h3 className={styles.subsectionHeading}>Payout transaction history</h3>
        {payouts.length === 0 ? (
          <p className={styles.notice}>No payout requests have been recorded.</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead><tr><th>Campaign</th><th>Recipient</th><th>Amount</th><th>Status</th><th>AfyaLink reference</th><th>Safaricom receipt / conversation</th><th>Requested by</th><th>Date</th></tr></thead>
              <tbody>
                {payouts.map((payout) => (
                  <tr key={payout._id}>
                    <td>{payout.campaign?.title || 'Campaign'}</td>
                    <td>{payout.recipientName} · •••• {payout.recipientPhoneLast4}</td>
                    <td>{formatKes(payout.amountKes)}</td>
                    <td><span className={`${styles.status} ${styles[payout.status]}`}>{payout.status}</span></td>
                    <td>{payout.reference}</td>
                    <td>{payout.providerTransactionId || payout.providerOriginatorConversationId || 'Awaiting provider reference'}</td>
                    <td>{payout.requestedBy?.fullName || 'Administrator'}</td>
                    <td>{new Date(payout.createdAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <h3 className={styles.subsectionHeading}>Financial audit trail</h3>
        {auditEntries.length === 0 ? (
          <p className={styles.notice}>No financial audit events have been recorded.</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead><tr><th>Action</th><th>Actor</th><th>Reference</th><th>Amount</th><th>Status</th><th>Recipient</th><th>Provider receipt</th><th>Date</th></tr></thead>
              <tbody>
                {auditEntries.map((entry) => (
                  <tr key={entry._id}>
                    <td>{entry.action.replace(/_/g, ' ')}</td>
                    <td>{entry.actor?.fullName || (entry.source === 'provider' ? 'Safaricom callback' : 'Administrator')}</td>
                    <td>{entry.reference || '—'}</td>
                    <td>{entry.amountKes == null ? '—' : formatKes(entry.amountKes)}</td>
                    <td>{entry.status || '—'}</td>
                    <td>{entry.recipientPhoneLast4 ? `${entry.recipientType} · •••• ${entry.recipientPhoneLast4}` : '—'}</td>
                    <td>{entry.providerTransactionId || '—'}</td>
                    <td>{new Date(entry.createdAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
};

export default FundraisingAdmin;
