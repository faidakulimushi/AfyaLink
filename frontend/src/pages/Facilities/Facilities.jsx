import { useCallback, useEffect, useState } from 'react';
import { MdAdd, MdBusiness, MdEdit, MdRefresh } from 'react-icons/md';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useAuth } from '../../context/AuthContext';
import { facilityService } from '../../services/facilityService';
import styles from './Facilities.module.css';

const EMPTY_FORM = {
  name: '',
  code: '',
  type: 'clinic',
  location: '',
  physicalAddress: '',
  contactNumber: '',
  email: '',
};

const FACILITY_TYPES = ['clinic', 'hospital', 'medical_centre', 'pharmacy', 'other'];

const Facilities = () => {
  const { hasRole } = useAuth();
  const isMainAdmin = hasRole('super_admin');
  const [facilities, setFacilities] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadFacilities = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setFacilities(await facilityService.getAll());
    } catch (requestError) {
      setError(requestError?.response?.data?.message || 'Unable to load facilities.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFacilities();
  }, [loadFacilities]);

  const startEditing = (facility) => {
    setEditingId(facility._id);
    setFormOpen(true);
    setForm({
      name: facility.name || '',
      code: facility.code || '',
      type: facility.type || 'clinic',
      location: facility.location || '',
      physicalAddress: facility.physicalAddress || '',
      contactNumber: facility.contactNumber || '',
      email: facility.email || '',
    });
    setNotice('');
  };

  const resetForm = () => {
    setEditingId(null);
    setFormOpen(false);
    setForm(EMPTY_FORM);
  };

  const saveFacility = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const payload = { ...form };
      if (editingId) {
        await facilityService.update(editingId, payload);
        setNotice('Facility details updated.');
      } else {
        await facilityService.create(payload);
        setNotice('Facility created.');
      }
      resetForm();
      await loadFacilities();
    } catch (requestError) {
      setError(requestError?.response?.data?.message || 'Unable to save facility.');
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (facility) => {
    const status = facility.status === 'active' ? 'suspended' : 'active';
    setError('');
    setNotice('');
    try {
      await facilityService.updateStatus(facility._id, status);
      setNotice(`${facility.name} is now ${status}.`);
      await loadFacilities();
    } catch (requestError) {
      setError(requestError?.response?.data?.message || 'Unable to update facility status.');
    }
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Facilities</h1>
          <p className={styles.subtitle}>
            {isMainAdmin ? 'Manage facilities and their operational status.' : 'Your assigned facility.'}
          </p>
        </div>
        <div className={styles.actions}>
          <button type="button" className="btn btn-outline" onClick={loadFacilities}>
            <MdRefresh size={18} /> Refresh
          </button>
          {isMainAdmin && !formOpen && (
            <button type="button" className="btn btn-primary" onClick={() => { setFormOpen(true); setNotice(''); }}>
              <MdAdd size={18} /> Add Facility
            </button>
          )}
        </div>
      </header>

      {error && <div className={styles.messageError} role="alert">{error}</div>}
      {notice && <div className={styles.messageSuccess} role="status">{notice}</div>}

      {formOpen && (isMainAdmin || editingId) && (
        <form className={styles.formCard} onSubmit={saveFacility}>
          <h2>{editingId ? 'Edit facility' : 'Add a facility'}</h2>
          <div className={styles.formGrid}>
            <label>
              Facility name
              <input className="form-control" required maxLength={120} value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })} />
            </label>
            <label>
              Facility code
              <input className="form-control" required maxLength={30} disabled={Boolean(editingId)}
                pattern="[A-Za-z0-9-]+" value={form.code}
                onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })} />
            </label>
            <label>
              Facility type
              <select className="form-control" value={form.type}
                onChange={(event) => setForm({ ...form, type: event.target.value })}>
                {FACILITY_TYPES.map((type) => (
                  <option key={type} value={type}>{type.replace('_', ' ')}</option>
                ))}
              </select>
            </label>
            <label>
              Location
              <input className="form-control" required maxLength={200} value={form.location}
                onChange={(event) => setForm({ ...form, location: event.target.value })} />
            </label>
            <label>
              Physical address
              <input className="form-control" maxLength={300} value={form.physicalAddress}
                onChange={(event) => setForm({ ...form, physicalAddress: event.target.value })} />
            </label>
            <label>
              Contact number
              <input className="form-control" maxLength={30} value={form.contactNumber}
                onChange={(event) => setForm({ ...form, contactNumber: event.target.value })} />
            </label>
            <label>
              Facility email
              <input className="form-control" type="email" value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })} />
            </label>
          </div>
          <div className={styles.formActions}>
            <button type="button" className="btn btn-outline" onClick={resetForm}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create facility'}
            </button>
          </div>
        </form>
      )}

      {loading ? <LoadingSpinner fullPage /> : facilities.length === 0 ? (
        <div className={styles.empty}>
          <MdBusiness size={38} />
          <p>No facilities are available.</p>
        </div>
      ) : (
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr><th>Name</th><th>Code</th><th>Type</th><th>Location</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {facilities.map((facility) => (
                <tr key={facility._id}>
                  <td>{facility.name}{facility.isDefault && <span className={styles.defaultTag}>Default</span>}</td>
                  <td>{facility.code}</td>
                  <td className={styles.capitalize}>{facility.type.replace('_', ' ')}</td>
                  <td>{facility.location}</td>
                  <td><span className={`${styles.status} ${styles[facility.status]}`}>{facility.status}</span></td>
                  <td>
                    <div className={styles.rowActions}>
                      <button type="button" className="btn btn-outline" onClick={() => startEditing(facility)}>
                        <MdEdit size={16} /> Edit
                      </button>
                      {isMainAdmin && !facility.isDefault && (
                        <button type="button" className="btn btn-outline" onClick={() => changeStatus(facility)}>
                          {facility.status === 'active' ? 'Suspend' : 'Activate'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default Facilities;
