import { useState } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { adminService } from '../../services/userService';
import { ROLE_LABELS } from '../../utils/constants';
import { formatDate } from '../../utils/helpers';
import styles from './Profile.module.css';

const Profile = () => {
  const { user, updateUser } = useAuth();
  const [editing, setEditing] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const { register, handleSubmit, formState: { errors }, reset } = useForm({
    defaultValues: { fullName: user?.fullName },
  });

  const {
    register: registerPwd,
    handleSubmit: handlePwdSubmit,
    formState: { errors: pwdErrors },
    reset: resetPwd,
    watch,
  } = useForm();

  const onProfileUpdate = async (data) => {
    setSubmitting(true);
    try {
      const updated = await adminService.updateProfile({ fullName: data.fullName });
      updateUser(updated);
      toast.success('Profile updated!');
      setEditing(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Update failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const onPasswordChange = async (data) => {
    setSubmitting(true);
    try {
      await adminService.updateProfile({ password: data.newPassword });
      toast.success('Password updated!');
      setChangingPassword(false);
      resetPwd();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Password update failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>My Profile</h1>

      <div className={styles.grid}>
        {/* Profile Info */}
        <div className={styles.card}>
          <div className={styles.avatarSection}>
            <div className={styles.avatar}>
              {user?.fullName?.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className={styles.name}>{user?.fullName}</h2>
              <span className={styles.role}>{ROLE_LABELS[user?.role]}</span>
            </div>
          </div>

          <div className={styles.infoRows}>
            <div className={styles.infoRow}>
              <span className={styles.label}>Email</span>
              <span className={styles.value}>{user?.email}</span>
            </div>
            <div className={styles.infoRow}>
              <span className={styles.label}>Role</span>
              <span className={styles.value}>{ROLE_LABELS[user?.role]}</span>
            </div>
            <div className={styles.infoRow}>
              <span className={styles.label}>Account Status</span>
              <span className={`${styles.value} ${user?.isActive ? styles.active : styles.inactive}`}>
                {user?.isActive ? '● Active' : '● Inactive'}
              </span>
            </div>
            <div className={styles.infoRow}>
              <span className={styles.label}>Last Login</span>
              <span className={styles.value}>{formatDate(user?.lastLogin) || '—'}</span>
            </div>
            <div className={styles.infoRow}>
              <span className={styles.label}>Member Since</span>
              <span className={styles.value}>{formatDate(user?.createdAt)}</span>
            </div>
          </div>

          {!editing && (
            <button className="btn btn-outline w-full mt-4" onClick={() => setEditing(true)}>
              Edit Profile
            </button>
          )}
        </div>

        {/* Edit Form */}
        <div className={styles.rightCol}>
          {editing && (
            <div className={styles.card}>
              <h3 className={styles.cardTitle}>Edit Profile</h3>
              <form onSubmit={handleSubmit(onProfileUpdate)}>
                <div className="form-group">
                  <label className="form-label">Full Name</label>
                  <input
                    type="text"
                    className="form-control"
                    {...register('fullName', { required: 'Name is required' })}
                  />
                  {errors.fullName && <span className="form-error">{errors.fullName.message}</span>}
                </div>
                <div className={styles.formActions}>
                  <button type="button" className="btn btn-outline" onClick={() => { setEditing(false); reset(); }}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Change Password */}
          <div className={styles.card}>
            <h3 className={styles.cardTitle}>Change Password</h3>
            {!changingPassword ? (
              <button className="btn btn-outline" onClick={() => setChangingPassword(true)}>
                Change Password
              </button>
            ) : (
              <form onSubmit={handlePwdSubmit(onPasswordChange)}>
                <div className="form-group">
                  <label className="form-label">New Password</label>
                  <input
                    type="password"
                    className="form-control"
                    {...registerPwd('newPassword', {
                      required: 'New password is required',
                      minLength: { value: 6, message: 'Min 6 characters' },
                    })}
                  />
                  {pwdErrors.newPassword && <span className="form-error">{pwdErrors.newPassword.message}</span>}
                </div>
                <div className="form-group mt-4">
                  <label className="form-label">Confirm Password</label>
                  <input
                    type="password"
                    className="form-control"
                    {...registerPwd('confirmPassword', {
                      required: 'Please confirm your password',
                      validate: (v) => v === watch('newPassword') || 'Passwords do not match',
                    })}
                  />
                  {pwdErrors.confirmPassword && <span className="form-error">{pwdErrors.confirmPassword.message}</span>}
                </div>
                <div className={styles.formActions}>
                  <button type="button" className="btn btn-outline" onClick={() => { setChangingPassword(false); resetPwd(); }}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? 'Updating...' : 'Update Password'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
