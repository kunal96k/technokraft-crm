import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Download, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { useToast } from '../../context/ToastContext';

interface DownloadApkModalProps {
  isOpen: boolean;
  onClose: () => void;
  isCollegePortal?: boolean;
}

const CRM_APP_FEATURES = [
  'Leads Management & Bulk Import',
  'Opportunities & Kanban Pipeline',
  'WhatsApp, Calls & Email Hub',
  'Follow-ups, Tasks & Meetings',
  'Proposals & PDF Export',
  'Attendance & Employee Directory',
];

const COLLEGE_PORTAL_APP_FEATURES = [
  'Intern Directory & Profiles',
  'Live Attendance & Percentage Logs',
  'Daily Task Updates & Tracker',
  'Project Kanban Task Board',
  'Company Holiday Calendar',
  'Official Excel, PDF & CSV Reports',
];

/**
 * Shared modal for downloading the official TechnoKraftservices CRM Android APK.
 */
export const DownloadApkModal: React.FC<DownloadApkModalProps> = ({
  isOpen,
  onClose,
  isCollegePortal = false,
}) => {
  const { toast } = useToast();

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const features = isCollegePortal ? COLLEGE_PORTAL_APP_FEATURES : CRM_APP_FEATURES;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Download TechnoKraftservices CRM Android APK"
    >
      <div
        className="bg-white dark:bg-[#1E293B] w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-in zoom-in-95 duration-150 p-5 sm:p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with App Logo + Title + Badges + Close */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white p-1.5 border border-purple-200 dark:border-purple-800 shadow-md flex items-center justify-center shrink-0">
              <img
                src="/app_logo/image.png"
                alt="TechnoKraftservices CRM Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Official Android APK
                </span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-900/60 text-[#5B4DB7] dark:text-purple-300">
                  v2.1 beta
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight mt-1 truncate">
                {isCollegePortal ? 'TechnoKraft College Portal' : 'TechnoKraftservices CRM'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                com.technokraftservices.crm
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* App Description */}
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          {isCollegePortal
            ? 'Access the TechnoKraft College Portal directly on your Android device. Monitor intern attendance, daily task updates, Kanban progress, and download reports on the go.'
            : 'Take your CRM everywhere. Seamlessly manage client relationships, sales leads, pipeline deals, project tasks, and communications on the go with real-time cloud synchronization.'}
        </p>

        {/* Compatibility & Specs Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
          <div className="bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 rounded-xl p-2.5 text-center">
            <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
              Compatibility
            </span>
            <span className="font-semibold text-slate-800 dark:text-slate-200 text-xs">
              Android 7.0 - 16+
            </span>
          </div>
          <div className="bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 rounded-xl p-2.5 text-center">
            <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
              APK Size
            </span>
            <span className="font-semibold text-slate-800 dark:text-slate-200 text-xs">
              ~5.1 MB
            </span>
          </div>
          <div className="bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 rounded-xl p-2.5 text-center col-span-2 sm:col-span-1">
            <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
              Server Sync
            </span>
            <span className="font-semibold text-slate-800 dark:text-slate-200 text-xs">
              Live Cloud CRM
            </span>
          </div>
        </div>

        {/* Integrated Modules & Features */}
        <div className="bg-purple-50/60 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-900/40 rounded-xl p-3 space-y-2 text-xs">
          <span className="font-bold text-[#5B4DB7] dark:text-purple-300 block text-[11px] uppercase tracking-wider flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            {isCollegePortal ? 'Included College Portal Features:' : 'Included CRM Modules & Capabilities:'}
          </span>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-slate-600 dark:text-slate-300 text-[11px]">
            {features.map((feat) => (
              <li key={feat} className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{feat}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Actions Footer */}
        <div className="pt-2 flex flex-col sm:flex-row items-center gap-2.5">
          <a
            href="/TechnoKraftservices-CRM.apk"
            download="TechnoKraftservices-CRM.apk"
            onClick={() => {
              try {
                toast.success('TechnoKraftservices CRM APK download started! Check your downloads.', 'Download Started');
              } catch { }
            }}
            className="w-full sm:flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 bg-gradient-to-r from-[#5B4DB7] to-[#7C3AED] hover:from-[#4E41A2] hover:to-[#6D28D9] text-white rounded-xl text-xs font-bold transition-all shadow-md hover:shadow-lg active:scale-[0.98] cursor-pointer text-center no-underline"
          >
            <Download className="w-4 h-4 animate-bounce" />
            <span>Download APK (5.1 MB)</span>
          </a>
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-5 py-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-semibold transition-colors cursor-pointer text-center"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
