import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Check,
  UserCheck,
  Clock,
  AlertTriangle,
  FileText,
  CheckCheck,
  Mail,
  ExternalLink,
  Loader2,
  Inbox,
  AlertCircle,
} from 'lucide-react';
import { NotificationItem } from '../../types/navigation';
import {
  fetchNotifications,
  markAsRead,
  markAllAsRead,
  NOTIFICATIONS_UPDATED_EVENT,
} from '../../services/notificationService';
import { getStoredToken, getStoredUser } from '../../services/authService';
import { isCollegePortalUser } from '../../utils/securityUtils';

export const NotificationDropdown: React.FC = () => {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [hasFetchError, setHasFetchError] = useState<boolean>(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const loadNotifications = useCallback(async () => {
    const token = getStoredToken();
    if (!token || isCollegePortalUser(getStoredUser()) || token.startsWith('tk_clg_')) {
      return;
    }
    try {
      setIsLoading(true);
      const res = await fetchNotifications({ size: 10 });
      setNotifications(res.content);
      setUnreadCount(res.unreadCount);
      setHasFetchError(false);
    } catch (err) {
      setHasFetchError(true);
      // Suppress unhandled crash in UI
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Initial fetch and synchronization listeners
  useEffect(() => {
    loadNotifications();

    const handleSync = () => {
      loadNotifications();
    };

    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, handleSync);
    // Periodically poll every 45s for fresh notifications
    const interval = setInterval(loadNotifications, 45000);

    return () => {
      window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, handleSync);
      clearInterval(interval);
    };
  }, [loadNotifications]);

  // Click outside listener to close dropdown (handles touchstart for mobile)
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  const handleMarkAllAsRead = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
      setUnreadCount(0);
    } catch (err) {
      console.error('[NotificationDropdown] Failed to mark all as read:', err);
    }
  };

  const handleItemClick = async (n: NotificationItem) => {
    try {
      if (n.unread) {
        await markAsRead(n.id);
        setNotifications((prev) =>
          prev.map((item) => (item.id === n.id ? { ...item, unread: false } : item))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    } catch (err) {
      console.error('[NotificationDropdown] Failed to mark as read:', err);
    }

    setIsOpen(false);
    if (n.linkUrl) {
      navigate(n.linkUrl);
    }
  };

  const handleViewAll = () => {
    setIsOpen(false);
    navigate('/notifications');
  };

  const getIconForType = (type: NotificationItem['type']) => {
    switch (type) {
      case 'lead':
        return <UserCheck className="w-3.5 h-3.5 text-indigo-600" />;
      case 'followup':
        return <Clock className="w-3.5 h-3.5 text-amber-600" />;
      case 'task':
        return <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />;
      case 'requirement':
        return <FileText className="w-3.5 h-3.5 text-sky-600" />;
      case 'proposal':
        return <Check className="w-3.5 h-3.5 text-emerald-600" />;
      case 'email':
        return <Mail className="w-3.5 h-3.5 text-purple-600" />;
      default:
        return <Bell className="w-3.5 h-3.5 text-slate-600" />;
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => {
          setIsOpen(!isOpen);
          if (!isOpen) {
            loadNotifications();
          }
        }}
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label="View notifications"
        className="relative p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus:outline-none focus:ring-2 focus:ring-purple-500/40 cursor-pointer"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white shadow-sm ring-2 ring-white dark:ring-slate-900">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <>
          {/* Mobile backdrop for clean dismiss on touch devices */}
          <div
            className="fixed inset-0 bg-slate-900/30 backdrop-blur-2xs z-40 sm:hidden"
            onClick={() => setIsOpen(false)}
            aria-hidden="true"
          />

          <div
            role="menu"
            className="fixed left-2.5 right-2.5 top-[68px] sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 w-auto sm:w-96 max-w-[calc(100vw-1.25rem)] sm:max-w-none bg-white dark:bg-slate-900 rounded-2xl sm:rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 py-2 z-50 animate-in fade-in zoom-in-95 duration-150 text-slate-800 dark:text-slate-100"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Notifications</h3>
                {unreadCount > 0 ? (
                  <span className="px-2 py-0.5 text-[11px] font-semibold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 rounded-full border border-rose-200/50 dark:border-rose-900/50">
                    {unreadCount} new
                  </span>
                ) : (
                  <span className="px-2 py-0.5 text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-full border border-slate-200/50 dark:border-slate-700">
                    Up to date
                  </span>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllAsRead}
                  className="text-xs font-medium text-[#5B4DB7] dark:text-purple-400 hover:text-[#4E41A2] dark:hover:text-purple-300 hover:underline flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Mark all read
                </button>
              )}
            </div>

            {/* Notifications List */}
            <div className="max-h-[calc(100vh-170px)] sm:max-h-84 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {isLoading && notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-slate-400 dark:text-slate-500">
                <Loader2 className="w-6 h-6 animate-spin text-purple-600 dark:text-purple-400 mb-2" />
                <span className="text-xs">Loading notifications...</span>
              </div>
            ) : hasFetchError && notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-slate-400 dark:text-slate-500 px-4 text-center">
                <AlertCircle className="w-7 h-7 text-amber-500/80 mb-2" />
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">Notifications Temporarily Offline</p>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1 max-w-[210px] leading-relaxed">
                  Connecting to backend services. Your alerts will appear as soon as the service connects.
                </p>
                <button
                  type="button"
                  onClick={() => loadNotifications()}
                  className="mt-3 px-3 py-1 bg-purple-50 dark:bg-purple-950/60 text-[#5B4DB7] dark:text-purple-300 border border-purple-200 dark:border-purple-800 rounded-lg text-xs font-semibold hover:bg-purple-100 dark:hover:bg-purple-900/40 transition-colors cursor-pointer"
                >
                  Retry Connection
                </button>
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-slate-400 dark:text-slate-500 px-4 text-center">
                <Inbox className="w-8 h-8 text-slate-300 dark:text-slate-600 mb-2" />
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">No notifications yet</p>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                  You will be notified when leads, follow-ups, or proposals are updated.
                </p>
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => handleItemClick(n)}
                  className={`p-3 transition-colors cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60 flex items-start gap-3 group ${
                    n.unread ? 'bg-purple-50/40 dark:bg-purple-950/25' : ''
                  }`}
                >
                  <div className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 mt-0.5 group-hover:bg-white dark:group-hover:bg-slate-700 group-hover:shadow-xs transition-all text-slate-600 dark:text-slate-300">
                    {getIconForType(n.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <p
                        className={`text-[13px] truncate ${
                          n.unread ? 'font-semibold text-slate-900 dark:text-white' : 'font-medium text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {n.title}
                      </p>
                      <span className="text-[10px] text-slate-400 dark:text-slate-500 shrink-0 whitespace-nowrap ml-1 font-mono">
                        {n.time}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                      {n.description}
                    </p>
                    {n.linkUrl && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5B4DB7] dark:text-purple-400 mt-1 group-hover:underline">
                        View details
                        <ExternalLink className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </div>
                  {n.unread && (
                    <span className="w-2 h-2 rounded-full bg-[#5B4DB7] dark:bg-purple-400 shrink-0 mt-2" />
                  )}
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="px-4 py-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 rounded-b-xl flex items-center justify-center">
            <button
              type="button"
              onClick={handleViewAll}
              className="text-xs font-semibold text-[#5B4DB7] dark:text-purple-400 hover:text-[#453896] dark:hover:text-purple-300 hover:underline flex items-center gap-1.5 transition-colors py-0.5 cursor-pointer"
            >
              <span>View all notification history</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>
        </div>
        </>
      )}
    </div>
  );
};
