import { Link, useLocation } from 'react-router-dom';
import {
  MdDashboard, MdWarning, MdPeople, MdSwapHoriz,
  MdBarChart, MdPerson, MdAdminPanelSettings,
  MdAddCircleOutline, MdAssignment, MdLogout, MdHome, MdBusiness,
  MdFavorite,
} from 'react-icons/md';
import { useAuth } from '../../context/AuthContext';
import { DASHBOARD_ADMIN_EMAIL, ROLE_LABELS } from '../../utils/constants';
import styles from './Sidebar.module.css';
import Logo from './Logo';

// Per-role navigation — each role sees exactly its allowed items
const NAV_CONFIG = {
  super_admin: [
    { path: '/', label: 'Home', icon: MdHome },
    { path: '/dashboard', label: 'Dashboard', icon: MdDashboard },
    { path: '/facilities', label: 'Facilities', icon: MdBusiness },
    { path: '/staff', label: 'Staff Management', icon: MdAdminPanelSettings },
    { path: '/patients', label: 'Patients', icon: MdPeople },
    { path: '/shift-handover', label: 'Shift Handover', icon: MdSwapHoriz },
    { path: '/emergency', label: 'Emergency Cases', icon: MdWarning },
    { path: '/referrals', label: 'Referrals', icon: MdSwapHoriz },
    { path: '/analytics', label: 'Analytics', icon: MdBarChart },
    { path: '/profile', label: 'Profile', icon: MdPerson },
  ],
  facility_admin: [
    { path: '/', label: 'Home', icon: MdHome },
    { path: '/dashboard', label: 'Dashboard', icon: MdDashboard },
    { path: '/facilities', label: 'My Facility', icon: MdBusiness },
    { path: '/staff', label: 'Staff Management', icon: MdAdminPanelSettings },
    { path: '/patients', label: 'Patients', icon: MdPeople },
    { path: '/shift-handover', label: 'Shift Handover', icon: MdSwapHoriz },
    { path: '/emergency', label: 'Emergency Cases', icon: MdWarning },
    { path: '/referrals', label: 'Referrals', icon: MdSwapHoriz },
    { path: '/analytics', label: 'Analytics', icon: MdBarChart },
    { path: '/profile', label: 'Profile', icon: MdPerson },
  ],
  admin: [
    { path: '/',          label: 'Home',            icon: MdHome },
    { path: '/dashboard', label: 'Dashboard',        icon: MdDashboard },
    { path: '/patients',  label: 'Patients',         icon: MdPeople },
    { path: '/shift-handover', label: 'Shift Handover', icon: MdSwapHoriz },
    { path: '/emergency', label: 'Emergency Cases',  icon: MdWarning },
    { path: '/referrals', label: 'Referrals',        icon: MdSwapHoriz },
    { path: '/analytics', label: 'Analytics',        icon: MdBarChart },
    { path: '/admin/users', label: 'User Management', icon: MdAdminPanelSettings },
    { path: '/profile',   label: 'Profile',          icon: MdPerson },
  ],
  healthcare_worker: [
    { path: '/',          label: 'Home',            icon: MdHome },
    { path: '/emergency', label: 'Emergency Cases', icon: MdWarning },
    { path: '/patients',  label: 'Patients',        icon: MdPeople },
    { path: '/shift-handover', label: 'Shift Handover', icon: MdSwapHoriz },
    { path: '/referrals', label: 'Referrals',       icon: MdSwapHoriz },
    { path: '/profile',   label: 'Profile',         icon: MdPerson },
  ],
  doctor: [
    { path: '/', label: 'Home', icon: MdHome },
    { path: '/emergency', label: 'Emergency Cases', icon: MdWarning },
    { path: '/patients', label: 'Patients', icon: MdPeople },
    { path: '/shift-handover', label: 'Shift Handover', icon: MdSwapHoriz },
    { path: '/referrals', label: 'Referrals', icon: MdSwapHoriz },
    { path: '/analytics', label: 'Analytics', icon: MdBarChart },
    { path: '/profile', label: 'Profile', icon: MdPerson },
  ],
  nurse: [
    { path: '/', label: 'Home', icon: MdHome },
    { path: '/emergency', label: 'Emergency Cases', icon: MdWarning },
    { path: '/patients', label: 'Patients', icon: MdPeople },
    { path: '/shift-handover', label: 'Shift Handover', icon: MdSwapHoriz },
    { path: '/profile', label: 'Profile', icon: MdPerson },
  ],
  pharmacist: [
    { path: '/', label: 'Home', icon: MdHome },
    { path: '/emergency', label: 'Emergency Cases', icon: MdWarning },
    { path: '/patients', label: 'Patients', icon: MdPeople },
    { path: '/shift-handover', label: 'Shift Handover', icon: MdSwapHoriz },
    { path: '/profile', label: 'Profile', icon: MdPerson },
  ],
  receptionist: [
    { path: '/', label: 'Home', icon: MdHome },
    { path: '/patients', label: 'Patients', icon: MdPeople },
    { path: '/profile', label: 'Profile', icon: MdPerson },
  ],
  laboratory_technician: [
    { path: '/', label: 'Home', icon: MdHome },
    { path: '/emergency', label: 'Emergency Cases', icon: MdWarning },
    { path: '/patients', label: 'Patients', icon: MdPeople },
    { path: '/shift-handover', label: 'Shift Handover', icon: MdSwapHoriz },
    { path: '/profile', label: 'Profile', icon: MdPerson },
  ],
  community_health_worker: [
    { path: '/',              label: 'Home',             icon: MdHome },
    { path: '/emergency',     label: 'Emergency Reports', icon: MdAssignment },
    { path: '/emergency/new', label: 'Create Report',    icon: MdAddCircleOutline },
    { path: '/patients', label: 'Patients', icon: MdPeople },
    { path: '/shift-handover', label: 'Shift Handover', icon: MdSwapHoriz },
    { path: '/profile',       label: 'Profile',          icon: MdPerson },
  ],
  refugee: [
    { path: '/',              label: 'Home',          icon: MdHome },
    { path: '/emergency',     label: 'My Reports',    icon: MdAssignment },
    { path: '/emergency/new', label: 'Create Report', icon: MdAddCircleOutline },
    { path: '/profile',       label: 'Profile',       icon: MdPerson },
  ],
};

