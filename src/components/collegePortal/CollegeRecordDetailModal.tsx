import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export interface DetailMetadataItem {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}

export interface DetailTextSection {
  title: string;
  content: string;
  tone?: 'default' | 'purple' | 'amber' | 'rose' | 'emerald';
}

export interface DetailTaskListItem {
  key: string;
  title: string;
  status?: string;
  dueDate?: string;
}

export interface CollegeRecordDetailPayload {
  subtitle?: string;
  title: string;
  badges?: React.ReactNode;
  metadata?: DetailMetadataItem[];
  sections?: DetailTextSection[];
  taskItems?: {
    title: string;
    items: DetailTaskListItem[];
  };
}

interface CollegeRecordDetailModalProps {
  detail: CollegeRecordDetailPayload | null;
  onClose: () => void;
}

const SECTION_TONE_CLASSES: Record<NonNullable<DetailTextSection['tone']>, string> = {
  default:
    'bg-slate-50 dark:bg-slate-800/50 border-slate-200/70 dark:border-slate-700/60 text-slate-700 dark:text-slate-200',
  purple:
    'bg-purple-50/60 dark:bg-purple-950/30 border-purple-200/70 dark:border-purple-900/50 text-slate-800 dark:text-slate-200',
  amber:
    'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200/70 dark:border-amber-900/50 text-amber-900 dark:text-amber-200',
  rose:
    'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200/70 dark:border-rose-900/50 text-rose-800 dark:text-rose-200',
  emerald:
    'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200/70 dark:border-emerald-900/50 text-emerald-900 dark:text-emerald-200',
};

export const CollegeRecordDetailModal: React.FC<CollegeRecordDetailModalProps> = ({
  detail,
  onClose,
}) => {
  useEffect(() => {
    if (!detail) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [detail, onClose]);

  if (!detail) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={detail.title}
    >
      <div className="w-[94vw] max-w-2xl max-h-[88vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0 space-y-1">
            {detail.subtitle && (
              <div className="text-[11px] font-mono font-bold text-[#5B4DB7] dark:text-purple-400 break-words">
                {detail.subtitle}
              </div>
            )}
            <h3 className="text-base font-bold text-slate-900 dark:text-white break-words leading-snug">
              {detail.title}
            </h3>
            {detail.badges && <div className="flex flex-wrap items-center gap-1.5 pt-0.5">{detail.badges}</div>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-4 text-xs">
          {detail.metadata && detail.metadata.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {detail.metadata.map((item, idx) => (
                <div
                  key={`${item.label}-${idx}`}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40"
                >
                  <span className="text-[10px] font-medium text-slate-400 block mb-0.5">
                    {item.label}
                  </span>
                  <div
                    className={`text-xs font-semibold text-slate-900 dark:text-white break-words ${
                      item.mono ? 'font-mono' : ''
                    }`}
                  >
                    {item.value || '—'}
                  </div>
                </div>
              ))}
            </div>
          )}

          {detail.sections &&
            detail.sections.map((sec, idx) => (
              <div key={`${sec.title}-${idx}`} className="space-y-1.5">
                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block">
                  {sec.title}
                </span>
                <div
                  className={`p-3.5 rounded-xl border whitespace-pre-wrap break-words leading-relaxed ${
                    SECTION_TONE_CLASSES[sec.tone || 'default']
                  }`}
                >
                  {sec.content}
                </div>
              </div>
            ))}

          {detail.taskItems && detail.taskItems.items.length > 0 && (
            <div className="space-y-2">
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block">
                {detail.taskItems.title} ({detail.taskItems.items.length})
              </span>
              <div className="space-y-2">
                {detail.taskItems.items.map((t, idx) => (
                  <div
                    key={`${t.key}-${idx}`}
                    className="p-3 rounded-xl border border-rose-200/80 dark:border-rose-900/50 bg-rose-50/50 dark:bg-rose-950/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5"
                  >
                    <div className="min-w-0">
                      <span className="font-mono font-bold text-[#5B4DB7] dark:text-purple-300 mr-2">
                        {t.key}
                      </span>
                      <span className="font-medium text-slate-800 dark:text-slate-200 break-words">
                        {t.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 text-[10px] font-mono text-slate-500">
                      {t.status && (
                        <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold">
                          {t.status.replace(/_/g, ' ')}
                        </span>
                      )}
                      {t.dueDate && <span>Due: {t.dueDate}</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex justify-end shrink-0">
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
