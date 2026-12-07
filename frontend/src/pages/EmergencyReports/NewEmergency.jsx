import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { emergencyService } from '../../services/emergencyService';
import { patientService } from '../../services/patientService';
import { PRIORITY_LABELS } from '../../utils/constants';
import styles from './NewEmergency.module.css';

const NewEmergency = () => {
  const navigate = useNavigate();
  const [searchResults, setSearchResults] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [searching, setSearching] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm();

  const searchPatients = async (e) => {
    const q = e.target.value.trim();
    if (q.length < 2) { setSearchResults([]); return; }
    setSearching(true);
    try {
      const result = await patientService.getAll({ search: q, limit: 5 });
      setSearchResults(result.data);
    } catch {
      // silently fail
    } finally {
      setSearching(false);
    }
  };

  const selectPatient = (patient) => {
    setSelectedPatient(patient);
    setSearchResults([]);
  };

  const onSubmit = async (data) => {
    if (!selectedPatient) {
      toast.error('Please select a patient.');
      return;
    }
    setSubmitting(true);
    try {
      await emergencyService.create({ ...data, patient: selectedPatient._id });
      toast.success('Emergency case reported successfully!');
      navigate('/emergency');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to report emergency.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title}>🚨 Report Emergency</h1>
        <p className={styles.subtitle}>Fill in the details to report an emergency case</p>

        <form onSubmit={handleSubmit(onSubmit)}>
          {/* Patient Search */}
          <div className="form-group">
            <label className="form-label">Search Patient *</label>
            <input
              type="text"
              className="form-control"
              placeholder="Type patient name to search..."
              onChange={searchPatients}
            />
            {searching && <p className={styles.hint}>Searching...</p>}
            {searchResults.length > 0 && (
              <div className={styles.searchResults}>
                {searchResults.map((p) => (
                  <div key={p._id} className={styles.searchItem} onClick={() => selectPatient(p)}>
                    <strong>{p.fullName}</strong>
                    <span>{p.age} yrs • {p.gender} • {p.campLocation}</span>
                  </div>
                ))}
              </div>
            )}
            {selectedPatient && (
              <div className={styles.selectedPatient}>
                ✅ <strong>{selectedPatient.fullName}</strong> — {selectedPatient.campLocation}
                <button type="button" className={styles.clearBtn} onClick={() => setSelectedPatient(null)}>
                  ✕
                </button>
              </div>
            )}

          </div>

          {/* Priority Level */}
          <div className="form-group mt-4">
            <label className="form-label">Priority Level *</label>
            <select
              className="form-control"
              {...register('priorityLevel', { required: 'Priority level is required' })}
            >
              <option value="">Select Priority</option>
              {Object.entries(PRIORITY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
            {errors.priorityLevel && <span className="form-error">{errors.priorityLevel.message}</span>}
          </div>

          {/* Symptoms */}
          <div className="form-group mt-4">
            <label className="form-label">Symptoms / Description *</label>
            <textarea
              className="form-control"
              rows={4}
              placeholder="Describe the symptoms and situation..."
              {...register('symptoms', { required: 'Symptoms description is required' })}
            />
            {errors.symptoms && <span className="form-error">{errors.symptoms.message}</span>}
          </div>

          {/* Location */}
          <div className="form-group mt-4">
            <label className="form-label">Current Location</label>
            <input
              type="text"
              className="form-control"
              placeholder="Block A, Section 3..."
              {...register('location')}
            />
          </div>

          {/* Notes */}
          <div className="form-group mt-4">
            <label className="form-label">Additional Notes</label>
            <textarea
              className="form-control"
              rows={3}
              placeholder="Any other relevant information..."
              {...register('notes')}
            />
          </div>

          <div className={styles.actions}>
            <button type="button" className="btn btn-outline" onClick={() => navigate(-1)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-danger" disabled={submitting}>
              {submitting ? 'Reporting...' : '🚨 Submit Emergency Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default NewEmergency;
