import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { notificationService } from '../services/notificationService';
import { useAuth } from './AuthContext';

const NotificationContext = createContext(null);
const PAGE_SIZE = 30;

export const NotificationProvider = ({ children }) => {
  const { isAuthenticated, user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [ownerId, setOwnerId] = useState(null);
  const requestId = useRef(0);
  const activeUserId = useRef(user?._id || null);
  activeUserId.current = isAuthenticated ? user?._id || null : null;

  const fetchNotifications = useCallback(async ({ requestedPage = 1, append = false } = {}) => {
    if (!isAuthenticated) return false;
    const currentRequestId = ++requestId.current;
    const requestedUserId = user?._id || null;
    setLoading(true);
    setError('');
    try {
      const data = await notificationService.getMyNotifications({
        page: requestedPage,
        limit: PAGE_SIZE,
      });
      if (
        currentRequestId !== requestId.current ||
        requestedUserId !== activeUserId.current
      ) return false;
      setNotifications((current) => {
        if (!append) return data.notifications;
        const existingIds = new Set(current.map((item) => item._id));
        return [
          ...current,
          ...data.notifications.filter((item) => !existingIds.has(item._id)),
        ];
      });
      setUnreadCount(data.unreadCount);
      setTotal(data.total);
      setPage(data.page);
      setOwnerId(requestedUserId);
      return true;
    } catch (requestError) {
      if (
        currentRequestId !== requestId.current ||
        requestedUserId !== activeUserId.current
      ) return false;
      setError(requestError.response?.data?.message || 'Unable to load notifications. Please try again.');
      return false;
    } finally {
      if (currentRequestId === requestId.current) setLoading(false);
    }
  }, [isAuthenticated, user?._id]);

  useEffect(() => {
    if (!isAuthenticated) {
      requestId.current += 1;
      setNotifications([]);
      setUnreadCount(0);
      setTotal(0);
      setPage(1);
      setError('');
      setOwnerId(null);
      setLoading(false);
      return undefined;
    }

    fetchNotifications();
    const interval = setInterval(() => fetchNotifications(), 20000);
    const refreshOnFocus = () => fetchNotifications();
    window.addEventListener('focus', refreshOnFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', refreshOnFocus);
    };
  }, [fetchNotifications, isAuthenticated, user?._id]);

  const loadMore = useCallback(() => (
    fetchNotifications({ requestedPage: page + 1, append: true })
  ), [fetchNotifications, page]);

  const markAsRead = useCallback(async (id, isRead = true) => {
    setError('');
    try {
      await notificationService.setReadState(id, isRead);
      const existing = notifications.find((item) => item._id === id);
      setNotifications((current) => current.map((item) => (
        item._id === id ? { ...item, isRead } : item
      )));
      if (existing && existing.isRead !== isRead) {
        setUnreadCount((count) => Math.max(0, count + (isRead ? -1 : 1)));
      }
      return true;
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to update this notification.');
      return false;
    }
  }, [notifications]);

  const markAllAsRead = useCallback(async () => {
    setError('');
    try {
      await notificationService.markAllAsRead();
      setNotifications((current) => current.map((item) => ({ ...item, isRead: true })));
      setUnreadCount(0);
      return true;
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to mark notifications as read.');
      return false;
    }
  }, []);

  const deleteNotification = useCallback(async (id) => {
    setError('');
    try {
      await notificationService.deleteNotification(id);
      const existing = notifications.find((item) => item._id === id);
      setNotifications((current) => current.filter((item) => item._id !== id));
      setTotal((count) => Math.max(0, count - 1));
      if (existing && !existing.isRead) setUnreadCount((count) => Math.max(0, count - 1));
      return true;
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to delete this notification.');
      return false;
    }
  }, [notifications]);

  const clearReadNotifications = useCallback(async () => {
    setError('');
    try {
      const result = await notificationService.clearReadNotifications();
      const readCount = notifications.filter((item) => item.isRead).length;
      setNotifications((current) => current.filter((item) => !item.isRead));
      setTotal((count) => Math.max(0, count - (result.deletedCount ?? readCount)));
      return true;
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to clear read notifications.');
      return false;
    }
  }, [notifications]);

  const ownsCurrentData = Boolean(isAuthenticated && ownerId === (user?._id || null));

  return (
    <NotificationContext.Provider
      value={{
        notifications: ownsCurrentData ? notifications : [],
        unreadCount: ownsCurrentData ? unreadCount : 0,
        total: ownsCurrentData ? total : 0,
        loading,
        error,
        hasMore: ownsCurrentData && notifications.length < total,
        fetchNotifications,
        loadMore,
        markAsRead,
        markAllAsRead,
        deleteNotification,
        clearReadNotifications,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used within NotificationProvider');
  return ctx;
};

export default NotificationContext;
