import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  AlertTriangle,
  CheckCircle2,
  Clock,
  CalendarOff,
  Loader2,
  Briefcase,
  ChevronDown,
  ChevronUp,
  LogOut,
  Check,
  Kanban,
} from 'lucide-react';
import {
  DailyTaskUpdatePayload,
  DailyUpdateType,
  LogoutTaskCheckResponse,
  ProjectTaskRecord,
  TaskStatus,
} from '../../types/projects';
import { submitBatchDailyTaskUpdates, getUpdateTypeMeta } from '../../services/dailyTaskUpdateService';
import { getISTDateString } from '../../services/authService';
import {
  KANBAN_STAGE_OPTIONS,
  REASON_PRESETS,
  UPDATE_TYPE_CONFIG,
  validateDailyUpdateInput,
} from './DailyTaskUpdateModal';

interface TaskDraftState {
  taskId: number;
  include: boolean;
  updateType: DailyUpdateType;
  workSummary: string;
  reason: string;
  newStatus: TaskStatus;
  progressPercent: number;
  hoursSpent: string;
}

interface PendingDailyUpdatesModalProps {
  isOpen: boolean;
  onClose: () => void;
  checkData: LogoutTaskCheckResponse;
  mode?: 'logout' | 'daily';
  onCompleted: (updatedCheck: LogoutTaskCheckResponse) => void;
}

