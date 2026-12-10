import { useState } from 'react';
import { Navigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { MdEmail, MdLock, MdVisibility, MdVisibilityOff, MdArrowBack } from 'react-icons/md';
import { useAuth } from '../../context/AuthContext';
import styles from './Login.module.css';
import Logo from '../../components/common/Logo';

const ROLE_HOME = {
  admin: '/emergency',
  super_admin: '/dashboard',
  facility_admin: '/dashboard',
  doctor: '/emergency',
  nurse: '/emergency',
  pharmacist: '/emergency',
  receptionist: '/patients',
  laboratory_technician: '/emergency',
  healthcare_worker: '/emergency',
  community_health_worker: '/emergency',
  refugee: '/emergency',
};

const Login = () => {
  const { login, isAuthenticated, isLoading, user } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm();

  if (isAuthenticated && user) {
    return <Navigate to={ROLE_HOME[user.role] || '/emergency'} replace />;
  }

  const onSubmit = async (data) => {
    setLoginError('');
    const result = await login(data);
    if (!result.success) setLoginError(result.message);
  };

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        {/* Back link */}
        <Link to="/" className={styles.backLink}>
          <MdArrowBack size={16} /> Back to Home
        </Link>

        {/* Brand */}
        <div className={styles.brand}>
          <div className={styles.logoBox}>
            <Logo className={styles.logoBoxImage} />
          </div>
          <h1 className={styles.brandName}>AfyaLink</h1>
          <p className={styles.tagline}>Every Alert Can Save a Life</p>
        </div>

        <h2 className={styles.title}>Welcome Back</h2>
        <p className={styles.subtitle}>Sign in to your account to continue</p>

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          {loginError && <p className="form-error" role="alert">{loginError}</p>}
          <div className="form-group">
            <label className="form-label">Email Address</label>
            <div className={styles.inputWrapper}>
              <MdEmail className={styles.inputIcon} size={18} />
              <input
                type="email"
                className={`form-control ${styles.inputWithIcon}`}
                placeholder="you@example.com"
                {...register('email', {
                  setValueAs: (value) => value.trim().toLowerCase(),
                  required: 'Email is required',
                  pattern: { value: /^\S+@\S+\.\S+$/, message: 'Invalid email' },
                })}
              />
            </div>
            {errors.email && <span className="form-error">{errors.email.message}</span>}
          </div>

          <div className="form-group mt-4">
            <label className="form-label">Password</label>
            <div className={styles.inputWrapper}>
              <MdLock className={styles.inputIcon} size={18} />
              <input
                type={showPassword ? 'text' : 'password'}
                className={`form-control ${styles.inputWithIcon} ${styles.inputWithAction}`}
                placeholder="Enter your password"
                {...register('password', { required: 'Password is required' })}
              />
              <button
                type="button"
                className={styles.eyeBtn}
                onClick={() => setShowPassword(!showPassword)}
                tabIndex={-1}
              >
                {showPassword ? <MdVisibilityOff size={18} /> : <MdVisibility size={18} />}
              </button>
            </div>
            {errors.password && <span className="form-error">{errors.password.message}</span>}
          </div>

          <button
            type="submit"
            className={`btn btn-primary w-full mt-4 ${styles.submitBtn}`}
            disabled={isSubmitting || isLoading}
          >
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

      </div>
    </div>
  );
};

export default Login;
