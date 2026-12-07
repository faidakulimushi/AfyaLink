import { format, formatDistanceToNow, parseISO } from 'date-fns';

export const formatDate = (date, fmt = 'MMM dd, yyyy') => {
  if (!date) return '—';
  try {
    return format(typeof date === 'string' ? parseISO(date) : date, fmt);
  } catch {
    return '—';
  }
};

export const formatDateTime = (date) => formatDate(date, 'MMM dd, yyyy HH:mm');

export const timeAgo = (date) => {
  if (!date) return '—';
  try {
    return formatDistanceToNow(typeof date === 'string' ? parseISO(date) : date, {
      addSuffix: true,
    });
  } catch {
    return '—';
  }
};

export const capitalize = (str) => {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1).replace(/_/g, ' ');
};

export const truncate = (str, length = 80) => {
  if (!str) return '';
  return str.length > length ? str.slice(0, length) + '...' : str;
};

export const getPriorityColor = (level) => {
  const map = {
    critical: '#DC2626',
    high: '#EA580C',
    medium: '#CA8A04',
    low: '#16A34A',
  };
  return map[level] || '#64748B';
};

export const getStatusColor = (status) => {
  const map = {
    reported: '#1D4ED8',
    under_review: '#CA8A04',
    receiving_treatment: '#16A34A',
    referred: '#7C3AED',
    completed: '#475569',
  };
  return map[status] || '#64748B';
};
