import { useEffect, useRef, useState } from 'react';
import {
  MdNotifications,
  MdLogout,
  MdPerson,
  MdDarkMode,
  MdLightMode,
  MdDeleteOutline,
  MdMarkEmailRead,
  MdMarkEmailUnread,
} from 'react-icons/md';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { useTheme } from '../../context/ThemeContext';
import { ROLE_LABELS } from '../../utils/constants';
import styles from './Navbar.module.css';

const getNotificationPath = (notification) => {
  if (!notification.relatedId) return null;
  const id = notification.relatedId;
  if (notification.relatedModel === 'Patient') return `/patients/${id}`;
  if (notification.relatedModel === 'EmergencyCase') return `/emergency/${id}`;
  if (notification.relatedModel === 'Referral') return `/referrals/${id}`;
  if (notification.relatedModel === 'ShiftHandover') return '/shift-handover';
  if (notification.relatedModel === 'Donation') return '/fundraising/history';
  if (notification.relatedModel === 'FundraisingCampaign') return '/fundraising/admin';
  return null;
};

const Navbar = ({ onMenuClick }) => {
  const { user, logout } = useAuth();
  const {
    notifications,
    unreadCount,
    total,
    loading,
    error,
    hasMore,
    fetchNotifications,
    loadMore,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    clearReadNotifications,
  } = useNotifications();
  const { theme, toggleTheme } = useTheme();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const notificationRef = useRef(null);

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (!notificationRef.current?.contains(event.target)) setShowNotifications(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setShowNotifications(false);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  const toggleNotifications = () => {
    const shouldOpen = !showNotifications;
    setShowNotifications(shouldOpen);
    setShowUserMenu(false);
    if (shouldOpen) fetchNotifications();
  };

  const notificationContents = (notification) => (
    <>
      <span className={styles.notifMsg}>{notification.message}</span>
      <time className={styles.notifTime} dateTime={notification.createdAt}>
        {new Date(notification.createdAt).toLocaleString()}
      </time>
    </>
  );

  return (
    <header className={styles.navbar}>
      <div className={styles.right}>
        <button
          className={styles.iconBtn}
          onClick={toggleTheme}
          aria-label="Toggle theme"
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {theme === 'dark' ? <MdLightMode size={22} /> : <MdDarkMode size={22} />}
        </button>

        <div className={styles.notifWrapper} ref={notificationRef}>
          <button
            className={styles.iconBtn}
            onClick={toggleNotifications}
            aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}
            aria-expanded={showNotifications}
            aria-controls="notification-dropdown"
            aria-haspopup="dialog"
          >
            <MdNotifications size={22} />
            {unreadCount > 0 && (
              <span className={styles.badge} aria-hidden="true">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <section
              className={styles.notifDropdown}
              id="notification-dropdown"
              role="dialog"
              aria-label="Notifications"
            >
              <div className={styles.notifHeader}>
                <div>
                  <strong>Notifications</strong>
                  <span className={styles.notifTotal}>{total} total</span>
                </div>
                <div className={styles.notifHeaderActions}>
                  {unreadCount > 0 && (
                    <button type="button" onClick={markAllAsRead} className={styles.markAll}>
                      Mark all read
                    </button>
                  )}
                  {notifications.some((notification) => notification.isRead) && (
                    <button
                      type="button"
                      onClick={clearReadNotifications}
                      className={styles.clearRead}
                    >
                      Clear read
                    </button>
                  )}
                </div>
              </div>
              {error && <p className={styles.notifError} role="alert">{error}</p>}
              <div className={styles.notifList} aria-live="polite">
                {loading && notifications.length === 0 ? (
                  <p className={styles.noNotif}>Loading notifications…</p>
                ) : notifications.length === 0 ? (
                  <p className={styles.noNotif}>
                    {error ? 'Notifications could not be loaded.' : 'You’re all caught up.'}
                  </p>
                ) : (
                  notifications.map((notification) => {
                    const path = getNotificationPath(notification);
                    return (
                      <article
                        key={notification._id}
                        className={`${styles.notifItem} ${!notification.isRead ? styles.unread : ''}`}
                      >
                        {path ? (
                          <Link
                            to={path}
                            className={styles.notifLink}
                            onClick={() => {
                              if (!notification.isRead) markAsRead(notification._id);
                              setShowNotifications(false);
                            }}
                          >
                            {notificationContents(notification)}
                          </Link>
                        ) : (
                          <div className={styles.notifContent}>
                            {notificationContents(notification)}
                          </div>
                        )}
                        <div className={styles.notifActions}>
                          <button
                            type="button"
                            onClick={() => markAsRead(notification._id, !notification.isRead)}
                            aria-label={notification.isRead ? 'Mark notification unread' : 'Mark notification read'}
                            title={notification.isRead ? 'Mark unread' : 'Mark read'}
                          >
                            {notification.isRead
                              ? <MdMarkEmailUnread size={17} />
                              : <MdMarkEmailRead size={17} />}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteNotification(notification._id)}
                            aria-label="Delete notification"
                            title="Delete notification"
                          >
                            <MdDeleteOutline size={18} />
                          </button>
                        </div>
                      </article>
                    );
                  })
                )}
                {hasMore && (
                  <button
                    type="button"
                    className={styles.loadMore}
                    onClick={loadMore}
                    disabled={loading}
                  >
                    {loading ? 'Loading…' : 'Load older notifications'}
                  </button>
                )}
              </div>
            </section>
          )}
        </div>

        <button type="button" className={styles.logoutButton} onClick={logout}>
          <MdLogout size={18} />
          Log out
        </button>

        <div className={styles.userWrapper}>
          <button
            className={styles.userBtn}
            onClick={() => { setShowUserMenu(!showUserMenu); setShowNotifications(false); }}
          >
            <div className={styles.avatar}>
              {user?.fullName?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div className={styles.userInfo}>
              <span className={styles.userName}>{user?.fullName}</span>
              <span className={styles.userRole}>{ROLE_LABELS[user?.role] || user?.role}</span>
            </div>
          </button>

          {showUserMenu && (
            <div className={styles.userDropdown}>
              <Link to="/profile" className={styles.dropItem} onClick={() => setShowUserMenu(false)}>
                <MdPerson size={18} /> Profile
              </Link>
              <button className={`${styles.dropItem} ${styles.logoutBtn}`} onClick={logout}>
                <MdLogout size={18} /> Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
