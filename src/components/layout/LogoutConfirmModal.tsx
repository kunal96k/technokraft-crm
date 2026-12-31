import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  LogOut,
  X,
  Clock,
  AlertTriangle,
  ShieldCheck,
  Loader2,
  CheckCircle2,
  ClipboardCheck,
  RefreshCw,
} from 'lucide-react';
import { AuthUser } from '../../types/auth';
import { useAuth } from '../../context/AuthContext';
import { useLiveWorkingTime } from '../../utils/workingHoursUtils';
import { LogoutTaskCheckResponse } from '../../types/projects';
import { checkLogoutTaskEligibility } from '../../services/dailyTaskUpdateService';
import { PendingDailyUpdatesModal } from '../projects/PendingDailyUpdatesModal';
import { isSuperAdminOrSystemAdmin, isCollegePortalUser } from '../../utils/securityUtils';

interface LogoutConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
  user: AuthUser | null;
}

export const LogoutConfirmModal: React.FC<LogoutConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  user,
}) => {
  const { logoutAll } = useAuth();
  const isCollegePortal = isCollegePortalUser(user);
  const bypassTaskCheck = isSuperAdminOrSystemAdmin(user) || isCollegePortal;
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [pendingAllLogoutAfterTasks, setPendingAllLogoutAfterTasks] = useState(false);
  const [phase, setPhase] = useState<'checking' | 'pending_tasks' | 'ready'>(
    bypassTaskCheck ? 'ready' : 'checking'
  );
  const [taskCheck, setTaskCheck] = useState<LogoutTaskCheckResponse | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [justClearedUpdates, setJustClearedUpdates] = useState(false);
  const liveWorking = useLiveWorkingTime(user, 1000);

  const runTaskCheck = useCallback(async () => {
    if (bypassTaskCheck) {
      setPhase('ready');
      setTaskCheck(null);
      setCheckError(null);
      return;
    }
    setPhase('checking');
    setCheckError(null);
    setJustClearedUpdates(false);
    try {
      const res = await checkLogoutTaskEligibility();
      setTaskCheck(res);
      if (!res.canLogoutImmediately && (res.pendingCount || 0) > 0) {
        setPhase('pending_tasks');
      } else {
        setPhase('ready');
      }
    } catch (err: any) {
      console.warn('[LogoutConfirmModal] Failed to check daily task eligibility:', err);
      setCheckError(err?.message || 'Unable to verify assigned tasks right now.');
      setPhase('ready');
    }
  }, [bypassTaskCheck]);

  useEffect(() => {
    if (isOpen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      runTaskCheck();
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    } else {
      setPhase('checking');
      setTaskCheck(null);
      setCheckError(null);
      setJustClearedUpdates(false);
      setPendingAllLogoutAfterTasks(false);
    }
  }, [isOpen, runTaskCheck]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isLoggingOut && phase === 'ready') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoggingOut, phase, onClose]);

  if (!isOpen) return null;

  const handleConfirm = async () => {
    setIsLoggingOut(true);
    try {
      await onConfirm();
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleEndShiftAllDevices = async () => {
    if (!bypassTaskCheck && (taskCheck?.pendingCount || 0) > 0) {
      setPendingAllLogoutAfterTasks(true);
      setPhase('pending_tasks');
      return;
    }
    setIsLoggingOut(true);
    try {
      await logoutAll();
      onClose();
    } finally {
      setIsLoggingOut(false);
    }
  };

  if (phase === 'pending_tasks' && taskCheck && !bypassTaskCheck) {
    return (
      <PendingDailyUpdatesModal
        isOpen={isOpen}
        onClose={() => {
          setPendingAllLogoutAfterTasks(false);
          onClose();
        }}
        checkData={taskCheck}
        mode="logout"
        onCompleted={async (updatedCheck) => {
          setTaskCheck(updatedCheck);
          if (updatedCheck.canLogoutImmediately || (updatedCheck.pendingCount || 0) === 0) {
            if (pendingAllLogoutAfterTasks) {
              setPendingAllLogoutAfterTasks(false);
              await logoutAll();
              onClose();
              return;
            }
            setJustClearedUpdates(true);
            setPhase('ready');
          } else {
            setPhase('pending_tasks');
          }
        }}
      />
    );
  }

  const loginDisplay = user?.lastLoginAt || user?.loginTime || 'Today';

  const modalContent = (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isLoggingOut && phase === 'ready') {
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Confirm Sign Out"
    >
      <div className="relative w-full max-w-md bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700/80 overflow-hidden text-slate-900 dark:text-slate-100 animate-in zoom-in-95 duration-150">
        {phase === 'checking' ? (
          <div className="p-8 flex flex-col items-center text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800 flex items-center justify-center">
              <Loader2 className="w-6 h-6 text-[#5B4DB7] animate-spin" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Checking Today&apos;s Assigned Tasks...
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Verifying daily task updates &amp; attendance status before sign out.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Top Header */}
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-rose-50/50 dark:bg-rose-950/20">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 border border-rose-200/60 dark:border-rose-800/60">
                  <LogOut className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                    Confirm Sign Out
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    End active work session in CRM
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={isLoggingOut}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-4">
              {/* Task Update Verification Status Banner (hidden for Super Admin & System Administrator) */}
              {!bypassTaskCheck && (checkError ? (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-center justify-between gap-2 text-xs text-amber-800 dark:text-amber-300">
                  <span>{checkError}</span>
                  <button
                    type="button"
                    onClick={runTaskCheck}
                    className="inline-flex items-center gap-1 font-bold text-amber-900 dark:text-amber-200 hover:underline shrink-0 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Retry
                  </button>
                </div>
              ) : taskCheck ? (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <div className="text-xs text-emerald-900 dark:text-emerald-200">
                      <span className="font-bold block">
                        {taskCheck.hasOtherActiveSessions
                          ? `${taskCheck.activeSessionCount} Active Devices Signed In`
                          : justClearedUpdates
                            ? 'Today’s Task Updates Synced to Kanban!'
                            : taskCheck.totalActiveTasks === 0 && taskCheck.completedTodayCount === 0
                              ? 'No Pending Assigned Tasks'
                              : `All Today’s Tasks Updated (${taskCheck.updatedTodayCount})`}
                      </span>
                      <span className="text-[11px] text-emerald-700 dark:text-emerald-300">
                        {taskCheck.reasonMessage}
                      </span>
                    </div>
                  </div>
                  {(taskCheck.updatedTodayCount > 0 || taskCheck.totalActiveTasks > 0) && (
                    <button
                      type="button"
                      onClick={() => setPhase('pending_tasks')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100/50 shrink-0 cursor-pointer"
                    >
                      <ClipboardCheck className="w-3 h-3" />
                      Edit
                    </button>
                  )}
                </div>
              ) : null)}

              {/* Warning Message Box */}
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                  {isCollegePortal ? (
                    <>
                      <span className="font-semibold block mb-0.5">End College Portal Session</span>
                      Are you sure you want to sign out from {user?.collegeName || 'this device in the College Authority Portal'}? Your logout will be recorded in audit logs.
                    </>
                  ) : taskCheck?.hasOtherActiveSessions ? (
                    <>
                      <span className="font-semibold block mb-0.5">Multi-Device Session Active</span>
                      Signing out here only logs out <strong>this device</strong> and keeps your live working shift running on your other active device(s). Use &ldquo;End Shift All&rdquo; below to clock out everywhere.
                    </>
                  ) : (
                    <>
                      <span className="font-semibold block mb-0.5">Work Hours Warning</span>
                      Are you sure you want to sign out? Your live working session will end and your total working hours for today will be stopped and recorded.
                    </>
                  )}
                </div>
              </div>

              {/* Session Summary Card */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/60 dark:bg-slate-800/40 p-4 space-y-3">
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/60 dark:border-slate-700/60">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {user?.name || 'TechnoKraft Employee'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      @{user?.username || 'user'}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-purple-50 dark:bg-purple-900/40 text-[#5B4DB7] dark:text-purple-300 border border-purple-200 dark:border-purple-700/50">
                    <ShieldCheck className="w-3 h-3" />
                    {user?.accessRole || user?.role || 'Employee'}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">Logged In At:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 font-mono">
                    {loginDisplay}
                  </span>
                </div>

                {isCollegePortal ? (
                  <>
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="text-slate-500 dark:text-slate-400 font-medium shrink-0">Partner College:</span>
                      <span className="font-semibold text-[#5B4DB7] dark:text-purple-300 truncate text-right">
                        {user?.collegeName || 'Partner College'}
                        {user?.collegeCode ? ` (${user.collegeCode})` : ''}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400 font-medium">Portal Session:</span>
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-purple-100 dark:bg-purple-950/60 text-[#5B4DB7] dark:text-purple-300">
                        {user?.collegeDesignation || user?.role || 'College Authority'}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        Live Working Time:
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 font-mono">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          {liveWorking.formatted}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400 font-medium">Today&apos;s Break Time:</span>
                      <span className="font-semibold text-amber-700 dark:text-amber-400 font-mono">
                        {user?.todayBreakTime && user.todayBreakTime !== '---' ? user.todayBreakTime : '0m'}
                      </span>
                    </div>
                  </>
                )}

                <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 text-[11px] text-slate-400 dark:text-slate-500">
                  {isCollegePortal ? (
                    <>Portal session upon sign out: <strong className="text-rose-600 dark:text-rose-400">Closed &amp; Audited</strong></>
                  ) : (
                    <>Status upon sign out: <strong className="text-rose-600 dark:text-rose-400">Logged Out</strong></>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isLoggingOut}
                className="px-3.5 py-2 text-xs font-semibold rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700/70 transition-colors cursor-pointer"
              >
                Stay Logged In
              </button>
              {!isCollegePortal && taskCheck?.hasOtherActiveSessions && (
                <button
                  type="button"
                  onClick={handleEndShiftAllDevices}
                  disabled={isLoggingOut}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  End Shift All
                </button>
              )}
              <button
                type="button"
                onClick={handleConfirm}
                disabled={isLoggingOut}
                className="flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl text-white bg-rose-600 hover:bg-rose-700 active:scale-98 transition-all shadow-xs cursor-pointer disabled:opacity-50"
              >
                {isLoggingOut ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Signing Out...
                  </>
                ) : (
                  <>
                    <LogOut className="w-3.5 h-3.5" />
                    {taskCheck?.hasOtherActiveSessions ? 'Sign Out This Device' : 'End Session & Sign Out'}
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
