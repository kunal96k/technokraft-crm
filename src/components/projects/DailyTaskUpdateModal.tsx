import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  CheckCircle2,
  PlayCircle,
  AlertTriangle,
  PauseCircle,
  Clock,
  CalendarOff,
  Loader2,
  Briefcase,
  Sparkles,
  Check,
  Kanban,
} from 'lucide-react';
import {
  DailyTaskUpdatePayload,
  DailyTaskUpdateRecord,
  DailyUpdateType,
  ProjectTaskRecord,
  TaskStatus,
} from '../../types/projects';
import { submitDailyTaskUpdate } from '../../services/dailyTaskUpdateService';
import { getISTDateString } from '../../services/authService';

export const KANBAN_STAGE_OPTIONS: { value: TaskStatus; label: string }[] = [
  { value: 'BACKLOG', label: 'Backlog' },
  { value: 'TODO', label: 'To Do' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'INTERNAL_REVIEW', label: 'Code Review' },
  { value: 'QA_TESTING', label: 'QA Testing' },
  { value: 'CLIENT_REVIEW', label: 'Client Demo' },
  { value: 'REVISION_REQUIRED', label: 'Revision Required' },
  { value: 'DEPLOYMENT', label: 'Deployment' },
  { value: 'COMPLETED', label: 'Completed' },
];

export const UPDATE_TYPE_CONFIG: {
  id: DailyUpdateType;
  label: string;
  shortLabel: string;
  description: string;
  requiresReason: boolean;
  icon: React.FC<{ className?: string }>;
  activeClass: string;
}[] = [
  {
    id: 'PROGRESS',
    label: 'Worked Today',
    shortLabel: 'Worked Today',
    description: 'Log progress & what was done today',
    requiresReason: false,
    icon: PlayCircle,
    activeClass: 'bg-blue-600 text-white border-blue-600 shadow-xs',
  },
  {
    id: 'COMPLETED',
    label: 'Completed Today',
    shortLabel: 'Completed',
    description: 'Task finished today & syncs Kanban to Completed',
    requiresReason: false,
    icon: CheckCircle2,
    activeClass: 'bg-emerald-600 text-white border-emerald-600 shadow-xs',
  },
  {
    id: 'BLOCKED',
    label: 'Blocked / Stuck',
    shortLabel: 'Blocked',
    description: 'Waiting on dependency / mentor / API',
    requiresReason: true,
    icon: AlertTriangle,
    activeClass: 'bg-rose-600 text-white border-rose-600 shadow-xs',
  },
  {
    id: 'NO_WORK_TODAY',
    label: 'No Work Today',
    shortLabel: 'No Work',
    description: 'Did not work on this task today (reason required)',
    requiresReason: true,
    icon: PauseCircle,
    activeClass: 'bg-amber-600 text-white border-amber-600 shadow-xs',
  },
  {
    id: 'HALF_DAY',
    label: 'Half Day',
    shortLabel: 'Half Day',
    description: 'Half day attendance / partial availability today',
    requiresReason: true,
    icon: Clock,
    activeClass: 'bg-orange-600 text-white border-orange-600 shadow-xs',
  },
  {
    id: 'ON_LEAVE',
    label: 'On Leave',
    shortLabel: 'On Leave',
    description: 'Absent / on approved leave today',
    requiresReason: true,
    icon: CalendarOff,
    activeClass: 'bg-purple-600 text-white border-purple-600 shadow-xs',
  },
];

