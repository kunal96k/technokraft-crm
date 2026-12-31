import React, { useState } from 'react';
import {
  X,
  CheckSquare,
  Bug,
  Sparkles,
  FileText,
  Clock,
  Calendar,
  Tag,
  User,
  Send,
  Paperclip,
  ArrowRight,
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  PlayCircle,
  FileCode2,
  Trash2,
  MessageSquare,
  History,
  Download,
  Briefcase,
  UserCheck,
  Loader2,
  ClipboardCheck,
  Edit3,
  Lock,
} from 'lucide-react';
import { ProjectTaskRecord, TaskStatus, TaskCommentRecord } from '../../types/projects';
import { EmployeeAvatar } from '../common/EmployeeAvatar';
import { EmployeeSelect } from '../common/EmployeeSelect';
import { updateTaskStatus, reassignTask, addTaskComment, uploadTaskAttachment, downloadTaskAttachment, fetchTaskById } from '../../services/taskService';
import { submitDailyTaskUpdate, getUpdateTypeMeta } from '../../services/dailyTaskUpdateService';
import { DailyTaskUpdateModal } from './DailyTaskUpdateModal';
import { useAuth } from '../../context/AuthContext';
import { canModifyTask, canViewProjectBudget } from '../../utils/securityUtils';

interface TaskDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  task?: ProjectTaskRecord | null;
  taskId?: number | null;
  readOnly?: boolean;
  fetchTaskDetails?: (taskId: number) => Promise<ProjectTaskRecord>;
  onTaskUpdated?: (updatedTask: ProjectTaskRecord) => void;
  onTaskDeleted?: (taskId: number) => void;
}

