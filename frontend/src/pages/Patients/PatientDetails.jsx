import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useAuth } from '../../context/AuthContext';
import { patientService } from '../../services/patientService';
import { formatDate, formatDateTime } from '../../utils/helpers';
import styles from './PatientDetails.module.css';

const EMPTY_VISIT = {
  eventType: 'clinical_visit',
  occurredAt: '',
  careStatus: 'ongoing',
  symptoms: '',
  diagnosis: '',
  temperatureC: '',
  bloodPressureSystolic: '',
  bloodPressureDiastolic: '',
  heartRateBpm: '',
  respiratoryRate: '',
  oxygenSaturationPercent: '',
  weightKg: '',
  allergies: '',
  medicalHistory: '',
  testsAndResults: '',
  medication: '',
  treatment: '',
  followUpPlan: '',
  pendingTasks: '',
};

const EVENT_LABELS = {
  clinical_visit: 'Clinical visit',
  diagnosis: 'Diagnosis',
  treatment: 'Treatment',
  medication: 'Medication',
  medical_review: 'Medical review',
  lab_result: 'Laboratory result',
  admission: 'Admission',
  discharge: 'Discharge',
  staff_note: 'Staff note',
  registration: 'Patient registration',
  emergency: 'Emergency report',
  referral: 'Referral',
  handover: 'Shift handover',
};

const localDateTimeValue = () => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
};

const createEmptyVisit = () => ({
  ...EMPTY_VISIT,
  occurredAt: localDateTimeValue(),
});

const VITAL_FIELDS = [
  { name: 'temperatureC', label: 'Temperature (°C)', min: 25, max: 45, step: 0.1 },
  { name: 'bloodPressureSystolic', label: 'Blood pressure systolic (mmHg)', min: 0, max: 300 },
  { name: 'bloodPressureDiastolic', label: 'Blood pressure diastolic (mmHg)', min: 0, max: 300 },
  { name: 'heartRateBpm', label: 'Heart rate (bpm)', min: 0, max: 300 },
  { name: 'respiratoryRate', label: 'Respiratory rate (/min)', min: 0, max: 120 },
  { name: 'oxygenSaturationPercent', label: 'Oxygen saturation (%)', min: 0, max: 100 },
  { name: 'weightKg', label: 'Weight (kg)', min: 0, max: 500, step: 0.1 },
];

const TEXT_FIELDS = [
  { name: 'allergies', label: 'Allergies', rows: 2 },
  { name: 'medicalHistory', label: 'Relevant medical history', rows: 2 },
  { name: 'testsAndResults', label: 'Tests and results', rows: 3 },
  { name: 'medication', label: 'Medication and dosage', rows: 2 },
  { name: 'treatment', label: 'Treatment and care notes', rows: 3 },
  { name: 'followUpPlan', label: 'Follow-up plan', rows: 2 },
];

const formatVitals = (vitals = {}) => VITAL_FIELDS
  .filter(({ name }) => vitals[name] !== undefined && vitals[name] !== null)
  .map(({ name, label }) => `${label}: ${vitals[name]}`)
  .join(' · ');