export const REASON_PRESETS: Record<DailyUpdateType, string[]> = {
  PROGRESS: [
    'Implemented core logic and tested locally',
    'Built UI components and integrated APIs',
    'Fixed bugs and verified edge cases',
  ],
  COMPLETED: [
    'Completed all acceptance criteria and verified functionality',
    'Finished implementation, tested end-to-end, ready for delivery',
  ],
  BLOCKED: [
    'Waiting for backend API / database schema',
    'Blocked awaiting mentor / QA feedback',
    'Missing credentials or third-party sandbox access',
    'Environment / build configuration issue',
  ],
  NO_WORK_TODAY: [
    'Focused on higher priority assigned task today',
    'Scheduled for upcoming sprint / queued for tomorrow',
    'Assigned late in the day — will start next session',
    'Attended training / team review / onboarding session',
  ],
  HALF_DAY: [
    'Half Day — worked morning session only',
    'Half Day — worked afternoon session only',
    'Half Day leave approved due to personal / academic commitment',
  ],
  ON_LEAVE: [
    'Sick / Medical leave today',
    'Planned personal / family leave today',
    'College exam / academic schedule leave',
  ],
};

export function validateDailyUpdateInput(input: {
  updateType: DailyUpdateType;
  workSummary?: string;
  reason?: string;
  hoursSpent?: number | string;
  progressPercent?: number | string;
}): string | null {
  const summary = (input.workSummary || '').trim();
  const reason = (input.reason || '').trim();
  const hrs = Number(input.hoursSpent ?? 0);
  const pct = Number(input.progressPercent ?? 0);

  if (Number.isNaN(hrs) || hrs < 0 || hrs > 24) {
    return 'Hours spent must be between 0 and 24.';
  }
  if (Number.isNaN(pct) || pct < 0 || pct > 100) {
    return 'Progress percentage must be between 0 and 100.';
  }

  const isReasonRequired =
    input.updateType === 'BLOCKED' ||
    input.updateType === 'NO_WORK_TODAY' ||
    input.updateType === 'HALF_DAY' ||
    input.updateType === 'ON_LEAVE';

  if (isReasonRequired) {
    if (reason.length < 3 && summary.length < 3) {
      return `Please enter a clear reason (at least 3 characters) for ${
        UPDATE_TYPE_CONFIG.find((c) => c.id === input.updateType)?.shortLabel || input.updateType
      }.`;
    }
  } else {
    if (summary.length < 3) {
      return 'Please describe what you worked on or completed today (at least 3 characters).';
    }
  }
  return null;
}

interface DailyTaskUpdateModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: ProjectTaskRecord | null;
  source?: 'MY_WORK' | 'KANBAN_MODAL' | 'LOGOUT_GATE';
  attendanceStatus?: string;
  onSaved?: (result: { update: DailyTaskUpdateRecord; task: ProjectTaskRecord }) => void;
}

