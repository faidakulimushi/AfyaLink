import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { referralService } from '../../services/referralService';
import { patientService } from '../../services/patientService';
import styles from './NewReferral.module.css';

const NewReferral = () => {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const { register, handleSubmit, formState: { errors }, setValue } = useForm();

  const searchPatients = async (e) => {
    const q = e.target.value.trim();
    if (q.length < 2) { setSearchResults([]); return; }
    try {
      const result = await patientService.getAll({ search: q, limit: 5 });
      setSearchResults(result.data);
    } catch {
      // silently fail
    }
  };

  const selectPatient = (patient) => {
    setSelectedPatient(patient);
    setSearchResults([]);
    setValue('patient', patient._id);
  };

  const onSubmit = async (data) => {
    if (!selectedPatient) { toast.error('Please select a patient.'); return; }
    setSubmitting(true);
    try {
      await referralService.create(data);
      toast.success('Referral created successfully!');
      navigate('/referrals');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create referral.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title}>Create Referral</h1>
        <p className={styles.subtitle}>Complete the form to refer a patient to another facility</p>

        <form onSubmit={handleSubmit(onSubmit)}>
          <div className="form-group">
            <label className="form-label">Search Patient *</label>
            <input type="text" className="form-control" placeholder="Type patient name..." onChange={searchPatients} />
            {searchResults.length > 0 && (
              <div className={styles.searchResults}>
                {searchResults.map((p) => (
                  <div key={p._id} className={styles.searchItem} onClick={() => selectPatient(p)}>
                    <strong>{p.fullName}</strong>
                    <span>{p.age} yrs • {p.campLocation}</span>
                  </div>
                ))}
              </div>
            )}
            {selectedPatient && (
              <div className={styles.selected}>
                ✅ <strong>{selectedPatient.fullName}</strong> — {selectedPatient.campLocation}
              </div>
            )}
            <input type="hidden" {...register('patient', { required: 'Patient is required' })} />
            {errors.patient && <span className="form-error">{errors.patient.message}</span>}
          </div>

          <div className="form-group mt-4">
            <label className="form-label">Destination Facility *</label>
            <input type="text" className="form-control" placeholder="Hospital or clinic name" {...register('destinationFacility', { required: 'Destination is required' })} />
            {errors.destinationFacility && <span className="form-error">{errors.destinationFacility.message}</span>}
          </div>

          <div className="form-group mt-4">
            <label className="form-label">Referral Date *</label>
            <input type="date" className="form-control" {...register('referralDate', { required: 'Referral date is required' })} />
            {errors.referralDate && <span className="form-error">{errors.referralDate.message}</span>}
          </div>

          <div className="form-group mt-4">
            <label className="form-label">Reason for Referral</label>
            <textarea className="form-control" rows={3} placeholder="Why is this patient being referred?" {...register('reason')} />
          </div>

          <div className="form-group mt-4">
            <label className="form-label">Additional Notes</label>
            <textarea className="form-control" rows={2} {...register('notes')} />
          </div>

          <div className={styles.actions}>
            <button type="button" className="btn btn-outline" onClick={() => navigate(-1)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Creating...' : 'Create Referral'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default NewReferral;
