import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { patientService } from '../../services/patientService';
import styles from './NewPatient.module.css';

const NewPatient = () => {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm();

  const onSubmit = async (data) => {
    setSubmitting(true);
    try {
      await patientService.create(data);
      toast.success('Patient registered successfully!');
      navigate('/patients');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to register patient.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title}>Register New Patient</h1>
        <p className={styles.subtitle}>Fill in the patient's details below</p>

        <form onSubmit={handleSubmit(onSubmit)}>
          <div className={styles.grid}>
            <div className="form-group">
              <label className="form-label">Full Name *</label>
              <input
                type="text"
                className="form-control"
                placeholder="Patient's full name"
                {...register('fullName', { required: 'Full name is required' })}
              />
              {errors.fullName && <span className="form-error">{errors.fullName.message}</span>}
            </div>

            <div className="form-group">
              <label className="form-label">Age *</label>
              <input
                type="number"
                className="form-control"
                placeholder="Age in years"
                min={0}
                max={150}
                {...register('age', {
                  required: 'Age is required',
                  min: { value: 0, message: 'Age cannot be negative' },
                  max: { value: 150, message: 'Invalid age' },
                })}
              />
              {errors.age && <span className="form-error">{errors.age.message}</span>}
            </div>

            <div className="form-group">
              <label className="form-label">Gender *</label>
              <select className="form-control" {...register('gender', { required: 'Gender is required' })}>
                <option value="">Select Gender</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
              {errors.gender && <span className="form-error">{errors.gender.message}</span>}
            </div>

            <div className="form-group">
              <label className="form-label">Phone Number</label>
              <input
                type="tel"
                className="form-control"
                placeholder="+254 700 000 000"
                {...register('phone')}
              />
            </div>
          </div>

          <div className="form-group mt-4">
            <label className="form-label">Camp Location *</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g., Kakuma Block A"
              {...register('campLocation', { required: 'Camp location is required' })}
            />
            {errors.campLocation && <span className="form-error">{errors.campLocation.message}</span>}
          </div>

          <div className={styles.actions}>
            <button type="button" className="btn btn-outline" onClick={() => navigate(-1)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Registering...' : 'Register Patient'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default NewPatient;