const PatientDetails = () => {
  const { id } = useParams();
  const { hasRole } = useAuth();
  const canViewAudit = hasRole('super_admin', 'facility_admin');
  const [patient, setPatient] = useState(null);
  const [emergencyCases, setEmergencyCases] = useState([]);
  const [clinicalVisits, setClinicalVisits] = useState([]);
  const [referrals, setReferrals] = useState([]);
  const [handovers, setHandovers] = useState([]);
  const [auditEntries, setAuditEntries] = useState([]);
  const [auditError, setAuditError] = useState('');
  const [visitForm, setVisitForm] = useState(createEmptyVisit);
  const [visitFormOpen, setVisitFormOpen] = useState(false);
  const [savingVisit, setSavingVisit] = useState(false);
  const [visitError, setVisitError] = useState('');
  const [visitNotice, setVisitNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    patientService.getById(id)
      .then((record) => {
        if (cancelled) return;
        setPatient(record.patient);
        setEmergencyCases(record.emergencyCases || []);
        setClinicalVisits(record.clinicalVisits || []);
        setReferrals(record.referrals || []);
        setHandovers(record.handovers || []);
      })
      .catch((requestError) => {
        if (cancelled) return;
        setError(requestError.response?.data?.message || 'Unable to load this patient record.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!canViewAudit || !patient) return undefined;
    let cancelled = false;
    setAuditError('');
    patientService.getAudit(id)
      .then((entries) => {
        if (!cancelled) setAuditEntries(entries);
      })
      .catch((requestError) => {
        if (!cancelled) {
          setAuditError(requestError.response?.data?.message || 'Unable to load the access audit.');
        }
      });
    return () => { cancelled = true; };
  }, [canViewAudit, id, patient]);

  const timeline = useMemo(() => {
    const items = [];
    if (patient) {
      items.push({
        id: `registration-${patient._id}`,
        type: 'registration',
        occurredAt: patient.createdAt,
        staff: patient.registeredBy?.fullName,
        summary: 'Patient registered',
      });
    }
    clinicalVisits.forEach((visit) => items.push({
      id: `visit-${visit._id}`,
      type: visit.eventType || 'clinical_visit',
      occurredAt: visit.occurredAt || visit.createdAt,
      staff: visit.recordedBy?.fullName,
      visit,
    }));
    emergencyCases.forEach((item) => items.push({
      id: `emergency-${item._id}`,
      type: 'emergency',
      occurredAt: item.reportedAt || item.createdAt,
      staff: item.reportedBy?.fullName,
      emergency: item,
    }));
    referrals.forEach((item) => items.push({
      id: `referral-${item._id}`,
      type: 'referral',
      occurredAt: item.referralDate || item.createdAt,
      staff: item.createdBy?.fullName,
      referral: item,
    }));
    handovers.forEach((item) => items.push({
      id: `handover-${item._id}`,
      type: 'handover',
      occurredAt: item.handedOverAt || item.createdAt,
      staff: item.outgoingStaff?.fullName,
      handover: item,
    }));
    return items.sort((left, right) => (
      new Date(right.occurredAt || 0) - new Date(left.occurredAt || 0)
    ));
  }, [patient, clinicalVisits, emergencyCases, referrals, handovers]);

  const submitVisit = async (event) => {
    event.preventDefault();
    setSavingVisit(true);
    setVisitError('');
    setVisitNotice('');

    const vitals = {};
    VITAL_FIELDS.forEach(({ name }) => {
      if (visitForm[name] !== '') vitals[name] = Number(visitForm[name]);
    });

    const payload = {
      eventType: visitForm.eventType,
      occurredAt: new Date(visitForm.occurredAt).toISOString(),
      careStatus: visitForm.careStatus,
      symptoms: visitForm.symptoms,
      diagnosis: visitForm.diagnosis,
      pendingTasks: visitForm.pendingTasks.split(/\r?\n/).map((task) => task.trim()).filter(Boolean),
      ...(Object.keys(vitals).length > 0 ? { vitals } : {}),
      ...TEXT_FIELDS.reduce((fields, { name }) => ({ ...fields, [name]: visitForm[name] }), {}),
    };

    try {
      const visit = await patientService.createVisit(id, payload);
      setClinicalVisits((previous) => [visit, ...previous]);
      setVisitForm(createEmptyVisit());
      setVisitFormOpen(false);
      setVisitNotice('Clinical visit saved to this patient record.');
    } catch (requestError) {
      setVisitError(requestError.response?.data?.message || 'Unable to save the clinical visit.');
    } finally {
      setSavingVisit(false);
    }
  };

  if (loading) return <LoadingSpinner fullPage />;

  return (
    <div className={styles.page}>
      <Link to="/patients" className="btn btn-outline">Back to patients</Link>

      {error ? (
        <p className={styles.error} role="alert">{error}</p>
      ) : (
        <>
          <header className={styles.header}>
            <div>
              <h1 className={styles.title}>{patient.fullName}</h1>
              <p className={styles.subtitle}>Patient ID: {patient._id}</p>
            </div>
            <div className={styles.headerActions}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  setVisitFormOpen((open) => !open);
                  setVisitError('');
                  setVisitNotice('');
                }}
              >
                {visitFormOpen ? 'Cancel visit' : 'Record clinical visit'}
              </button>
              <Link to="/emergency/new" className="btn btn-primary">Report emergency</Link>
            </div>
          </header>

          {visitNotice && <p className={styles.success} role="status">{visitNotice}</p>}
          {visitFormOpen && (
            <form className={styles.card} onSubmit={submitVisit}>
              <h2 className={styles.sectionTitle}>Record a clinical visit</h2>
              <p className={styles.formHint}>
                Add a dated event to the permanent record. The selected event time and your staff account are saved.
              </p>
              {visitError && <p className={styles.error} role="alert">{visitError}</p>}
              <div className={styles.formGrid}>
                <label>
                  Medical event
                  <select
                    className="form-control"
                    value={visitForm.eventType}
                    onChange={(event) => setVisitForm({ ...visitForm, eventType: event.target.value })}
                  >
                    {Object.entries(EVENT_LABELS)
                      .filter(([type]) => !['registration', 'emergency', 'referral', 'handover'].includes(type))
                      .map(([type, label]) => <option key={type} value={type}>{label}</option>)}
                  </select>
                </label>
                <label>
                  Event date and time
                  <input
                    className="form-control"
                    type="datetime-local"
                    required
                    value={visitForm.occurredAt}
                    onChange={(event) => setVisitForm({ ...visitForm, occurredAt: event.target.value })}
                  />
                </label>
                <label>
                  Care status
                  <select
                    className="form-control"
                    value={visitForm.careStatus}
                    onChange={(event) => setVisitForm({ ...visitForm, careStatus: event.target.value })}
                  >
                    <option value="ongoing">Ongoing care</option>
                    <option value="completed">Care completed</option>
                  </select>
                </label>
                <label className={styles.fullWidth}>
                  Symptoms / reason for visit *
                  <textarea
                    className="form-control"
                    name="symptoms"
                    required
                    maxLength={2000}
                    rows={3}
                    value={visitForm.symptoms}
                    onChange={(event) => setVisitForm({ ...visitForm, symptoms: event.target.value })}
                  />
                </label>
                <label className={styles.fullWidth}>
                  Diagnosis (staff-entered)
                  <textarea
                    className="form-control"
                    name="diagnosis"
                    maxLength={1000}
                    rows={2}
                    value={visitForm.diagnosis}
                    onChange={(event) => setVisitForm({ ...visitForm, diagnosis: event.target.value })}
                  />
                </label>
                {VITAL_FIELDS.map(({ name, label, min, max, step = 1 }) => (
                  <label key={name}>
                    {label}
                    <input
                      className="form-control"
                      type="number"
                      name={name}
                      min={min}
                      max={max}
                      step={step}
                      value={visitForm[name]}
                      onChange={(event) => setVisitForm({ ...visitForm, [name]: event.target.value })}
                    />
                  </label>
                ))}
                {TEXT_FIELDS.map(({ name, label, rows }) => (
                  <label key={name} className={styles.fullWidth}>
                    {label}
                    <textarea
                      className="form-control"
                      name={name}
                      rows={rows}
                      value={visitForm[name]}
                      onChange={(event) => setVisitForm({ ...visitForm, [name]: event.target.value })}
                    />
                  </label>
                ))}
                <label className={styles.fullWidth}>
                  Pending medical tasks (one per line)
                  <textarea
                    className="form-control"
                    rows={3}
                    value={visitForm.pendingTasks}
                    onChange={(event) => setVisitForm({ ...visitForm, pendingTasks: event.target.value })}
                  />
                </label>
              </div>
              <div className={styles.formActions}>
                <button type="submit" className="btn btn-primary" disabled={savingVisit}>
                  {savingVisit ? 'Saving…' : 'Save visit'}
                </button>
              </div>
            </form>
          )}

          <section className={styles.card} aria-labelledby="patient-information">
            <h2 id="patient-information" className={styles.sectionTitle}>Patient information</h2>
            <dl className={styles.details}>
              <div><dt>Patient ID</dt><dd className={styles.patientId}>{patient._id}</dd></div>
              <div><dt>Age</dt><dd>{patient.age}</dd></div>
              <div><dt>Gender</dt><dd className={styles.capitalize}>{patient.gender}</dd></div>
              <div><dt>Phone</dt><dd>{patient.phone || 'Not recorded'}</dd></div>
              <div><dt>Camp location</dt><dd>{patient.campLocation}</dd></div>
              <div><dt>Registered</dt><dd>{formatDate(patient.createdAt)}</dd></div>
              <div>
                <dt>Registered by</dt>
                <dd>{patient.registeredBy?.fullName || 'Not recorded'}</dd>
              </div>
            </dl>
          </section>

          <section className={styles.history} aria-labelledby="patient-timeline">
            <div className={styles.historyHeading}>
              <h2 id="patient-timeline" className={styles.sectionTitle}>Complete medical timeline</h2>
              <span>{timeline.length} events · newest first</span>
            </div>
            {timeline.length === 0 ? (
              <p className={styles.empty}>No medical events have been recorded for this patient.</p>
            ) : (
              timeline.map((item) => (
                <article key={item.id} className={`${styles.card} ${styles.timelineCard}`}>
                  <div className={styles.recordHeading}>
                    <h3>{EVENT_LABELS[item.type] || 'Medical event'}</h3>
                    <span>{formatDateTime(item.occurredAt)}</span>
                  </div>
                  <p className={styles.timelineStaff}>
                    Recorded by {item.staff || 'Staff member'}
                    {item.visit?.careStatus && ` · Care ${item.visit.careStatus}`}
                  </p>
                  {item.summary && <p>{item.summary}</p>}
                  {item.visit && (
                    <dl className={styles.details}>
                      <div className={styles.fullWidth}><dt>Symptoms / reason</dt><dd>{item.visit.symptoms}</dd></div>
                      {item.visit.diagnosis && <div className={styles.fullWidth}><dt>Diagnosis / condition</dt><dd>{item.visit.diagnosis}</dd></div>}
                      {formatVitals(item.visit.vitals) && <div className={styles.fullWidth}><dt>Vitals</dt><dd>{formatVitals(item.visit.vitals)}</dd></div>}
                      {TEXT_FIELDS.map(({ name, label }) => item.visit[name] && (
                        <div key={name} className={styles.fullWidth}><dt>{label}</dt><dd>{item.visit[name]}</dd></div>
                      ))}
                      {item.visit.pendingTasks?.length > 0 && (
                        <div className={styles.fullWidth}><dt>Pending tasks</dt><dd>{item.visit.pendingTasks.join(' · ')}</dd></div>
                      )}
                    </dl>
                  )}
                  {item.emergency && (
                    <dl className={styles.details}>
                      <div className={styles.fullWidth}><dt>Reported symptoms</dt><dd>{item.emergency.symptoms}</dd></div>
                      <div><dt>Priority / status</dt><dd className={styles.capitalize}>{item.emergency.priorityLevel} · {item.emergency.status.replace(/_/g, ' ')}</dd></div>
                      {item.emergency.notes && <div className={styles.fullWidth}><dt>Notes</dt><dd>{item.emergency.notes}</dd></div>}
                      {item.emergency.assignedTo && <div><dt>Assigned to</dt><dd>{item.emergency.assignedTo.fullName}</dd></div>}
                    </dl>
                  )}
                  {item.referral && (
                    <dl className={styles.details}>
                      <div><dt>Destination</dt><dd>{item.referral.destinationFacility}</dd></div>
                      <div><dt>Status</dt><dd className={styles.capitalize}>{item.referral.status}</dd></div>
                      {item.referral.reason && <div className={styles.fullWidth}><dt>Reason</dt><dd>{item.referral.reason}</dd></div>}
                      {item.referral.notes && <div className={styles.fullWidth}><dt>Notes</dt><dd>{item.referral.notes}</dd></div>}
                    </dl>
                  )}
                  {item.handover && (
                    <dl className={styles.details}>
                      <div><dt>Outgoing staff</dt><dd>{item.handover.outgoingStaff?.fullName || 'Not recorded'}</dd></div>
                      <div><dt>Incoming staff</dt><dd>{item.handover.incomingStaff?.fullName || 'Not recorded'}</dd></div>
                      <div><dt>Shift started</dt><dd>{formatDateTime(item.handover.shiftStartedAt)}</dd></div>
                      <div><dt>Shift ended</dt><dd>{formatDateTime(item.handover.shiftEndedAt)}</dd></div>
                      <div className={styles.fullWidth}><dt>Handover notes</dt><dd>{item.handover.notes}</dd></div>
                      {item.handover.pendingTasks?.length > 0 && (
                        <div className={styles.fullWidth}><dt>Pending tasks</dt><dd>{item.handover.pendingTasks.join(' · ')}</dd></div>
                      )}
                    </dl>
                  )}
                </article>
              ))
            )}
          </section>

          {canViewAudit && (
            <section className={styles.history} aria-labelledby="patient-audit">
              <div className={styles.historyHeading}>
                <h2 id="patient-audit" className={styles.sectionTitle}>Patient record access audit</h2>
                <span>{auditEntries.length} recent events</span>
              </div>
              {auditError && <p className={styles.error} role="alert">{auditError}</p>}
              {auditEntries.map((entry) => (
                <article key={entry._id} className={styles.auditEntry}>
                  <strong>{entry.performedBy?.fullName || 'Staff member'}</strong>
                  <span>{entry.action.replace(/_/g, ' ')}</span>
                  <time>{formatDateTime(entry.createdAt)}</time>
                </article>
              ))}
            </section>
          )}
        </>
      )}
    </div>
  );
};

export default PatientDetails;
