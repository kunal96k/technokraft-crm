import React, { useState, useEffect, useCallback } from 'react';
import {
  Monitor,
  Smartphone,
  Tablet,
  Terminal,
  RefreshCw,
  LogOut,
  ShieldCheck,
  MapPin,
  Clock,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { ActiveSessionRecord } from '../../types/auth';
import {
  fetchActiveSessions,
  revokeSessionById,
  revokeOtherSessions,
} from '../../services/authService';

interface ActiveSessionsPanelProps {
  onSessionCountChange?: (count: number) => void;
  onCurrentSessionSignedOut?: () => void;
}

export const ActiveSessionsPanel: React.FC<ActiveSessionsPanelProps> = ({
  onSessionCountChange,
  onCurrentSessionSignedOut,
}) => {
  const [sessions, setSessions] = useState<ActiveSessionRecord[]>([]);
  const [maxSessions, setMaxSessions] = useState<number>(5);
  const [activeCount, setActiveCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [busyId, setBusyId] = useState<number | 'others' | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadSessions = useCallback(async () => {
    setIsLoading(true);
    setFeedback(null);
    try {
      const res = await fetchActiveSessions();
      const list = Array.isArray(res.sessions) ? res.sessions : [];
      setSessions(list);
      setMaxSessions(res.maxSessions || 5);
      const count = typeof res.activeCount === 'number' ? res.activeCount : list.length;
      setActiveCount(count);
      onSessionCountChange?.(count);
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Unable to load active device sessions right now.',
      });
    } finally {
      setIsLoading(false);
    }
  }, [onSessionCountChange]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const handleRevokeOne = async (session: ActiveSessionRecord) => {
    setBusyId(session.id);
    setFeedback(null);
    try {
      const res = await revokeSessionById(session.id);
      if (res.revokedCurrent) {
        onCurrentSessionSignedOut?.();
        return;
      }
      setSessions((prev) => {
        const next = prev.filter((s) => s.id !== session.id);
        setActiveCount(next.length);
        onSessionCountChange?.(next.length);
        return next;
      });
      setFeedback({
        type: 'success',
        text: res.message || `Signed out ${session.deviceName}.`,
      });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Failed to log out that device session.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleRevokeOthers = async () => {
    setBusyId('others');
    setFeedback(null);
    try {
      const res = await revokeOtherSessions();
      setSessions((prev) => {
        const next = prev.filter((s) => s.isCurrent);
        setActiveCount(next.length);
        onSessionCountChange?.(next.length);
        return next;
      });
      setFeedback({
        type: 'success',
        text: res.message || 'Signed out all other device sessions.',
      });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Failed to sign out other sessions.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const renderDeviceIcon = (deviceType?: string) => {
    switch ((deviceType || '').toUpperCase()) {
      case 'MOBILE':
        return <Smartphone className="w-5 h-5" />;
      case 'TABLET':
        return <Tablet className="w-5 h-5" />;
      case 'API_CLIENT':
        return <Terminal className="w-5 h-5" />;
      default:
        return <Monitor className="w-5 h-5" />;
    }
  };

  const otherSessionsCount = sessions.filter((s) => !s.isCurrent).length;

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#5B4DB7] dark:text-purple-400" />
            <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
              Where You&apos;re Logged In
            </h3>
            <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold font-mono bg-purple-100 text-[#5B4DB7] dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
              {activeCount} / {maxSessions} Devices
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Up to {maxSessions} concurrent devices are supported. Logging out a secondary device keeps your active work shift uninterrupted.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {otherSessionsCount > 0 && (
            <button
              type="button"
              onClick={handleRevokeOthers}
              disabled={busyId !== null || isLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors cursor-pointer disabled:opacity-50"
            >
              {busyId === 'others' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LogOut className="w-3.5 h-3.5" />
              )}
              <span>Log Out Other Devices ({otherSessionsCount})</span>
            </button>
          )}
          <button
            type="button"
            onClick={loadSessions}
            disabled={isLoading || busyId !== null}
            title="Refresh active devices"
            className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-3 rounded-xl border flex items-center gap-2 text-xs ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Sessions List */}
      {isLoading ? (
        <div className="py-10 flex flex-col items-center justify-center gap-2 text-slate-500">
          <Loader2 className="w-6 h-6 text-[#5B4DB7] animate-spin" />
          <span className="text-xs font-medium">Loading active device sessions...</span>
        </div>
      ) : sessions.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800">
          No active sessions recorded.
        </div>
      ) : (
        <div className="space-y-2.5">
          {sessions.map((session) => (
            <div
              key={session.id}
              className={`p-3.5 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                session.isCurrent
                  ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60'
                  : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`p-2.5 rounded-xl shrink-0 ${
                    session.isCurrent
                      ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300'
                      : 'bg-purple-50 dark:bg-purple-950/50 text-[#5B4DB7] dark:text-purple-300'
                  }`}
                >
                  {renderDeviceIcon(session.deviceType)}
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                      {session.deviceName || 'Web Browser'}
                    </span>
                    {session.isCurrent && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        This Device
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {session.ipAddress && (
                      <span className="inline-flex items-center gap-1 font-mono">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        {session.ipAddress}
                      </span>
                    )}
                    {session.lastSeenAt && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {session.isCurrent ? 'Active now' : `Last active: ${session.lastSeenAt}`}
                      </span>
                    )}
                  </div>

                  <div className="text-[10.5px] text-slate-400 dark:text-slate-500">
                    Signed in: {session.createdAt || '—'}
                    {session.expiresAt ? ` • Expires: ${session.expiresAt}` : ''}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end shrink-0">
                {session.isCurrent ? (
                  <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/50">
                    Current Session
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleRevokeOne(session)}
                    disabled={busyId !== null}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {busyId === session.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <LogOut className="w-3.5 h-3.5" />
                    )}
                    <span>Log out</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
