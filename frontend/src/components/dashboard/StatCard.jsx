import styles from './StatCard.module.css';

const StatCard = ({ title, value, icon: Icon, color = '#2563EB', subtitle }) => {
  return (
    <div className={styles.card}>
      <div className={styles.info}>
        <p className={styles.title}>{title}</p>
        <h2 className={styles.value}>{value ?? '—'}</h2>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      </div>
      <div className={styles.iconBox} style={{ background: `${color}18`, color }}>
        {Icon && <Icon size={28} />}
      </div>
    </div>
  );
};

export default StatCard;
