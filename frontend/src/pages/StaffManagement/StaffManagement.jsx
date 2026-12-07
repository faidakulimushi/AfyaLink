import { useCallback, useEffect, useMemo, useState } from 'react';
import { MdAdd, MdRefresh } from 'react-icons/md';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useAuth } from '../../context/AuthContext';
import { facilityService } from '../../services/facilityService';
import { adminService } from '../../services/userService';
import { ROLE_LABELS, ROLES } from '../../utils/constants';
import styles from './StaffManagement.module.css';

const STAFF_ROLES = [
  ROLES.FACILITY_ADMIN,
  ROLES.DOCTOR,
  ROLES.NURSE,
  ROLES.PHARMACIST,
  ROLES.RECEPTIONIST,
  ROLES.LABORATORY_TECHNICIAN,
  ROLES.COMMUNITY_HEALTH_WORKER,
  ROLES.HEALTHCARE_WORKER,
];

const EMPTY_FORM = {
  fullName: '',
  email: '',
  password: '',
  role: ROLES.DOCTOR,
  facilityId: '',
};

const StaffManagement = () => {
  const { user, hasRole } = useAuth();
  const isMainAdmin = hasRole('super_admin');
  const [users, setUsers] = useState([]);
  const [facilities, setFacilities] = useState([]);
  const [selectedFacilityId, setSelectedFacilityId] = useState('all');
  const [roleDrafts, setRoleDrafts] = useState({});
  const [form, setForm] = useState(EMPTY_FORM);
  const [formOpen, setFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const roleOptions = useMemo(
    () => isMainAdmin ? STAFF_ROLES : STAFF_ROLES.filter((role) => role !== ROLES.FACILITY_ADMIN),
    [isMainAdmin]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { limit: 100 };
      if (isMainAdmin && selectedFacilityId !== 'all') {
        params.facilityId = selectedFacilityId;
      }
      const [result, facilityList] = await Promise.all([
        adminService.getAllUsers(params),
        isMainAdmin ? facilityService.getAll() : Promise.resolve([]),
      ]);
      setUsers(result.data);
      if (isMainAdmin) setFacilities(facilityList);
    } catch (requestError) {
      setError(requestError?.response?.data?.message || 'Unable to load staff accounts.');
    } finally {
      setLoading(false);
    }
  }, [isMainAdmin, selectedFacilityId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const createStaff = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const payload = { ...form };
      if (!isMainAdmin) delete payload.facilityId;
      if (!payload.facilityId) delete payload.facilityId;
      await adminService.createUser(payload);
      setForm(EMPTY_FORM);
      setFormOpen(false);
      setNotice('Staff account created successfully.');
      await loadData();
    } catch (requestError) {
      setError(requestError?.response?.data?.message || 'Unable to create staff account.');
    } finally {
      setSaving(false);
    }
  };

  const saveRole = async (staffMember) => {
    const role = roleDrafts[staffMember._id];
    if (!role || role === staffMember.role) return;
    setError('');
    setNotice('');
    try {
      await adminService.updateUser(staffMember._id, { role });
      setNotice(`Updated ${staffMember.fullName}'s role.`);
      await loadData();
    } catch (requestError) {
      setError(requestError?.response?.data?.message || 'Unable to update staff role.');
    }
  };

  const toggleActive = async (staffMember) => {
    setError('');
    setNotice('');
    try {
      if (staffMember.isActive) {
        await adminService.deleteUser(staffMember._id);
      } else {
        await adminService.updateUser(staffMember._id, { isActive: true });
      }
      setNotice(`Account ${staffMember.isActive ? 'deactivated' : 'activated'}.`);
      await loadData();
    } catch (requestError) {
      setError(requestError?.response?.data?.message || 'Unable to update staff account.');
    }
  };

  const openCreateForm = () => {
    setForm({ ...EMPTY_FORM, facilityId: selectedFacilityId === 'all' ? '' : selectedFacilityId });
    setFormOpen(true);
    setNotice('');
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Staff Management</h1>
          <p className={styles.subtitle}>Create staff accounts, assign facility roles, and manage access.</p>
        </div>
        <div className={styles.actions}>
          <button type="button" className="btn btn-outline" onClick={loadData}>
            <MdRefresh size={18} /> Refresh
          </button>
          <button type="button" className="btn btn-primary" onClick={openCreateForm}>
            <MdAdd size={18} /> Add Staff
          </button>
        </div>
      </header>

      {isMainAdmin && (
        <label className={styles.facilityFilter}>
          Show staff for
          <select className="form-control" value={selectedFacilityId}
            onChange={(event) => setSelectedFacilityId(event.target.value)}>
            <option value="all">All facilities</option>
            {facilities.map((facility) => (
              <option key={facility._id} value={facility._id}>{facility.name}</option>
            ))}
          </select>
        </label>
      )}

      {error && <div className={styles.messageError} role="alert">{error}</div>}
      {notice && <div className={styles.messageSuccess} role="status">{notice}</div>}

      {formOpen && (
        <form className={styles.formCard} onSubmit={createStaff}>
          <div className={styles.formHeading}>
            <h2>Create a staff account</h2>
            <button type="button" className="btn btn-outline" onClick={() => setFormOpen(false)}>Cancel</button>
          </div>
          <div className={styles.formGrid}>
            <label>
              Full name
              <input className="form-control" required maxLength={100} value={form.fullName}
                onChange={(event) => setForm({ ...form, fullName: event.target.value })} />
            </label>
            <label>
              Email address
              <input className="form-control" type="email" required value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })} />
            </label>
            <label>
              Temporary password
              <input className="form-control" type="password" required minLength={8} value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })} />
            </label>
            <label>
              Staff role
              <select className="form-control" value={form.role}
                onChange={(event) => setForm({ ...form, role: event.target.value })}>
                {roleOptions.map((role) => (
                  <option key={role} value={role}>{ROLE_LABELS[role] || role}</option>
                ))}
              </select>
            </label>
            {isMainAdmin && (
              <label>
                Facility
                <select className="form-control" required value={form.facilityId}
                  onChange={(event) => setForm({ ...form, facilityId: event.target.value })}>
                  <option value="" disabled>Select a facility</option>
                  {facilities.filter((facility) => facility.status === 'active').map((facility) => (
                    <option key={facility._id} value={facility._id}>{facility.name}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <div className={styles.formActions}>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Creating…' : 'Create staff account'}
            </button>
          </div>
        </form>
      )}

      {loading ? <LoadingSpinner fullPage /> : users.length === 0 ? (
        <div className={styles.empty}>No staff accounts found for this facility.</div>
      ) : (
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr><th>Name</th><th>Email</th><th>Facility</th><th>Role</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {users.map((staffMember) => {
                const isSelf = staffMember._id === user?._id;
                const role = roleDrafts[staffMember._id] || staffMember.role;
                return (
                  <tr key={staffMember._id}>
                    <td>{staffMember.fullName}</td>
                    <td>{staffMember.email}</td>
                    <td>{staffMember.facilityId?.name || '—'}</td>
                    <td>
                      {!isSelf &&
                      staffMember.role !== ROLES.SUPER_ADMIN &&
                      (isMainAdmin || staffMember.role !== ROLES.FACILITY_ADMIN) ? (
                        <div className={styles.roleEditor}>
                          <select className="form-control" value={role}
                            onChange={(event) => setRoleDrafts({ ...roleDrafts, [staffMember._id]: event.target.value })}>
                            {roleOptions.map((option) => (
                              <option key={option} value={option}>{ROLE_LABELS[option] || option}</option>
                            ))}
                          </select>
                          {role !== staffMember.role && (
                            <button type="button" className="btn btn-outline" onClick={() => saveRole(staffMember)}>Save</button>
                          )}
                        </div>
                      ) : (ROLE_LABELS[staffMember.role] || staffMember.role)}
                    </td>
                    <td><span className={`${styles.status} ${staffMember.isActive ? styles.active : styles.inactive}`}>
                      {staffMember.isActive ? 'Active' : 'Inactive'}
                    </span></td>
                    <td>
                      {!isSelf && staffMember.role !== ROLES.SUPER_ADMIN && (
                        <button type="button" className="btn btn-outline" onClick={() => toggleActive(staffMember)}>
                          {staffMember.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default StaffManagement;