export const PendingDailyUpdatesModal: React.FC<PendingDailyUpdatesModalProps> = ({
  isOpen,
  onClose,
  checkData,
  mode = 'logout',
  onCompleted,
}) => {
  const [applyDayMode, setApplyDayMode] = useState<'NONE' | 'HALF_DAY' | 'ON_LEAVE'>('NONE');
  const [dayReason, setDayReason] = useState('');
  const [dayHoursSpent, setDayHoursSpent] = useState('0');
  const [drafts, setDrafts] = useState<Record<number, TaskDraftState>>({});
  const [showAlreadyUpdated, setShowAlreadyUpdated] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    // Default to task-by-task update so individual task summaries are visible even on half days;
    // only pre-select On Leave batch mode if attendance explicitly indicates On Leave.
    if (checkData.isOnLeaveAttendance) {
      setApplyDayMode('ON_LEAVE');
      setDayReason('Marked On Leave in attendance today');
    } else {
      setApplyDayMode('NONE');
      setDayReason(checkData.isHalfDayAttendance ? 'Half Day shift / attendance today' : '');
    }
    setDayHoursSpent('0');

    const initialDrafts: Record<number, TaskDraftState> = {};
    const allTasks = [...(checkData.pendingTasks || []), ...(checkData.updatedTodayTasks || [])];
    for (const t of allTasks) {
      const existing = t.todayUpdate;
      const isPending = (checkData.pendingTasks || []).some((p) => p.id === t.id);
      if (existing) {
        initialDrafts[t.id] = {
          taskId: t.id,
          include: false, // already updated, user toggles if editing
          updateType: (existing.updateType as DailyUpdateType) || 'PROGRESS',
          workSummary: existing.workSummary || '',
          reason: existing.reason || '',
          newStatus: (existing.newStatus as TaskStatus) || t.status,
          progressPercent: existing.progressPercent ?? 50,
          hoursSpent: existing.hoursSpent !== undefined ? String(existing.hoursSpent) : '0',
        };
      } else {
        initialDrafts[t.id] = {
          taskId: t.id,
          include: isPending,
          updateType: 'PROGRESS',
          workSummary: '',
          reason: '',
          newStatus: t.status === 'TODO' || t.status === 'BACKLOG' ? 'IN_PROGRESS' : t.status,
          progressPercent: t.status === 'IN_PROGRESS' ? 50 : 25,
          hoursSpent: '2',
        };
      }
    }
    setDrafts(initialDrafts);
    setShowAlreadyUpdated(checkData.pendingCount === 0);
    setError(null);
  }, [isOpen, checkData]);

  if (!isOpen) return null;

  const pendingTasks = checkData.pendingTasks || [];
  const updatedTasks = checkData.updatedTodayTasks || [];

  const updateDraft = (taskId: number, patch: Partial<TaskDraftState>) => {
    setDrafts((prev) => {
      const curr = prev[taskId];
      if (!curr) return prev;
      const next = { ...curr, ...patch };
      if (patch.updateType === 'COMPLETED') {
        next.newStatus = 'COMPLETED';
        next.progressPercent = 100;
      } else if (patch.updateType === 'NO_WORK_TODAY' || patch.updateType === 'ON_LEAVE') {
        if (curr.hoursSpent === '2' && !patch.hoursSpent) {
          next.hoursSpent = '0';
        }
      }
      return { ...prev, [taskId]: next };
    });
  };

  const handleSubmitAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const payloads: DailyTaskUpdatePayload[] = [];
    const tasksToValidate: ProjectTaskRecord[] = [];

    if (applyDayMode === 'NONE') {
      // Every pending task MUST have a valid update
      for (const t of pendingTasks) {
        tasksToValidate.push(t);
      }
      // Plus any already-updated tasks the user chose to edit
      for (const t of updatedTasks) {
        if (drafts[t.id]?.include) {
          tasksToValidate.push(t);
        }
      }
    } else {
      // Half day / On Leave day mode: validate dayReason, PLUS any tasks the user filled workSummary/reason for
      if (dayReason.trim().length < 3) {
        setError(
          `Please enter a reason for ${
            applyDayMode === 'HALF_DAY' ? 'Half Day' : 'Leave'
          } (minimum 3 characters).`
        );
        return;
      }
      const dayHrs = Number(dayHoursSpent || 0);
      if (Number.isNaN(dayHrs) || dayHrs < 0 || dayHrs > 24) {
        setError('Hours worked must be between 0 and 24.');
        return;
      }

      // If user explicitly filled a summary/reason on a specific pending task (e.g., completed 1 task before half day), include it individually
      for (const t of [...pendingTasks, ...updatedTasks]) {
        const d = drafts[t.id];
        if (!d) continue;
        const hasSpecificInput = d.workSummary.trim().length >= 3 || d.reason.trim().length >= 3;
        if (hasSpecificInput && (pendingTasks.some((p) => p.id === t.id) || d.include)) {
          tasksToValidate.push(t);
        }
      }
    }

    for (const t of tasksToValidate) {
      const d = drafts[t.id];
      if (!d) continue;
      const errMsg = validateDailyUpdateInput({
        updateType: d.updateType,
        workSummary: d.workSummary,
        reason: d.reason,
        hoursSpent: d.hoursSpent,
        progressPercent: d.progressPercent,
      });
      if (errMsg) {
        setError(`[${t.taskKey}] ${errMsg}`);
        return;
      }
      payloads.push({
        taskId: t.id,
        updateDate: checkData.todayDate || getISTDateString(),
        updateType: d.updateType,
        workSummary: d.workSummary.trim() || undefined,
        reason: d.reason.trim() || undefined,
        newStatus: d.updateType === 'COMPLETED' ? 'COMPLETED' : d.newStatus,
        progressPercent: d.updateType === 'COMPLETED' ? 100 : d.progressPercent,
        hoursSpent: Number(d.hoursSpent || 0),
        isHalfDay: d.updateType === 'HALF_DAY' || applyDayMode === 'HALF_DAY',
        isOnLeave: d.updateType === 'ON_LEAVE' || applyDayMode === 'ON_LEAVE',
        source: mode === 'logout' ? 'LOGOUT_GATE' : 'MY_WORK',
      });
    }

    if (payloads.length === 0 && applyDayMode === 'NONE') {
      setError('No task updates selected to submit.');
      return;
    }

    try {
      setIsSubmitting(true);
      const resultCheck = await submitBatchDailyTaskUpdates({
        updateDate: checkData.todayDate || getISTDateString(),
        source: mode === 'logout' ? 'LOGOUT_GATE' : 'MY_WORK',
        applyDayMode,
        dayReason: applyDayMode !== 'NONE' ? dayReason.trim() : undefined,
        dayHoursSpent: applyDayMode === 'HALF_DAY' ? Number(dayHoursSpent || 0) : 0,
        updates: payloads,
      });
      onCompleted(resultCheck);
    } catch (err: any) {
      setError(err?.message || 'Failed to save today’s task updates.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderTaskRow = (task: ProjectTaskRecord, isPending: boolean) => {
    const d = drafts[task.id];
    if (!d) return null;
    const isEditingExisting = !isPending && d.include;
    const existingMeta = task.todayUpdate ? getUpdateTypeMeta(task.todayUpdate.updateType) : null;
    const typeCfg = UPDATE_TYPE_CONFIG.find((c) => c.id === d.updateType) || UPDATE_TYPE_CONFIG[0];
    const presets = REASON_PRESETS[d.updateType] || [];

    return (
      <div
        key={task.id}
        className={`rounded-xl border p-4 space-y-3 transition-all ${
          isPending
            ? 'bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 shadow-2xs'
            : 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-900/60'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-purple-100 dark:bg-purple-900/50 text-[#5B4DB7] dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                {task.taskKey}
              </span>
              {task.projectName ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  <Briefcase className="w-3 h-3 text-slate-400" />
                  {task.projectName}
                </span>
              ) : (
                <span className="text-[11px] font-semibold text-purple-600 dark:text-purple-400">
                  General / Intern Task
                </span>
              )}
              <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {task.status.replace('_', ' ')}
              </span>
              {existingMeta && (
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${existingMeta.badgeClass}`}>
                  ✓ {existingMeta.shortLabel}
                </span>
              )}
            </div>
            <h4 className="text-xs font-bold text-slate-900 dark:text-white mt-1">{task.title}</h4>
          </div>

          {!isPending && (
            <button
              type="button"
              onClick={() => updateDraft(task.id, { include: !d.include })}
              className="text-[11px] font-bold px-3 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100/60 dark:hover:bg-emerald-900/40 cursor-pointer shrink-0"
            >
              {isEditingExisting ? 'Cancel Edit' : 'Edit Today’s Update'}
            </button>
          )}
        </div>

        {!isPending && !isEditingExisting && task.todayUpdate && (
          <p className="text-[11px] text-slate-600 dark:text-slate-300 bg-white/70 dark:bg-slate-900/40 px-3 py-2 rounded-lg border border-emerald-100 dark:border-emerald-900/40">
            {task.todayUpdate.workSummary || task.todayUpdate.reason}
          </p>
        )}

        {(isPending || isEditingExisting) && applyDayMode === 'NONE' && (
          <div className="space-y-3 pt-1">
            {/* Update Type Buttons */}
            <div className="flex flex-wrap gap-1.5">
              {UPDATE_TYPE_CONFIG.map((opt) => {
                const Icon = opt.icon;
                const active = d.updateType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateDraft(task.id, { updateType: opt.id })}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-all cursor-pointer ${
                      active
                        ? opt.activeClass
                        : 'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{opt.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Presets */}
            <div className="flex flex-wrap gap-1">
              {presets.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() =>
                    updateDraft(task.id, typeCfg.requiresReason ? { reason: p } : { workSummary: p })
                  }
                  className="text-[10px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-900/70 hover:bg-purple-50 dark:hover:bg-purple-950/50 text-slate-600 dark:text-slate-300 hover:text-[#5B4DB7] border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  + {p}
                </button>
              ))}
            </div>

            {/* Summary / Reason Textarea */}
            {typeCfg.requiresReason ? (
              <textarea
                rows={2}
                value={d.reason}
                onChange={(e) => updateDraft(task.id, { reason: e.target.value })}
                placeholder={`Enter mandatory reason for ${typeCfg.shortLabel.toLowerCase()}...`}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#5B4DB7]"
              />
            ) : (
              <textarea
                rows={2}
                value={d.workSummary}
                onChange={(e) => updateDraft(task.id, { workSummary: e.target.value })}
                placeholder="What did you complete or work on today for this task?"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#5B4DB7]"
              />
            )}

            {/* Stage + Hours + Progress */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
              <div>
                <label className="block font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Kanban Stage
                </label>
                <select
                  value={d.updateType === 'COMPLETED' ? 'COMPLETED' : d.newStatus}
                  disabled={d.updateType === 'COMPLETED'}
                  onChange={(e) => updateDraft(task.id, { newStatus: e.target.value as TaskStatus })}
                  className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  {KANBAN_STAGE_OPTIONS.map((stg) => (
                    <option key={stg.value} value={stg.value}>
                      {stg.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Hours Today
                </label>
                <input
                  type="number"
                  min={0}
                  max={24}
                  step={0.5}
                  value={d.hoursSpent}
                  onChange={(e) => updateDraft(task.id, { hoursSpent: e.target.value })}
                  className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold font-mono text-slate-800 dark:text-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Progress: <span className="text-[#5B4DB7] font-mono">{d.updateType === 'COMPLETED' ? 100 : d.progressPercent}%</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  disabled={d.updateType === 'COMPLETED'}
                  value={d.updateType === 'COMPLETED' ? 100 : d.progressPercent}
                  onChange={(e) => updateDraft(task.id, { progressPercent: Number(e.target.value) })}
                  className="w-full accent-[#5B4DB7] mt-1.5 cursor-pointer"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[10010] flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-xs overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Daily Task Update Before Logout"
    >
      <div className="bg-white dark:bg-[#1E293B] w-full max-w-3xl rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700/80 overflow-hidden my-6 animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div
          className={`px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0 ${
            mode === 'logout'
              ? 'bg-amber-50/70 dark:bg-amber-950/30'
              : 'bg-purple-50/60 dark:bg-purple-950/20'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                mode === 'logout'
                  ? 'bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                  : 'bg-purple-100 dark:bg-purple-900/50 text-[#5B4DB7] dark:text-purple-300 border-purple-200 dark:border-purple-800'
              }`}
            >
              {mode === 'logout' ? <AlertTriangle className="w-5 h-5" /> : <Kanban className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-tight">
                {mode === 'logout'
                  ? 'Daily Task Update Required Before Sign Out'
                  : 'Update Today’s Assigned Tasks'}
              </h2>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                {checkData.reasonMessage} • Today ({checkData.todayDate}) • Attendance:{' '}
                <strong className="text-slate-800 dark:text-slate-200">{checkData.attendanceStatus}</strong>
              </p>
            </div>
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

        {/* Body */}
        <form onSubmit={handleSubmitAll} className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2 font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Day Mode Quick Switcher (Normal / Half Day / Leave) */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/50 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Day Availability / Quick Half-Day or Leave Mode
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Update tasks individually below, or mark Half Day / On Leave for all remaining tasks at once.
                </p>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setApplyDayMode('NONE')}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                    applyDayMode === 'NONE'
                      ? 'bg-[#5B4DB7] text-white border-[#5B4DB7]'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Update Task-by-Task
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setApplyDayMode('HALF_DAY');
                    if (!dayReason) setDayReason('Half Day today — partial working hours');
                  }}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                    applyDayMode === 'HALF_DAY'
                      ? 'bg-orange-600 text-white border-orange-600'
                      : 'bg-white dark:bg-slate-800 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800'
                  }`}
                >
                  <Clock className="w-3 h-3" />
                  Half Day
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setApplyDayMode('ON_LEAVE');
                    if (!dayReason) setDayReason('On Leave today');
                  }}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                    applyDayMode === 'ON_LEAVE'
                      ? 'bg-purple-600 text-white border-purple-600'
                      : 'bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800'
                  }`}
                >
                  <CalendarOff className="w-3 h-3" />
                  On Leave
                </button>
              </div>
            </div>

            {applyDayMode !== 'NONE' && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2.5 animate-in fade-in duration-150">
                <div className="flex flex-wrap gap-1.5">
                  {(applyDayMode === 'HALF_DAY' ? REASON_PRESETS.HALF_DAY : REASON_PRESETS.ON_LEAVE).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setDayReason(p)}
                      className="text-[11px] px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#5B4DB7] cursor-pointer"
                    >
                      + {p}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className={applyDayMode === 'HALF_DAY' ? 'sm:col-span-3' : 'sm:col-span-4'}>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {applyDayMode === 'HALF_DAY' ? 'Half Day Reason & Notes' : 'Leave Reason'} <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={dayReason}
                      onChange={(e) => setDayReason(e.target.value)}
                      placeholder="Enter reason (applies cleanly to your remaining pending tasks today)..."
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  {applyDayMode === 'HALF_DAY' && (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Hours Worked
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={24}
                        step={0.5}
                        value={dayHoursSpent}
                        onChange={(e) => setDayHoursSpent(e.target.value)}
                        className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold text-slate-900 dark:text-white"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Empty Tasks Fallback */}
          {pendingTasks.length === 0 && updatedTasks.length === 0 && (
            <div className="p-8 text-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
              <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                No assigned tasks pending today
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                You currently have no open assigned tasks requiring a daily update.
              </p>
            </div>
          )}

          {/* Pending Tasks List */}
          {pendingTasks.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                  Pending Updates for Today ({pendingTasks.length})
                </h3>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Every update automatically syncs with Kanban Board & Comments
                </span>
              </div>
              {applyDayMode !== 'NONE' && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
                  <strong>{applyDayMode === 'HALF_DAY' ? 'Half Day' : 'On Leave'}</strong> mode will automatically log your reason across all <strong>{pendingTasks.length}</strong> pending task(s) listed below so you can sign out right away.
                </div>
              )}
              <div className="space-y-3">{pendingTasks.map((t) => renderTaskRow(t, true))}</div>
            </div>
          )}

          {/* Already Updated Today Section */}
          {updatedTasks.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowAlreadyUpdated((v) => !v)}
                className="flex items-center justify-between w-full text-left cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  Already Updated / Completed Today ({updatedTasks.length})
                </span>
                {showAlreadyUpdated ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>
              {showAlreadyUpdated && (
                <div className="space-y-2.5">{updatedTasks.map((t) => renderTaskRow(t, false))}</div>
              )}
            </div>
          )}

          {/* Footer Buttons */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 sticky bottom-0 bg-white dark:bg-[#1E293B]">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {mode === 'logout' ? 'Stay Logged In' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white shadow-xs cursor-pointer disabled:opacity-50 ${
                mode === 'logout'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-[#5B4DB7] hover:bg-[#4E41A2]'
              }`}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving & Syncing with Kanban...</span>
                </>
              ) : mode === 'logout' ? (
                <>
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Save Today’s Updates & Continue Sign Out</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Submit All Task Updates</span>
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
