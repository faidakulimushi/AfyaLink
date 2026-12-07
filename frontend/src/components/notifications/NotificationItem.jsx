import { MdBell, MdWarning, MdSwapHoriz, MdInfo } from 'react-icons/md';
import { timeAgo } from '../../utils/helpers';
import styles from './NotificationItem.module.css';

const typeIcons = {
  emergency: MdWarning,
  referral: MdSwapHoriz,
  status_update: MdInfo,
  general: MdBell,
};

const typeColors = {
  emergency: '#EF4444',
  referral: '#7C3AED',
  status_update: '#2563EB',
  general: '#64748B',
};

const NotificationItem = ({ notification, onRead }) => {
  const { _id, message, type, isRead, createdAt } = notification;
  const Icon = typeIcons[type] || MdBell;
  const color = typeColors[type] || '#64748B';

  return (
    <div
      className={`${styles.item} ${!isRead ? styles.unread : ''}`}
      onClick={() => !isRead && onRead(_id)}
      role="button"
      tabIndex={0}
    >
      <div className={styles.icon} style={{ background: `${color}18`, color }}>
        <Icon size={18} />
      </div>
      <div className={styles.content}>
        <p className={styles.message}>{message}</p>
        <span className={styles.time}>{timeAgo(createdAt)}</span>
      </div>
      {!isRead && <div className={styles.dot} />}
    </div>
  );
};

export default NotificationItem;