export const DailyTaskUpdateModal: React.FC<DailyTaskUpdateModalProps> = ({
  isOpen,
  onClose,
  task,
  source = 'MY_WORK' as const,
  attendanceStatus,
  onSaved,
}) => {
  const [updateType, setUpdateType] = useState<DailyUpdateType>('PROGRESS');
  const [workSummary, setWorkSummary] = useState('');
  const [reason, setReason] = useState('');
  const [blockers, setBlockers] = useState('');
  const [nextPlan, setNextPlan] = useState('');
  const [newStatus, setNewStatus] = useState<TaskStatus>('IN_PROGRESS');
  const [progressPercent, setProgressPercent] = useState<number>(50);
  const [hoursSpent, setHoursSpent] = useState<string>('2');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !task) return;
    const existing = task.todayUpdate;
    if (existing) {
      const tType = ((existing.updateType || 'PROGRESS').toUpperCase() as DailyUpdateType);
      setUpdateType(tType);
      setWorkSummary(existing.workSummary || '');
      setReason(existing.reason || '');
      setBlockers(existing.blockers || '');
      setNextPlan(existing.nextPlan || '');
      setNewStatus((existing.newStatus as TaskStatus) || task.status);
      setProgressPercent(existing.progressPercent ?? (task.status === 'COMPLETED' ? 100 : 50));
      setHoursSpent(existing.hoursSpent !== undefined ? String(existing.hoursSpent) : '0');
      setShowAdvanced(Boolean(existing.blockers || existing.nextPlan));
    } else {
      const isAlreadyDone = task.status === 'COMPLETED';
      const defaultType: DailyUpdateType = isAlreadyDone
        ? 'COMPLETED'
        : attendanceStatus?.toLowerCase().includes('leave')
        ? 'ON_LEAVE'
        : attendanceStatus?.toLowerCase().includes('half')
        ? 'HALF_DAY'
        : 'PROGRESS';
      setUpdateType(defaultType);
      setWorkSummary('');
      setReason('');
      setBlockers('');
      setNextPlan('');
      setNewStatus(task.status === 'TODO' || task.status === 'BACKLOG' ? 'IN_PROGRESS' : task.status);
      setProgressPercent(isAlreadyDone ? 100 : task.status === 'IN_PROGRESS' ? 50 : 25);
      setHoursSpent(defaultType === 'ON_LEAVE' ? '0' : '2');
      setShowAdvanced(false);
    }
    setError(null);
  }, [isOpen, task, attendanceStatus]);

  useEffect(() => {
    if (updateType === 'COMPLETED') {
      setNewStatus('COMPLETED');
      setProgressPercent(100);
    } else if (updateType === 'ON_LEAVE' || updateType === 'NO_WORK_TODAY') {
      setHoursSpent((prev) => (prev === '2' ? '0' : prev));
    }
  }, [updateType]);

  if (!isOpen || !task) return null;

  const activeCfg = UPDATE_TYPE_CONFIG.find((c) => c.id === updateType) || UPDATE_TYPE_CONFIG[0];
  const presets = REASON_PRESETS[updateType] || [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErr = validateDailyUpdateInput({
      updateType,
      workSummary,
      reason,
      hoursSpent,
      progressPercent,
    });
    if (validationErr) {
      setError(validationErr);
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);
      const payload: DailyTaskUpdatePayload = {
        taskId: task.id,
        updateDate: getISTDateString(),
        updateType,
        workSummary: workSummary.trim() || undefined,
        reason: reason.trim() || undefined,
        blockers: blockers.trim() || undefined,
        nextPlan: nextPlan.trim() || undefined,
        newStatus: updateType === 'COMPLETED' ? 'COMPLETED' : newStatus,
        progressPercent: updateType === 'COMPLETED' ? 100 : progressPercent,
        hoursSpent: Number(hoursSpent || 0),
        isHalfDay: updateType === 'HALF_DAY',
        isOnLeave: updateType === 'ON_LEAVE',
        source: source as DailyTaskUpdatePayload['source'],
      };
      const res = await submitDailyTaskUpdate(payload);
      onSaved?.(res);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save today’s task update');
    } finally {
      setIsSubmitting(false);
    }
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[10010] flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-xs overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Update Today's Task Progress"
    >
      <div className="bg-white dark:bg-[#1E293B] w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700/80 overflow-hidden my-6 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#5B4DB7]/10 via-purple-50/70 to-blue-50/50 dark:from-[#5B4DB7]/20 dark:via-slate-900 dark:to-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-purple-100 dark:bg-purple-900/60 text-[#5B4DB7] dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                {task.taskKey}
              </span>
              {task.projectName ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate max-w-[220px]">
                  <Briefcase className="w-3 h-3 text-slate-400 shrink-0" />
                  <span className="truncate">{task.projectName}</span>
                </span>
              ) : (
                <span className="text-[11px] font-semibold text-purple-600 dark:text-purple-400">
                  General / Intern Task
                </span>
              )}
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                <Kanban className="w-2.5 h-2.5" />
                Auto-Syncs with Kanban
              </span>
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-1.5 truncate">
              {task.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[78vh] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2 font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Update Type Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Today&apos;s Status / Outcome <span className="text-rose-500">*</span>
              </label>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Date: <strong className="text-slate-700 dark:text-slate-200">{getISTDateString()}</strong>
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {UPDATE_TYPE_CONFIG.map((opt) => {
                const Icon = opt.icon;
                const active = updateType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setUpdateType(opt.id)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer text-left ${
                      active
                        ? opt.activeClass
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{activeCfg.description}</p>
          </div>

          {/* Primary Work Done or Reason Field */}
          {activeCfg.requiresReason ? (
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                Reason ({activeCfg.shortLabel}) <span className="text-rose-500">*</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {presets.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setReason(preset)}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-purple-50 dark:hover:bg-purple-950/60 text-slate-700 dark:text-slate-300 hover:text-[#5B4DB7] border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                  >
                    + {preset}
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={`Explain reason for ${activeCfg.shortLabel.toLowerCase()} (will show in Kanban & SuperAdmin report)...`}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#5B4DB7]"
              />
              {updateType === 'HALF_DAY' && (
                <div className="pt-1">
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Partial Work Done During Half Day (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={workSummary}
                    onChange={(e) => setWorkSummary(e.target.value)}
                    placeholder="What partial work did you complete before/after your half day?"
                    className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#5B4DB7]"
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                What did you do today on this task? <span className="text-rose-500">*</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {presets.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setWorkSummary((prev) => (prev.trim() ? `${prev.trim()} — ${preset}` : preset))}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-purple-50 dark:hover:bg-purple-950/60 text-slate-700 dark:text-slate-300 hover:text-[#5B4DB7] border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                  >
                    + {preset}
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                value={workSummary}
                onChange={(e) => setWorkSummary(e.target.value)}
                placeholder="Describe exact work completed today (syncs automatically with Kanban comments & timeline)..."
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#5B4DB7]"
              />
            </div>
          )}

          {/* Kanban Stage + Hours + Progress Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                Kanban Stage Sync
              </label>
              <select
                value={updateType === 'COMPLETED' ? 'COMPLETED' : newStatus}
                disabled={updateType === 'COMPLETED'}
                onChange={(e) => setNewStatus(e.target.value as TaskStatus)}
                className="w-full px-2.5 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 disabled:opacity-70"
              >
                {KANBAN_STAGE_OPTIONS.map((stg) => (
                  <option key={stg.value} value={stg.value}>
                    {stg.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                Hours Spent Today
              </label>
              <input
                type="number"
                min={0}
                max={24}
                step={0.5}
                value={hoursSpent}
                onChange={(e) => setHoursSpent(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 font-mono"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  Progress %
                </label>
                <span className="text-xs font-bold text-[#5B4DB7] dark:text-purple-300 font-mono">
                  {updateType === 'COMPLETED' ? 100 : progressPercent}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                disabled={updateType === 'COMPLETED'}
                value={updateType === 'COMPLETED' ? 100 : progressPercent}
                onChange={(e) => setProgressPercent(Number(e.target.value))}
                className="w-full accent-[#5B4DB7] cursor-pointer"
              />
            </div>
          </div>

          {/* Optional Blockers & Next Plan */}
          <div>
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="text-xs font-semibold text-[#5B4DB7] dark:text-purple-300 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{showAdvanced ? 'Hide Blockers & Tomorrow Plan' : '+ Add Blockers / Tomorrow Next Plan'}</span>
            </button>
            {showAdvanced && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Any Blockers / Help Needed
                  </label>
                  <input
                    type="text"
                    value={blockers}
                    onChange={(e) => setBlockers(e.target.value)}
                    placeholder="Optional blocker note..."
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Next Step / Plan for Tomorrow
                  </label>
                  <input
                    type="text"
                    value={nextPlan}
                    onChange={(e) => setNextPlan(e.target.value)}
                    placeholder="What will you do next..."
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold text-white bg-[#5B4DB7] hover:bg-[#4E41A2] shadow-xs cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Syncing Update...</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>{task.todayUpdate ? 'Update Today’s Log' : 'Submit Today’s Update'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
