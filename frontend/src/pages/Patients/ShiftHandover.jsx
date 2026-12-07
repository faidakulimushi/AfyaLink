import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useAuth } from '../../context/AuthContext';
import { patientService } from '../../services/patientService';
import { formatDateTime } from '../../utils/helpers';
import styles from './ShiftHandover.module.css';

const localDateTimeValue = (date = new Date()) => {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 16);
};

const ShiftHandover = () => {
  const { user } = useAuth();
  const [carePatients, setCarePatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [staff, setStaff] = useState([]);
  const [incomingStaff, setIncomingStaff] = useState('');
  const [shiftStartedAt, setShiftStartedAt] = useState(() => localDateTimeValue());
  const [shiftEndedAt, setShiftEndedAt] = useState(() => localDateTimeValue());
  const [notes, setNotes] = useState('');
  const [pendingTasks, setPendingTasks] = useState('');
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');

  const loadCarePatients = useCallback(async () => {
    setLoading(true);
    try {
      setCarePatients(await patientService.getActiveCarePatients());
      setPageError('');
    } catch (requestError) {
      setPageError(requestError.response?.data?.message || 'Unable to load current patient care.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadCarePatients(); }, [loadCarePatients]);

  const visiblePatients = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    if (!term) return carePatients;
    return carePatients.filter(({ patient, condition }) => (
      patient.fullName.toLocaleLowerCase().includes(term) ||
      patient._id.toLocaleLowerCase().includes(term) ||
      (condition || '').toLocaleLowerCase().includes(term)
    ));
  }, [carePatients, search]);

  const openHandoverForm = async (item) => {
    setSelectedPatient(item);
    setFormError('');
    setNotice('');
    setStaff([]);
    setIncomingStaff('');
    setNotes('');
    setPendingTasks((item.pendingTasks || []).join('\n'));
    setShiftStartedAt(localDateTimeValue());
    setShiftEndedAt(localDateTimeValue());
    setLoadingStaff(true);
    try {
      const availableStaff = await patientService.getHandoverStaff(item.patient._id);
      const otherStaff = availableStaff.filter((member) => member._id !== user?._id);
      setStaff(otherStaff);
      if (otherStaff.length === 0) {
        setFormError('No other active clinical staff are available at this patient’s facility.');
      }
    } catch (requestError) {
      setFormError(requestError.response?.data?.message || 'Unable to load incoming staff.');
    } finally {
      setLoadingStaff(false);
    }
  };

  const submitHandover = async (event) => {
    event.preventDefault();
    if (!selectedPatient) return;
    setSaving(true);
    setFormError('');
    setNotice('');
    try {
      await patientService.createHandover(selectedPatient.patient._id, {
        incomingStaff,
        shiftStartedAt: new Date(shiftStartedAt).toISOString(),
        shiftEndedAt: new Date(shiftEndedAt).toISOString(),
        notes,
        pendingTasks: pendingTasks.split(/\r?\n/).map((task) => task.trim()).filter(Boolean),
      });
      setSelectedPatient(null);
      setNotice(`Handover saved for ${selectedPatient.patient.fullName}.`);
      await loadCarePatients();
    } catch (requestError) {
      setFormError(requestError.response?.data?.message || 'Unable to save this shift handover.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>Staff shift handover</h1>
          <p>Review ongoing care and pass patient-specific notes and tasks to the next staff member.</p>
        </div>
        <button type="button" className="btn btn-outline" onClick={loadCarePatients}>
          Refresh
        </button>
      </header>

      {notice && <p className={styles.success} role="status">{notice}</p>}
      {pageError && <p className={styles.error} role="alert">{pageError}</p>}

      <label className={styles.search}>
        Search current care by patient name, patient ID, or condition
        <input
          className="form-control"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search patients or conditions"
        />
      </label>

      {loading ? (
        <LoadingSpinner fullPage />
      ) : visiblePatients.length === 0 ? (
        <p className={styles.empty}>
          {carePatients.length === 0
            ? 'No patients are currently marked as receiving care.'
            : 'No current-care patients match this search.'}
        </p>
      ) : (
        <section className={styles.patientList} aria-label="Patients receiving care">
          {visiblePatients.map((item) => (
            <article key={item.patient._id} className={styles.patientCard}>
              <div className={styles.cardHeader}>
                <div>
                  <h2>{item.patient.fullName}</h2>
                  <p className={styles.patientId}>Patient ID: {item.patient._id}</p>
                </div>
                <span className={styles.status}>Currently receiving care</span>
              </div>

              <dl className={styles.summary}>
                <div><dt>Condition / diagnosis</dt><dd>{item.condition || 'Not recorded'}</dd></div>
                <div><dt>Last treatment / event</dt><dd>{formatDateTime(item.lastTreatmentAt)}</dd></div>
                <div><dt>Treatment progress</dt><dd>{item.treatment || 'No treatment notes recorded'}</dd></div>
                <div><dt>Medication</dt><dd>{item.medication || 'No medication recorded'}</dd></div>
              </dl>

              <div className={styles.tasks}>
                <h3>Pending tasks</h3>
                {item.pendingTasks?.length ? (
                  <ul>{item.pendingTasks.map((task, index) => <li key={`${task}-${index}`}>{task}</li>)}</ul>
                ) : <p>No pending tasks recorded.</p>}
              </div>

              {item.latestHandover && (
                <div className={styles.lastHandover}>
                  <strong>Latest handover · {formatDateTime(item.latestHandover.handedOverAt)}</strong>
                  <p>{item.latestHandover.notes}</p>
                  <small>
                    From {item.latestHandover.outgoingStaff?.fullName || 'Staff member'} to{' '}
                    {item.latestHandover.incomingStaff?.fullName || 'Staff member'}
                  </small>
                </div>
              )}

              <div className={styles.actions}>
                <Link to={`/patients/${item.patient._id}`} className="btn btn-outline">Open medical record</Link>
                <button type="button" className="btn btn-primary" onClick={() => openHandoverForm(item)}>
                  Record handover
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

      {selectedPatient && (
        <div className={styles.modalBackdrop} role="presentation">
          <form className={styles.form} onSubmit={submitHandover} aria-labelledby="handover-form-title">
            <h2 id="handover-form-title">Handover · {selectedPatient.patient.fullName}</h2>
            <p className={styles.formHint}>You are recorded as the outgoing staff member.</p>
            {formError && <p className={styles.error} role="alert">{formError}</p>}
            <label>
              Incoming clinical staff
              <select
                className="form-control"
                required
                value={incomingStaff}
                onChange={(event) => setIncomingStaff(event.target.value)}
                disabled={loadingStaff || staff.length === 0}
              >
                <option value="">Select staff member</option>
                {staff.map((member) => (
                  <option key={member._id} value={member._id}>
                    {member.fullName} · {member.role.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </label>
            <div className={styles.dateFields}>
              <label>
                Shift started
                <input className="form-control" type="datetime-local" required value={shiftStartedAt} onChange={(event) => setShiftStartedAt(event.target.value)} />
              </label>
              <label>
                Shift ended / handover
                <input className="form-control" type="datetime-local" required value={shiftEndedAt} onChange={(event) => setShiftEndedAt(event.target.value)} />
              </label>
            </div>
            <label>
              Handover notes
              <textarea className="form-control" required maxLength={4000} rows={4} value={notes} onChange={(event) => setNotes(event.target.value)} />
            </label>
            <label>
              Pending medical tasks (one per line)
              <textarea className="form-control" rows={3} value={pendingTasks} onChange={(event) => setPendingTasks(event.target.value)} />
            </label>
            <div className={styles.formActions}>
              <button type="button" className="btn btn-outline" onClick={() => setSelectedPatient(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={saving || loadingStaff || staff.length === 0}>
                {saving ? 'Saving handover…' : 'Save handover'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default ShiftHandover;