export const TaskDetailsModal: React.FC<TaskDetailsModalProps> = ({
  isOpen,
  onClose,
  task: initialTask,
  taskId,
  readOnly = false,
  fetchTaskDetails,
  onTaskUpdated,
  onTaskDeleted,
}) => {
  const { user: authUser } = useAuth();
  const [task, setTask] = React.useState<ProjectTaskRecord | null>(initialTask || null);
  const isReadOnlyModal = Boolean(readOnly);
  const canModify = !isReadOnlyModal && canModifyTask(authUser, task);
  const canSeeBudget = !isReadOnlyModal && canViewProjectBudget(authUser);
  const [isLoading, setIsLoading] = React.useState<boolean>(false);
  const [isFetchingDetails, setIsFetchingDetails] = React.useState<boolean>(false);
  const [detailsError, setDetailsError] = React.useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'comments' | 'dailyUpdates' | 'history' | 'files'>('comments');
  const [commentText, setCommentText] = useState('');
  const [syncCommentAsDaily, setSyncCommentAsDaily] = useState(false);
  const [isPostingComment, setIsPostingComment] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [revisionNotes, setRevisionNotes] = useState('');
  const [showRevisionInput, setShowRevisionInput] = useState(false);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [isDailyModalOpen, setIsDailyModalOpen] = useState(false);

  const reloadTaskDetails = React.useCallback(
    (idToFetch: number) => {
      const loader = fetchTaskDetails || fetchTaskById;
      setIsFetchingDetails(true);
      setDetailsError(null);
      loader(idToFetch)
        .then((data) => {
          setTask(data);
          setDetailsError(null);
        })
        .catch((err: any) => {
          console.error('Failed to fetch task details:', err);
          setDetailsError(err?.message || 'Unable to load latest task comments and activity.');
        })
        .finally(() => {
          setIsLoading(false);
          setIsFetchingDetails(false);
        });
    },
    [fetchTaskDetails]
  );

  React.useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  React.useEffect(() => {
    const resolvedId = taskId || initialTask?.id;
    if (initialTask) {
      setTask(initialTask);
    }
    if (resolvedId && isOpen) {
      setActiveTab('comments');
      setDetailsError(null);
      setCommentText('');
      setShowRevisionInput(false);
      if (!initialTask) setIsLoading(true);
      reloadTaskDetails(resolvedId);
    } else if (!isOpen) {
      setTask(null);
      setDetailsError(null);
      setIsFetchingDetails(false);
      setIsDailyModalOpen(false);
    }
  }, [initialTask, taskId, isOpen, reloadTaskDetails]);

  React.useEffect(() => {
    if (!isOpen) return;
    const resolvedId = taskId || task?.id;
    if (!resolvedId) return;
    const handleSync = () => reloadTaskDetails(resolvedId);
    window.addEventListener('crm-daily-updates-updated', handleSync);
    return () => window.removeEventListener('crm-daily-updates-updated', handleSync);
  }, [isOpen, taskId, task?.id, reloadTaskDetails]);

  const handleStatusChange = async (newStatus: TaskStatus, notes?: string) => {
    if (!task || !canModify) return;
    try {
      setIsUpdatingStatus(true);
      const updated = await updateTaskStatus(task.id, newStatus, notes);
      setTask(updated);
      onTaskUpdated?.(updated);
      setShowRevisionInput(false);
      setRevisionNotes('');
    } catch (e: any) {
      alert(e?.message || 'Failed to update status');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [isReassigning, setIsReassigning] = useState(false);

  const handleDownloadAttachment = async (att: any) => {
    try {
      setDownloadingId(att.id);
      await downloadTaskAttachment(att.id, att.fileName);
    } catch (err: any) {
      alert(err?.message || 'Failed to download attachment');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleReassign = async (emp: any) => {
    if (!task || !canModify || isReassigning) return;
    try {
      let newId: number | null = null;
      if (emp && typeof emp === 'object') {
        if ('id' in emp && emp.id != null) {
          newId = Number(emp.id);
        } else if (emp.target?.value) {
          const v = emp.target.value;
          newId = v && v !== 'ALL' ? Number(v) : null;
        }
      } else if (typeof emp === 'number') {
        newId = emp;
      } else if (typeof emp === 'string' && emp.trim() && emp !== 'ALL') {
        newId = Number(emp);
      }
      if (newId !== null && Number.isNaN(newId)) newId = null;

      // Skip if assignee is identical to current
      if ((newId === null && !task.assigneeId) || (newId !== null && task.assigneeId === newId)) {
        return;
      }

      setIsReassigning(true);
      const updated = await reassignTask(task.id, newId);
      setTask(updated);
      onTaskUpdated?.(updated);
    } catch (e: any) {
      alert(e?.message || 'Failed to reassign task');
    } finally {
      setIsReassigning(false);
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task || isReadOnlyModal || !commentText.trim()) return;

    try {
      setIsPostingComment(true);
      if (syncCommentAsDaily && canModify) {
        const res = await submitDailyTaskUpdate({
          taskId: task.id,
          updateType: 'PROGRESS',
          workSummary: commentText.trim(),
          newStatus: task.status,
          progressPercent: task.todayUpdate?.progressPercent ?? 50,
          hoursSpent: task.todayUpdate?.hoursSpent ?? 0,
          source: 'KANBAN_MODAL',
        });
        setTask(res.task);
        onTaskUpdated?.(res.task);
        setSyncCommentAsDaily(false);
      } else {
        const newComment = await addTaskComment(task.id, commentText.trim());
        const updatedComments = [newComment, ...(task.comments || [])];
        const updated = { ...task, comments: updatedComments };
        setTask(updated);
        onTaskUpdated?.(updated);
      }
      setCommentText('');
    } catch (e: any) {
      alert(e?.message || 'Failed to post comment');
    } finally {
      setIsPostingComment(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!task || isReadOnlyModal || !file) return;

    try {
      setIsUploadingFile(true);
      const newAtt = await uploadTaskAttachment(task.id, file);
      const updatedAtts = [newAtt, ...(task.attachments || [])];
      const updated = { ...task, attachments: updatedAtts };
      setTask(updated);
      onTaskUpdated?.(updated);
    } catch (e: any) {
      alert(e?.message || 'Failed to upload attachment');
    } finally {
      setIsUploadingFile(false);
    }
  };

  const sortedComments = React.useMemo(() => {
    const list = Array.isArray(task?.comments) ? [...task.comments] : [];
    return list.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  }, [task?.comments]);

  const sortedDailyUpdates = React.useMemo(() => {
    const list = Array.isArray(task?.dailyUpdates) ? [...task.dailyUpdates] : [];
    return list.sort((a, b) => {
      const dCmp = String(b.updateDate || '').localeCompare(String(a.updateDate || ''));
      if (dCmp !== 0) return dCmp;
      return new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime();
    });
  }, [task?.dailyUpdates]);

  const sortedHistory = React.useMemo(() => {
    const list = Array.isArray(task?.activityHistory) ? [...task.activityHistory] : [];
    return list.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  }, [task?.activityHistory]);

  const sortedAttachments = React.useMemo(() => {
    const list = Array.isArray(task?.attachments) ? [...task.attachments] : [];
    return list.sort((a, b) => new Date(b.uploadedAt || 0).getTime() - new Date(a.uploadedAt || 0).getTime());
  }, [task?.attachments]);

  if (!isOpen) return null;

  if (!task) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl p-8 flex flex-col items-center gap-3 shadow-xl">
          <div className="w-8 h-8 border-2 border-[#5B4DB7] border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Loading task details...</p>
        </div>
      </div>
    );
  }

  // Render Status Badge
  const getStatusBadge = (s: TaskStatus) => {
    switch (s) {
      case 'BACKLOG':
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700">Backlog</span>;
      case 'TODO':
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900">To Do</span>;
      case 'IN_PROGRESS':
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-900">In Progress</span>;
      case 'INTERNAL_REVIEW':
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900">Internal Review</span>;
      case 'QA_TESTING':
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-900">QA Testing</span>;
      case 'CLIENT_REVIEW':
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-900">Client Review</span>;
      case 'REVISION_REQUIRED':
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900">Revision Required</span>;
      case 'APPROVED':
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-900">Approved</span>;
      case 'DEPLOYMENT':
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-900">Deployment</span>;
      case 'COMPLETED':
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900">Completed</span>;
      default:
        return <span>{s}</span>;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-[#1E293B] w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-6 animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]">
        {/* Top Header */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <span className="px-2.5 py-1 rounded-lg bg-purple-100 dark:bg-purple-900/50 text-[#5B4DB7] dark:text-purple-300 font-mono font-bold text-xs shrink-0">
              {task.taskKey}
            </span>
            <span className="text-xs text-slate-400 shrink-0">|</span>
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate min-w-0">
              {task.projectName || (task.projectId ? `Project #${task.projectId}` : 'General / Intern Work (Standalone)')}
            </span>
            {task.isPostDelivery && (
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                  task.billingType === 'BILLABLE_CR'
                    ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                    : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                }`}
              >
                {task.billingType === 'BILLABLE_CR' ? '⚡ Change Request' : '🐞 Warranty Hotfix'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {canModify ? (
              <button
                type="button"
                onClick={() => setIsDailyModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs transition-colors cursor-pointer"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                <span>{task.todayUpdate ? 'Edit Today’s Update' : 'Log Today’s Update'}</span>
              </button>
            ) : !isReadOnlyModal ? (
              <span
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
                title="Only the assigned user, Super Admin, or System Administrator can edit or move this task"
              >
                <Lock className="w-3 h-3" />
                <span>View Only</span>
              </span>
            ) : null}
            {getStatusBadge(task.status)}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Workflow Transition Action Bar (hidden cleanly in readOnly mode without action buttons) */}
        {!isReadOnlyModal && (
          <div className="px-6 py-2.5 bg-slate-100/70 dark:bg-slate-900/90 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between flex-wrap gap-2 flex-shrink-0">
            {canModify ? (
              <>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Transition Workflow:</span>

                <div className="flex items-center gap-2 flex-wrap">
                  {task.status === 'BACKLOG' && (
                    <button
                      type="button"
                      disabled={isUpdatingStatus}
                      onClick={() => handleStatusChange('TODO')}
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-all shadow-2xs"
                    >
                      Move to To Do →
                    </button>
                  )}

                  {task.status === 'TODO' && (
                    <button
                      type="button"
                      disabled={isUpdatingStatus}
                      onClick={() => handleStatusChange('IN_PROGRESS')}
                      className="px-3 py-1.5 bg-[#5B4DB7] hover:bg-[#4E41A2] text-white rounded-lg text-xs font-bold transition-all shadow-2xs"
                    >
                      Start Progress (Coding) →
                    </button>
                  )}

                  {task.status === 'IN_PROGRESS' && (
                    <button
                      type="button"
                      disabled={isUpdatingStatus}
                      onClick={() => handleStatusChange('INTERNAL_REVIEW')}
                      className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold transition-all shadow-2xs"
                    >
                      Submit for Code Review →
                    </button>
                  )}

                  {task.status === 'INTERNAL_REVIEW' && (
                    <button
                      type="button"
                      disabled={isUpdatingStatus}
                      onClick={() => handleStatusChange('QA_TESTING')}
                      className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition-all shadow-2xs"
                    >
                      Send to QA Testing →
                    </button>
                  )}

                  {(task.status === 'QA_TESTING' || task.status === 'INTERNAL_REVIEW') && (
                    <>
                      <button
                        type="button"
                        disabled={isUpdatingStatus}
                        onClick={() => setShowRevisionInput(!showRevisionInput)}
                        className="px-3 py-1.5 bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 hover:bg-rose-200 rounded-lg text-xs font-bold transition-all border border-rose-300 dark:border-rose-900"
                      >
                        Request Revision (Defect) ↩
                      </button>
                      <button
                        type="button"
                        disabled={isUpdatingStatus}
                        onClick={() => handleStatusChange('CLIENT_REVIEW')}
                        className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg text-xs font-bold transition-all shadow-2xs"
                      >
                        Pass QA → Client Demo
                      </button>
                    </>
                  )}

                  {task.status === 'REVISION_REQUIRED' && (
                    <button
                      type="button"
                      disabled={isUpdatingStatus}
                      onClick={() => handleStatusChange('IN_PROGRESS')}
                      className="px-3 py-1.5 bg-[#5B4DB7] hover:bg-[#4E41A2] text-white rounded-lg text-xs font-bold transition-all shadow-2xs"
                    >
                      Resume Fixing (In Progress) →
                    </button>
                  )}

                  {task.status === 'CLIENT_REVIEW' && (
                    <button
                      type="button"
                      disabled={isUpdatingStatus}
                      onClick={() => handleStatusChange('DEPLOYMENT')}
                      className="px-3 py-1.5 bg-violet-600 hover:bg-violet-700 text-white rounded-lg text-xs font-bold transition-all shadow-2xs"
                    >
                      Client Approved → Ready for Deploy
                    </button>
                  )}

                  {task.status === 'DEPLOYMENT' && (
                    <button
                      type="button"
                      disabled={isUpdatingStatus}
                      onClick={() => handleStatusChange('COMPLETED')}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-all shadow-2xs"
                    >
                      Mark Released & Completed ✓
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>
                  View Only — Only <strong className="text-slate-700 dark:text-slate-200">{task.assigneeName || 'the assigned user'}</strong>, Super Admin, or System Administrator can move stages or edit this task.
                </span>
              </div>
            )}
          </div>
        )}

        {/* Revision Input Box (When bouncing backward) */}
        {showRevisionInput && canModify && (
          <div className="p-4 bg-rose-50 dark:bg-rose-950/40 border-b border-rose-200 dark:border-rose-900/60 space-y-2 flex-shrink-0 animate-in fade-in duration-150">
            <label className="block text-xs font-bold text-rose-900 dark:text-rose-200">
              Defect Details & Revision Instructions for Intern/Developer:
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Explain what failed in QA testing or what the client requested..."
                value={revisionNotes}
                onChange={(e) => setRevisionNotes(e.target.value)}
                className="flex-1 px-3 py-1.5 bg-white dark:bg-slate-800 border border-rose-300 dark:border-rose-800 rounded-lg text-xs text-slate-900 dark:text-white"
              />
              <button
                type="button"
                disabled={isUpdatingStatus || !revisionNotes.trim()}
                onClick={() => handleStatusChange('REVISION_REQUIRED', revisionNotes.trim())}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold transition-colors disabled:opacity-50"
              >
                Send Revision
              </button>
            </div>
          </div>
        )}

        {/* Main Content Area (Two Columns) */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column (2 Cols) - Title, Description, Tabs */}
          <div className="lg:col-span-2 space-y-6 min-w-0">
            {detailsError && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span className="break-words">{detailsError}</span>
                </div>
              </div>
            )}
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white leading-snug break-words">
                {task.title}
              </h2>
            </div>

            {/* Description */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Description & Acceptance Criteria:</span>
              <div className="p-4 bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap break-words">
                {task.description || 'No description provided.'}
              </div>
            </div>

            {/* Defect Notes if present */}
            {task.defectNotes && (
              <div className="p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-xl space-y-1">
                <div className="flex items-center gap-2 text-rose-800 dark:text-rose-300 font-bold text-xs">
                  <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                  <span>Defect / QA Revision Notes:</span>
                </div>
                <p className="text-xs text-rose-900 dark:text-rose-200 leading-relaxed whitespace-pre-wrap break-words">
                  {task.defectNotes}
                </p>
              </div>
            )}

            {/* Today's Daily Work Update Card */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-gradient-to-br from-slate-50 to-purple-50/30 dark:from-slate-900/70 dark:to-purple-950/20 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4 text-[#5B4DB7] dark:text-purple-300" />
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    {isReadOnlyModal ? "Today's Daily Work Update" : "Today's Daily Work Update (Synced with My Work)"}
                  </span>
                </div>
                {canModify && (
                  <button
                    type="button"
                    onClick={() => setIsDailyModalOpen(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#5B4DB7] dark:text-purple-300 hover:border-[#5B4DB7] transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>{task.todayUpdate ? 'Edit Today’s Log' : 'Add Today’s Update'}</span>
                  </button>
                )}
              </div>
              {task.todayUpdate ? (() => {
                const u = task.todayUpdate;
                const meta = getUpdateTypeMeta(u.updateType);
                return (
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${meta.badgeClass}`}>
                        {meta.label}
                      </span>
                      <span className="text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300">
                        Progress: {u.progressPercent ?? 0}%
                      </span>
                      {(u.hoursSpent ?? 0) > 0 && (
                        <span className="text-[11px] font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                          • {u.hoursSpent}h today
                        </span>
                      )}
                      {u.isHalfDay && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300">
                          Half Day
                        </span>
                      )}
                      {u.isOnLeave && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300">
                          On Leave
                        </span>
                      )}
                      <span className="text-[10px] text-slate-400 ml-auto">
                        By {u.employeeName}
                      </span>
                    </div>
                    {u.workSummary && (
                      <p className="text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                        {u.workSummary}
                      </p>
                    )}
                    {u.reason && u.reason !== u.workSummary && (
                      <p className="text-amber-800 dark:text-amber-300 bg-amber-50/70 dark:bg-amber-950/30 px-2.5 py-1.5 rounded-lg border border-amber-200/70 dark:border-amber-900/50">
                        <strong>Reason:</strong> {u.reason}
                      </p>
                    )}
                    {u.blockers && (
                      <p className="text-[11px] text-rose-700 dark:text-rose-300">
                        <strong>Blocker:</strong> {u.blockers}
                      </p>
                    )}
                    {u.nextPlan && (
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">
                        <strong>Next Step:</strong> {u.nextPlan}
                      </p>
                    )}
                  </div>
                );
              })() : (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                  {isReadOnlyModal
                    ? 'No daily work update logged yet for today.'
                    : 'No daily work update logged yet for today. Updates submitted from My Work, Pre-Logout Gate, or here appear automatically across Kanban and SuperAdmin reports.'}
                </p>
              )}
            </div>

            {/* Tabs for Comments, Daily Updates, History, Attachments */}
            <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-4">
              <div className="flex items-center gap-4 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setActiveTab('comments')}
                  className={`flex items-center gap-1.5 text-xs font-bold pb-1 cursor-pointer transition-colors shrink-0 ${
                    activeTab === 'comments'
                      ? 'text-[#5B4DB7] border-b-2 border-[#5B4DB7]'
                      : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Comments ({sortedComments.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('dailyUpdates')}
                  className={`flex items-center gap-1.5 text-xs font-bold pb-1 cursor-pointer transition-colors shrink-0 ${
                    activeTab === 'dailyUpdates'
                      ? 'text-[#5B4DB7] border-b-2 border-[#5B4DB7]'
                      : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                  }`}
                >
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  <span>Daily Updates ({sortedDailyUpdates.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('history')}
                  className={`flex items-center gap-1.5 text-xs font-bold pb-1 cursor-pointer transition-colors shrink-0 ${
                    activeTab === 'history'
                      ? 'text-[#5B4DB7] border-b-2 border-[#5B4DB7]'
                      : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                  }`}
                >
                  <History className="w-3.5 h-3.5" />
                  <span>Activity History ({sortedHistory.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('files')}
                  className={`flex items-center gap-1.5 text-xs font-bold pb-1 cursor-pointer transition-colors shrink-0 ${
                    activeTab === 'files'
                      ? 'text-[#5B4DB7] border-b-2 border-[#5B4DB7]'
                      : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                  }`}
                >
                  <Paperclip className="w-3.5 h-3.5" />
                  <span>Attachments ({sortedAttachments.length})</span>
                </button>

                {isFetchingDetails && (
                  <span className="ml-auto inline-flex items-center gap-1 text-[11px] text-[#5B4DB7] dark:text-purple-300 shrink-0">
                    <Loader2 className="w-3 h-3 animate-spin" />
                  </span>
                )}
              </div>

              {/* Comments Tab */}
              {activeTab === 'comments' && (
                <div className="space-y-4">
                  {!isReadOnlyModal && (
                    <form onSubmit={handlePostComment} className="space-y-2">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Add an internal note or work update for this task..."
                          value={commentText}
                          onChange={(e) => setCommentText(e.target.value)}
                          className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#5B4DB7]"
                        />
                        <button
                          type="submit"
                          disabled={isPostingComment || !commentText.trim()}
                          className="px-4 py-2 bg-[#5B4DB7] hover:bg-[#4E41A2] text-white rounded-xl text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer flex items-center gap-1"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Post</span>
                        </button>
                      </div>
                      {canModify && (
                        <label className="inline-flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-400 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={syncCommentAsDaily}
                            onChange={(e) => setSyncCommentAsDaily(e.target.checked)}
                            className="rounded border-slate-300 text-[#5B4DB7] focus:ring-[#5B4DB7]"
                          />
                          <span>Also record this note as Today&apos;s Daily Task Update (syncs with My Work &amp; Logout check)</span>
                        </label>
                      )}
                    </form>
                  )}

                  <div className="space-y-3">
                    {sortedComments.length > 0 ? (
                      sortedComments.map((c) => (
                        <div
                          key={c.id}
                          className="p-3 bg-slate-50/70 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800 rounded-xl text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                            <span className="font-bold text-slate-900 dark:text-white truncate">
                              {c.employeeName} {c.employeeRole ? `(${c.employeeRole})` : ''}
                            </span>
                            <span className="shrink-0">{new Date(c.createdAt).toLocaleString()}</span>
                          </div>
                          <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words">{c.commentText}</p>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-slate-400 italic">No comments yet.</p>
                    )}
                  </div>
                </div>
              )}

              {/* Daily Updates Tab */}
              {activeTab === 'dailyUpdates' && (
                <div className="space-y-3">
                  {sortedDailyUpdates.length > 0 ? (
                    sortedDailyUpdates.map((u) => {
                      const meta = getUpdateTypeMeta(u.updateType);
                      return (
                        <div
                          key={u.id}
                          className="p-3.5 bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800 rounded-xl text-xs space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono font-bold text-[#5B4DB7] dark:text-purple-300">
                                {u.updateDate}
                              </span>
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${meta.badgeClass}`}>
                                {meta.shortLabel}
                              </span>
                              <span className="text-[11px] font-mono text-slate-600 dark:text-slate-300">
                                {u.progressPercent ?? 0}% • {u.hoursSpent ?? 0}h
                              </span>
                              {u.attendanceStatus && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                  Attendance: {u.attendanceStatus}
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] font-semibold text-slate-500">
                              {u.employeeName} {u.source ? `• ${u.source.replace('_', ' ')}` : ''}
                            </span>
                          </div>
                          {u.workSummary && (
                            <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                              {u.workSummary}
                            </p>
                          )}
                          {u.reason && u.reason !== u.workSummary && (
                            <p className="text-amber-800 dark:text-amber-300 text-[11px]">
                              <strong>Reason:</strong> {u.reason}
                            </p>
                          )}
                          {u.blockers && (
                            <p className="text-rose-700 dark:text-rose-300 text-[11px]">
                              <strong>Blocker:</strong> {u.blockers}
                            </p>
                          )}
                          {u.nextPlan && (
                            <p className="text-slate-600 dark:text-slate-400 text-[11px]">
                              <strong>Next Step:</strong> {u.nextPlan}
                            </p>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-xs text-slate-400 italic">No daily task updates recorded for this task yet.</p>
                  )}
                </div>
              )}

              {/* History Tab */}
              {activeTab === 'history' && (
                <div className="space-y-2.5">
                  {sortedHistory.length > 0 ? (
                    sortedHistory.map((h) => (
                      <div
                        key={h.id}
                        className="flex items-start gap-3 p-2.5 bg-slate-50/50 dark:bg-slate-900/40 border border-slate-200/60 dark:border-slate-800 rounded-xl text-xs"
                      >
                        <div className="w-7 h-7 rounded-lg bg-purple-50 dark:bg-purple-950/60 text-[#5B4DB7] dark:text-purple-300 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <History className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                            <span className="font-bold text-slate-900 dark:text-white truncate">{h.employeeName}</span>
                            <span className="shrink-0">{new Date(h.createdAt).toLocaleString()}</span>
                          </div>
                          <p className="text-slate-600 dark:text-slate-300 mt-0.5 break-words">
                            {h.notes || `${h.activityType}: ${h.fromValue || ''} → ${h.toValue || ''}`}
                          </p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-400 italic">No activity recorded yet.</p>
                  )}
                </div>
              )}

              {/* Files Tab */}
              {activeTab === 'files' && (
                <div className="space-y-3">
                  {!isReadOnlyModal && (
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-500">Upload deliverables, designs, or APKs:</span>
                      <label className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold cursor-pointer transition-colors">
                        <Paperclip className="w-3.5 h-3.5" />
                        <span>{isUploadingFile ? 'Uploading...' : 'Attach File'}</span>
                        <input type="file" onChange={handleFileUpload} className="hidden" disabled={isUploadingFile} />
                      </label>
                    </div>
                  )}

                  <div className="space-y-2">
                    {sortedAttachments.length > 0 ? (
                      sortedAttachments.map((att) => (
                        <div
                          key={att.id}
                          className="flex items-center justify-between p-2.5 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl text-xs"
                        >
                          <div className="flex items-center gap-2 truncate">
                            <Paperclip className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                            <span className="font-medium text-slate-900 dark:text-white truncate">{att.fileName}</span>
                            {att.fileSize && <span className="text-[11px] text-slate-400">({att.fileSize})</span>}
                          </div>
                          {!isReadOnlyModal && (
                            <button
                              type="button"
                              onClick={() => handleDownloadAttachment(att)}
                              disabled={downloadingId === att.id}
                              className="p-1 text-slate-500 hover:text-[#5B4DB7] transition-colors cursor-pointer disabled:opacity-50"
                              title="Download file"
                            >
                              {downloadingId === att.id ? (
                                <Loader2 className="w-4 h-4 animate-spin text-[#5B4DB7]" />
                              ) : (
                                <Download className="w-4 h-4" />
                              )}
                            </button>
                          )}
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-slate-400 italic">No attachments uploaded.</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Column (1 Col) - Metadata & Assignee */}
          <div className="space-y-5 bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 text-xs">
            {/* Assignee Card */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700 dark:text-slate-300">Assignee:</span>
                {isReassigning && (
                  <span className="text-[10px] text-[#5B4DB7] flex items-center gap-1 font-medium animate-pulse">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Updating...
                  </span>
                )}
              </div>
              {canModify ? (
                <EmployeeSelect
                  value={task.assigneeId ? String(task.assigneeId) : ''}
                  valueField="id"
                  placeholder="Assign to intern/developer..."
                  allowEmpty={true}
                  disabled={isReassigning}
                  onSelectEmployee={handleReassign}
                  onChange={() => {}}
                />
              ) : (
                <div
                  className="flex items-center justify-between gap-2 px-3 py-2 bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl"
                  title={
                    isReadOnlyModal
                      ? undefined
                      : 'Only the assigned user, Super Admin, or System Administrator can reassign this task'
                  }
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <EmployeeAvatar
                      name={task.assigneeName || 'Unassigned'}
                      avatar={task.assigneeAvatar}
                      size="xs"
                      className="shrink-0"
                    />
                    <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {task.assigneeName || 'Unassigned'}
                    </span>
                  </div>
                  {!isReadOnlyModal && <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                </div>
              )}
            </div>

            {/* Project Link */}
            <div className="space-y-1 pt-2 border-t border-slate-200 dark:border-slate-800">
              <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-[#5B4DB7]" />
                Project:
              </span>
              <p className="font-semibold text-slate-900 dark:text-white">
                {task.projectId ? (
                  <>
                    {task.projectName || `Project #${task.projectId}`}
                    {task.projectCode && (
                      <span className="ml-1.5 text-[10px] font-mono font-bold text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/60 px-1 py-0.5 rounded border border-purple-200 dark:border-purple-900">
                        {task.projectCode}
                      </span>
                    )}
                  </>
                ) : (
                  <span className="text-purple-700 dark:text-purple-300 font-medium italic">
                    None (General / Internal Task)
                  </span>
                )}
              </p>
            </div>

            {/* Post Delivery / Maintenance Information */}
            {task.isPostDelivery && (
              <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  Post-Delivery Support:
                </span>
                <div className="flex flex-col gap-1">
                  <span
                    className={`inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded border w-fit ${
                      task.billingType === 'BILLABLE_CR'
                        ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                        : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                    }`}
                  >
                    {task.billingType === 'BILLABLE_CR'
                      ? '⚡ Billable Change Request (CR)'
                      : '🐞 Warranty Hotfix (Included SLA)'}
                  </span>
                  {canSeeBudget && task.billingType === 'BILLABLE_CR' && (task.crBudget ?? 0) > 0 && (
                    <span className="text-[11px] font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      Approved CR Budget: ₹{(task.crBudget || 0).toLocaleString('en-IN')}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Linked Lead / Deal */}
            {task.leadName && (
              <div className="space-y-1 pt-2 border-t border-slate-200 dark:border-slate-800">
                <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  Linked CRM Lead:
                </span>
                <p className="font-semibold text-slate-900 dark:text-white">
                  {task.leadName}
                  {task.leadCode && (
                    <span className="ml-1.5 text-[10px] font-mono font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-1 py-0.5 rounded border border-blue-200 dark:border-blue-900">
                      {task.leadCode}
                    </span>
                  )}
                </p>
              </div>
            )}

            {/* Reporter Card */}
            <div className="space-y-1">
              <span className="font-bold text-slate-700 dark:text-slate-300">Reporter:</span>
              <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200 font-medium">
                <User className="w-4 h-4 text-slate-400" />
                <span>{task.reporterName || 'System'}</span>
              </div>
            </div>

            {/* Type & Priority */}
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div>
                <span className="text-slate-500 text-[11px]">Type:</span>
                <p className="font-bold text-slate-900 dark:text-white">{task.taskType}</p>
              </div>
              <div>
                <span className="text-slate-500 text-[11px]">Priority:</span>
                <p className="font-bold text-slate-900 dark:text-white">{task.priority}</p>
              </div>
            </div>

            {/* Hours & Due Date */}
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div>
                <span className="text-slate-500 text-[11px]">Estimate / Logged:</span>
                <p className="font-bold text-slate-900 dark:text-white">
                  {task.estimatedHours || 0}h est • <span className="text-[#5B4DB7] dark:text-purple-300">{task.loggedHours || 0}h logged</span>
                </p>
              </div>
              <div>
                <span className="text-slate-500 text-[11px]">Due Date:</span>
                <p className={`font-bold ${task.isOverdue ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>
                  {task.dueDate || 'No deadline'}
                </p>
              </div>
            </div>

            {/* Labels */}
            {task.labels && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                <span className="text-slate-500 text-[11px]">Labels:</span>
                <div className="flex flex-wrap gap-1 mt-1">
                  {task.labels.split(',').map((lbl, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 text-[10px] font-semibold"
                    >
                      {lbl.trim()}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Synced Daily Task Update Modal */}
      {canModify && (
        <DailyTaskUpdateModal
          isOpen={isDailyModalOpen}
          onClose={() => setIsDailyModalOpen(false)}
          task={task}
          source="KANBAN_MODAL"
          onSaved={(res) => {
            setTask(res.task);
            onTaskUpdated?.(res.task);
          }}
        />
      )}
    </div>
  );
};
