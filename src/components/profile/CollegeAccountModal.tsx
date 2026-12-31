import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  GraduationCap,
  ShieldCheck,
  Mail,
  Phone,
  Building2,
  User as UserIcon,
  KeyRound,
  LogIn,
  Layers,
  CheckCircle2,
  Laptop,
} from 'lucide-react';
import { AuthUser } from '../../types/auth';
import { COLLEGE_SIDEBAR_MODULE_OPTIONS } from '../../types/college';
import { ActiveSessionsPanel } from './ActiveSessionsPanel';

interface CollegeAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: AuthUser | null;
  onOpenChangePassword: () => void;
  initialTab?: 'account' | 'sessions';
}

export const CollegeAccountModal: React.FC<CollegeAccountModalProps> = ({
  isOpen,
  onClose,
  user,
  onOpenChangePassword,
  initialTab = 'account',
}) => {
  const [activeTab, setActiveTab] = useState<'account' | 'sessions'>(initialTab);
  const [activeSessionsCount, setActiveSessionsCount] = useState<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose, initialTab]);

  if (!isOpen || !user) return null;

  const grantedSet = new Set(
    Array.isArray(user.allowedModules)
      ? user.allowedModules
      : COLLEGE_SIDEBAR_MODULE_OPTIONS.map((m) => m.id)
  );

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="College Authority Account"
    >
      <div className="w-[92vw] max-w-2xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100 animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#5B4DB7] to-indigo-700 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold truncate">{user.name}</h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/20 uppercase tracking-wider">
                  {user.collegeDesignation || user.role || 'Authority'}
                </span>
              </div>
              <p className="text-xs text-purple-100 truncate">
                {user.collegeName || 'Partner College'} {user.collegeCode ? `(${user.collegeCode})` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold text-white cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close</span>
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-6 pt-2 bg-slate-50/80 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('account')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'account'
                ? 'border-[#5B4DB7] text-[#5B4DB7] dark:border-purple-400 dark:text-purple-300'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <UserIcon className="w-3.5 h-3.5" />
            <span>Account &amp; Permissions</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sessions')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'sessions'
                ? 'border-[#5B4DB7] text-[#5B4DB7] dark:border-purple-400 dark:text-purple-300'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Laptop className="w-3.5 h-3.5" />
            <span>Active Sessions</span>
            {activeSessionsCount !== null && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold bg-purple-100 text-[#5B4DB7] dark:bg-purple-950/60 dark:text-purple-300">
                {activeSessionsCount}/5
              </span>
            )}
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto text-xs">
          {activeTab === 'sessions' ? (
            <ActiveSessionsPanel
              onSessionCountChange={setActiveSessionsCount}
              onCurrentSessionSignedOut={onClose}
            />
          ) : (
            <>
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 text-emerald-800 dark:text-emerald-300">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              <strong>College Account:</strong> Showing interns from{' '}
              <strong>{user.collegeName}</strong>.
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60">
              <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 flex items-center gap-1">
                <UserIcon className="w-3 h-3" /> Username &amp; Account ID
              </span>
              <p className="font-mono font-bold text-slate-900 dark:text-white mt-1">
                @{user.username} {user.employeeCode ? `• ${user.employeeCode}` : ''}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60">
              <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 flex items-center gap-1">
                <Building2 className="w-3 h-3" /> Department Scope
              </span>
              <p className="font-semibold text-slate-900 dark:text-white mt-1">
                {user.department || 'All College Departments'}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60">
              <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 flex items-center gap-1">
                <Mail className="w-3 h-3" /> Email Address
              </span>
              <p className="font-semibold text-slate-900 dark:text-white mt-1 truncate">
                {user.email || 'Not configured'}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60">
              <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 flex items-center gap-1">
                <Phone className="w-3 h-3" /> Contact Phone
              </span>
              <p className="font-semibold text-slate-900 dark:text-white mt-1">
                {user.phone || 'Not configured'}
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
              <LogIn className="w-3.5 h-3.5 text-emerald-600" />
              Last Portal Sign In
            </span>
            <span className="font-mono font-semibold text-slate-900 dark:text-white">
              {user.lastLoginAt || 'Active session'}
            </span>
          </div>

          {/* Granted Sidebar Modules */}
          <div className="space-y-2">
            <span className="text-[11px] uppercase tracking-wider font-bold text-slate-500 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#5B4DB7]" />
              Allowed Portal Pages ({grantedSet.size}/{COLLEGE_SIDEBAR_MODULE_OPTIONS.length})
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {COLLEGE_SIDEBAR_MODULE_OPTIONS.map((mod) => {
                const enabled = grantedSet.has(mod.id);
                return (
                  <div
                    key={mod.id}
                    className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                      enabled
                        ? 'bg-purple-50/70 dark:bg-purple-950/30 border-purple-200 dark:border-purple-800/60'
                        : 'bg-slate-50/60 dark:bg-slate-900 border-slate-200/60 dark:border-slate-800 opacity-55'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-white truncate">{mod.label}</p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{mod.desc}</p>
                    </div>
                    {enabled ? (
                      <CheckCircle2 className="w-4 h-4 text-[#5B4DB7] dark:text-purple-400 shrink-0" />
                    ) : (
                      <span className="text-[10px] font-semibold text-slate-400 shrink-0">Locked</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenChangePassword();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#5B4DB7] hover:bg-[#4d3fa5] text-white text-xs font-semibold cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Reset Password</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