const Sidebar = ({ isOpen, onClose }) => {
  const location = useLocation();
  const { user, logout } = useAuth();

  const roleNavItems = (user && NAV_CONFIG[user.role]) || [];
  const allowedRoleItems = ['admin', 'super_admin'].includes(user?.role) &&
    user.email?.trim().toLowerCase() !== DASHBOARD_ADMIN_EMAIL
    ? roleNavItems.filter((item) => !['/dashboard', '/facilities', '/staff', '/admin/users'].includes(item.path))
    : roleNavItems;
  const fundraisingItems = [
    ...allowedRoleItems,
    { path: '/fundraising', label: 'Medical Fundraising', icon: MdFavorite },
    { path: '/fundraising/history', label: 'My Contributions', icon: MdAssignment },
  ];
  if (['super_admin', 'facility_admin'].includes(user?.role)) {
    fundraisingItems.push({
      path: '/fundraising/admin',
      label: 'Fundraising Admin',
      icon: MdFavorite,
    });
  }
  const navItems = fundraisingItems;

  return (
    <>
      {isOpen && <div className={styles.overlay} onClick={onClose} />}
      <aside className={`${styles.sidebar} ${isOpen ? styles.open : ''}`}>
        {/* Logo */}
        <div className={styles.logo}>
          <div className={styles.logoIcon}>
            <Logo className={styles.logoImage} />
          </div>
          <div>
            <h2 className={styles.logoText}>AfyaLink</h2>
            <p className={styles.tagline}>Every Alert Can Save a Life</p>
          </div>
        </div>

        {/* Navigation */}
        <nav className={styles.nav}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.path === '/'
                ? location.pathname === '/'
                : location.pathname === item.path ||
                  (item.path === '/fundraising' && /^\/fundraising\/[^/]+$/.test(location.pathname)) ||
                  (item.path !== '/emergency' &&
                    item.path !== '/fundraising' &&
                    location.pathname.startsWith(item.path + '/'));
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`${styles.navItem} ${isActive ? styles.active : ''}`}
                onClick={onClose}
              >
                <Icon size={20} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* User profile card */}
        {user && (
          <div className={styles.userCard}>
            <div className={styles.userCardAvatar}>
              {user.fullName?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div className={styles.userCardInfo}>
              <span className={styles.userCardName}>{user.fullName}</span>
              <span className={styles.userCardRole}>
                {ROLE_LABELS[user.role] || user.role}
              </span>
            </div>
            <button
              className={styles.userCardLogout}
              onClick={logout}
              aria-label="Logout"
              title="Logout"
            >
              <MdLogout size={18} />
            </button>
          </div>
        )}
      </aside>
    </>
  );
};

export default Sidebar;
