import styles from './LoadingSpinner.module.css';

const LoadingSpinner = ({ size = 'md', fullPage = false }) => {
  const spinner = (
    <div className={`${styles.spinner} ${styles[size]}`} role="status" aria-label="Loading" />
  );

  if (fullPage) {
    return <div className={styles.fullPage}>{spinner}</div>;
  }

  return spinner;
};

export default LoadingSpinner;
