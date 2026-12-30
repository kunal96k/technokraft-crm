import React, { useState, useEffect, useMemo } from 'react';
import { PageHeader } from '../../components/layout/PageHeader';
import {
  CheckSquare,
  Clock,
  AlertTriangle,
  CheckCircle2,
  PlayCircle,
  FolderKanban,
  Kanban,
  Search,
  Filter,
  Plus,
  ArrowRight,
  Flame,
  Bug,
  Sparkles,
  Loader2,
  RefreshCw,
  Send,
  Check,
  Briefcase,
  ClipboardCheck,
  CalendarDays,
  History,
  Edit3,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  ProjectTaskRecord,
  MyWorkSummaryRecord,
  TaskStatus,
  DailyTaskUpdateRecord,
  LogoutTaskCheckResponse,
} from '../../types/projects';
import { fetchMyWorkSummary, fetchMyTasks, updateTaskStatus } from '../../services/taskService';
import {
  checkLogoutTaskEligibility,
  fetchMyDailyUpdates,
  getUpdateTypeMeta,
} from '../../services/dailyTaskUpdateService';
import { TaskDetailsModal } from '../../components/projects/TaskDetailsModal';
import { DailyTaskUpdateModal } from '../../components/projects/DailyTaskUpdateModal';
import { PendingDailyUpdatesModal } from '../../components/projects/PendingDailyUpdatesModal';
import { isSuperAdminOrSystemAdmin, canModifyTask } from '../../utils/securityUtils';

export const MyWorkPage: React.FC = () => {
  const { user } = useAuth();
  const isAdminExempt = isSuperAdminOrSystemAdmin(user);
  const userName = user?.name || 'Team Member';
  const userRole = user?.role || user?.accessRole || 'Developer / Intern';
  const employeeId = user?.id ? Number(user.id) : undefined;

  const [summary, setSummary] = useState<MyWorkSummaryRecord | null>(null);
  const [tasks, setTasks] = useState<ProjectTaskRecord[]>([]);
  const [dailyHistory, setDailyHistory] = useState<DailyTaskUpdateRecord[]>([]);
  const [todayCheck, setTodayCheck] = useState<LogoutTaskCheckResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'ALL' | 'IN_PROGRESS' | 'TODO' | 'REVIEW' | 'COMPLETED' | 'DAILY_LOGS'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [dailyUpdateTask, setDailyUpdateTask] = useState<ProjectTaskRecord | null>(null);
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);

  const loadMyWork = async () => {
    try {
      setLoading(true);
      setError(null);
      const [sumData, tasksData, logsData, checkData] = await Promise.all([
        fetchMyWorkSummary(employeeId).catch(() => null),
        fetchMyTasks(employeeId),
        fetchMyDailyUpdates({ employeeId }).catch(() => []),
        checkLogoutTaskEligibility().catch(() => null),
      ]);
      setSummary(sumData);
      setTasks(tasksData);
      setDailyHistory(logsData);
      setTodayCheck(checkData);
    } catch (err: any) {
      console.error('Failed to load my work:', err);
      setError(err.message || 'Failed to load assigned tasks');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMyWork();
  }, [employeeId]);

  useEffect(() => {
    const handleSync = () => {
      loadMyWork();
    };
    window.addEventListener('crm-tasks-updated', handleSync);
    window.addEventListener('crm-daily-updates-updated', handleSync);
    return () => {
      window.removeEventListener('crm-tasks-updated', handleSync);
      window.removeEventListener('crm-daily-updates-updated', handleSync);
    };
  }, [employeeId]);

  // Handle 1-click status transitions
  const handleQuickTransition = async (
    e: React.MouseEvent,
    taskId: number,
    nextStatus: TaskStatus
  ) => {
    e.stopPropagation();
    const targetTask = tasks.find((t) => t.id === taskId);
    if (!targetTask || !canModifyTask(user, targetTask)) {
      setError('Only the assigned user, Super Admin, or System Administrator can modify or move this task.');
      return;
    }
    try {
      // Optimistic update
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t))
      );
      await updateTaskStatus(taskId, nextStatus);
      // Refresh summary
      fetchMyWorkSummary(employeeId).then((res) => setSummary(res)).catch(() => {});
    } catch (err: any) {
      console.error('Failed to change status:', err);
      setError(err?.message || 'Failed to change task status');
      loadMyWork(); // rollback
    }
  };

  // Filter tasks based on activeTab and searchQuery
  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      // Tab filter
      if (activeTab === 'IN_PROGRESS' && t.status !== 'IN_PROGRESS') return false;
      if (activeTab === 'TODO' && t.status !== 'TODO' && t.status !== 'BACKLOG') return false;
      if (
        activeTab === 'REVIEW' &&
        t.status !== 'INTERNAL_REVIEW' &&
        t.status !== 'QA_TESTING' &&
        t.status !== 'CLIENT_REVIEW'
      )
        return false;
      if (activeTab === 'COMPLETED' && t.status !== 'COMPLETED') return false;

      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchKey = t.taskKey?.toLowerCase().includes(q);
        const matchTitle = t.title?.toLowerCase().includes(q);
        const matchProject = t.projectName?.toLowerCase().includes(q);
        const matchToday = t.todayUpdate?.workSummary?.toLowerCase().includes(q) || t.todayUpdate?.reason?.toLowerCase().includes(q);
        if (!matchKey && !matchTitle && !matchProject && !matchToday) return false;
      }
      return true;
    });
  }, [tasks, activeTab, searchQuery]);

  const filteredDailyHistory = useMemo(() => {
    if (!searchQuery.trim()) return dailyHistory;
    const q = searchQuery.toLowerCase();
    return dailyHistory.filter(
      (d) =>
        d.taskKey?.toLowerCase().includes(q) ||
        d.taskTitle?.toLowerCase().includes(q) ||
        d.projectName?.toLowerCase().includes(q) ||
        d.workSummary?.toLowerCase().includes(q) ||
        d.reason?.toLowerCase().includes(q)
    );
  }, [dailyHistory, searchQuery]);

  // Counts for tabs
  const counts = useMemo(() => {
    const total = tasks.length;
    const inProgress = tasks.filter((t) => t.status === 'IN_PROGRESS').length;
    const todo = tasks.filter((t) => t.status === 'TODO' || t.status === 'BACKLOG').length;
    const review = tasks.filter(
      (t) =>
        t.status === 'INTERNAL_REVIEW' ||
        t.status === 'QA_TESTING' ||
        t.status === 'CLIENT_REVIEW'
    ).length;
    const completed = tasks.filter((t) => t.status === 'COMPLETED').length;
    const overdue =
      typeof summary?.overdueCount === 'number'
        ? summary.overdueCount
        : Array.isArray(summary?.overdueTasks)
        ? summary.overdueTasks.length
        : tasks.filter(
            (t) =>
              Boolean(t.isOverdue) ||
              (Boolean(t.dueDate) && new Date(t.dueDate!) < new Date() && t.status !== 'COMPLETED')
          ).length;
    return { total, inProgress, todo, review, completed, overdue };
  }, [tasks, summary]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Work"
        description={`Personal task queue and sprint deliverables for ${userName} (${userRole}).`}
        actions={
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={loadMyWork}
              className="p-2 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl hover:bg-slate-50 transition-colors shadow-2xs"
              title="Refresh my tasks"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-2xs"
            >
              <FolderKanban className="w-3.5 h-3.5 text-[#5B4DB7]" />
              <span>All Projects</span>
            </Link>
            <Link
              to="/projects/board"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-2xs"
            >
              <Kanban className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Kanban Board</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                if (todayCheck) {
                  setIsBatchModalOpen(true);
                } else {
                  checkLogoutTaskEligibility()
                    .then((res) => {
                      setTodayCheck(res);
                      setIsBatchModalOpen(true);
                    })
                    .catch(() => {});
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#5B4DB7] hover:bg-[#4E41A2] rounded-xl transition-all shadow-xs cursor-pointer"
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>Update Today&apos;s Tasks</span>
            </button>
          </div>
        }
      />

      {/* Today's Daily Task Compliance Banner (hidden for Super Admin & System Administrator when idle) */}
      {!isAdminExempt && (() => {
        const activeList = tasks.filter((t) => t.status !== 'COMPLETED');
        const updatedActiveCount = activeList.filter((t) => Boolean(t.todayUpdate)).length;
        const pendingCount = activeList.length - updatedActiveCount;
        const allCleared = activeList.length === 0 || pendingCount === 0;
        return (
          <div
            className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
              allCleared
                ? 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-900/60'
                : 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/60'
            }`}
          >
            <div className="flex items-start sm:items-center gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                  allCleared
                    ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                    : 'bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                }`}
              >
                {allCleared ? <CheckCircle2 className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    {activeList.length === 0
                      ? 'No pending assigned tasks today'
                      : allCleared
                      ? `All ${activeList.length} assigned task(s) updated today!`
                      : `${pendingCount} of ${activeList.length} assigned task(s) need today's update before logout`}
                  </h3>
                  {todayCheck?.attendanceStatus && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
                      Attendance: {todayCheck.attendanceStatus}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                  Daily updates auto-sync with Kanban Board cards, task comments, and SuperAdmin tracking reports. You can also mention No Work Today, Half Day, or Leave reasons.
                </p>
              </div>
            </div>
            {(activeList.length > 0 || dailyHistory.length > 0) && (
              <button
                type="button"
                onClick={() => setIsBatchModalOpen(true)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer transition-colors shadow-2xs ${
                  allCleared
                    ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 hover:bg-emerald-50'
                    : 'bg-amber-600 hover:bg-amber-700 text-white'
                }`}
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{allCleared ? 'Review / Edit Today’s Updates' : `Update Pending Tasks (${pendingCount})`}</span>
              </button>
            )}
          </div>
        );
      })()}

      {/* Focus Status Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => setActiveTab('ALL')}
          className={`bg-white dark:bg-slate-900 border p-4 rounded-2xl shadow-2xs cursor-pointer transition-all ${
            activeTab === 'ALL'
              ? 'border-[#5B4DB7] ring-2 ring-[#5B4DB7]/20'
              : 'border-slate-200/80 dark:border-slate-800 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Assigned to Me
            </span>
            <div className="w-8 h-8 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-[#5B4DB7] dark:text-purple-300 flex items-center justify-center">
              <CheckSquare className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {counts.total}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">Total active work items</p>
        </div>

        <div
          onClick={() => setActiveTab('IN_PROGRESS')}
          className={`bg-white dark:bg-slate-900 border p-4 rounded-2xl shadow-2xs cursor-pointer transition-all ${
            activeTab === 'IN_PROGRESS'
              ? 'border-blue-500 ring-2 ring-blue-500/20'
              : 'border-slate-200/80 dark:border-slate-800 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              In Progress
            </span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 flex items-center justify-center">
              <PlayCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {counts.inProgress}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">Currently executing</p>
        </div>

        <div
          onClick={() => setActiveTab('REVIEW')}
          className={`bg-white dark:bg-slate-900 border p-4 rounded-2xl shadow-2xs cursor-pointer transition-all ${
            activeTab === 'REVIEW'
              ? 'border-amber-500 ring-2 ring-amber-500/20'
              : 'border-slate-200/80 dark:border-slate-800 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Waiting Review / QA
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-300 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {counts.review}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">Under peer or QA validation</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 rounded-2xl shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Due Soon / Overdue
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 flex items-center justify-center">
              <Flame className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {counts.overdue}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">Requires prompt attention</p>
        </div>
      </div>

      {/* Tabs and Search Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3 rounded-2xl shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-1 overflow-x-auto w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setActiveTab('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'ALL'
                ? 'bg-[#5B4DB7] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            All Tasks ({counts.total})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('IN_PROGRESS')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'IN_PROGRESS'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            In Progress ({counts.inProgress})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('TODO')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'TODO'
                ? 'bg-slate-800 text-white dark:bg-slate-700 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            To Do ({counts.todo})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('REVIEW')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'REVIEW'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            In Review ({counts.review})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('COMPLETED')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 ${
              activeTab === 'COMPLETED'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Completed ({counts.completed})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('DAILY_LOGS')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 ${
              activeTab === 'DAILY_LOGS'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Daily Logs ({dailyHistory.length})</span>
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search my tasks..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#5B4DB7]"
          />
        </div>
      </div>

      {/* Task List / Workspace */}
      {loading ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-16 flex flex-col items-center justify-center space-y-3 shadow-2xs">
          <Loader2 className="w-8 h-8 text-[#5B4DB7] animate-spin" />
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
            Loading assigned sprint tasks...
          </p>
        </div>
      ) : activeTab === 'DAILY_LOGS' ? (
        filteredDailyHistory.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-12 text-center shadow-2xs space-y-2">
            <CalendarDays className="w-8 h-8 text-slate-400 mx-auto" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">No daily task logs recorded yet</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Submit today&apos;s update on any assigned task to see your full work history here and on Kanban.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredDailyHistory.map((logItem) => {
              const meta = getUpdateTypeMeta(logItem.updateType);
              return (
                <div
                  key={logItem.id}
                  onClick={() => setSelectedTaskId(logItem.taskId)}
                  className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-2xs hover:shadow-md hover:border-[#5B4DB7]/40 transition-all cursor-pointer space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-[11px] font-bold text-[#5B4DB7] dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 px-2 py-0.5 rounded border border-purple-200 dark:border-purple-900">
                        {logItem.updateDate}
                      </span>
                      <span className="font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                        {logItem.taskKey}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${meta.badgeClass}`}>
                        {meta.label}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        {logItem.progressPercent ?? 0}% • {logItem.hoursSpent ?? 0}h
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {logItem.projectName || 'General / Intern Task'}
                    </span>
                  </div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">{logItem.taskTitle}</h4>
                  {logItem.workSummary && (
                    <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{logItem.workSummary}</p>
                  )}
                  {logItem.reason && logItem.reason !== logItem.workSummary && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-300">
                      <strong>Reason:</strong> {logItem.reason}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : filteredTasks.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-12 text-center shadow-2xs">
          <div className="max-w-md mx-auto space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-300 flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              No tasks in this view
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Great job! You have no pending sprint tasks under this filter.
            </p>
            <div className="pt-2">
              <Link
                to="/projects/board"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#5B4DB7] bg-purple-50 dark:bg-purple-950/60 rounded-xl hover:bg-purple-100"
              >
                <span>Browse Team Kanban</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTasks.map((task) => (
            <div
              key={task.id}
              onClick={() => setSelectedTaskId(task.id)}
              className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-2xs hover:shadow-md transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 group hover:border-[#5B4DB7]/40"
            >
              <div className="space-y-1.5 max-w-xl">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-[11px] font-bold text-[#5B4DB7] dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 px-2 py-0.5 rounded border border-purple-200 dark:border-purple-900">
                    {task.taskKey}
                  </span>

                  {task.projectName ? (
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                      <Briefcase className="w-3 h-3 text-slate-400" />
                      <span>{task.projectName}</span>
                    </span>
                  ) : (
                    <span className="text-[11px] font-semibold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 px-2 py-0.5 rounded border border-purple-200 dark:border-purple-800 flex items-center gap-1">
                      <span>Internal Assignment</span>
                    </span>
                  )}

                  {task.isPostDelivery && (
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded flex items-center gap-1 border ${
                        task.billingType === 'BILLABLE_CR'
                          ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                          : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                      }`}
                    >
                      {task.billingType === 'BILLABLE_CR' ? '⚡ CR' : '🐞 Hotfix'}
                    </span>
                  )}

                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                      task.priority === 'CRITICAL'
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                        : task.priority === 'HIGH'
                        ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {task.priority}
                  </span>

                  <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {task.status.replace('_', ' ')}
                  </span>
                </div>

                <h4 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#5B4DB7] transition-colors">
                  {task.title}
                </h4>

                {task.description && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                    {task.description}
                  </p>
                )}

                {/* Today's Synced Update Strip */}
                {task.todayUpdate ? (() => {
                  const meta = getUpdateTypeMeta(task.todayUpdate.updateType);
                  return (
                    <div className="mt-1.5 flex items-center gap-2 flex-wrap bg-slate-50 dark:bg-slate-800/70 px-2.5 py-1.5 rounded-xl border border-slate-200/80 dark:border-slate-700">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded border shrink-0 ${meta.badgeClass}`}>
                        ✓ Today: {meta.shortLabel} ({task.todayUpdate.progressPercent ?? 0}%{(task.todayUpdate.hoursSpent ?? 0) > 0 ? ` • ${task.todayUpdate.hoursSpent}h` : ''})
                      </span>
                      <span className="text-[11px] text-slate-700 dark:text-slate-300 line-clamp-1">
                        {task.todayUpdate.workSummary || task.todayUpdate.reason}
                      </span>
                    </div>
                  );
                })() : task.status !== 'COMPLETED' && !isAdminExempt ? (
                  <div className="mt-1 flex items-center gap-1.5">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                      Pending Today&apos;s Update (Required before logout)
                    </span>
                  </div>
                ) : null}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 flex-wrap sm:self-center">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setDailyUpdateTask(task);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl transition-colors cursor-pointer border ${
                    task.todayUpdate
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100'
                      : 'bg-purple-50 dark:bg-purple-950/50 text-[#5B4DB7] dark:text-purple-300 border-purple-200 dark:border-purple-800 hover:bg-purple-100'
                  }`}
                >
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  <span>{task.todayUpdate ? 'Edit Today’s Log' : 'Update Today'}</span>
                </button>
                {/* 1-Click Action Button depending on current status */}
                {(task.status === 'TODO' || task.status === 'BACKLOG') && (
                  <button
                    type="button"
                    onClick={(e) => handleQuickTransition(e, task.id, 'IN_PROGRESS')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors shadow-xs cursor-pointer"
                  >
                    <PlayCircle className="w-3.5 h-3.5" />
                    <span>Start Task</span>
                  </button>
                )}

                {task.status === 'IN_PROGRESS' && (
                  <button
                    type="button"
                    onClick={(e) => handleQuickTransition(e, task.id, 'INTERNAL_REVIEW')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors shadow-xs cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Submit for Review</span>
                  </button>
                )}

                {task.status === 'INTERNAL_REVIEW' && (
                  <button
                    type="button"
                    onClick={(e) => handleQuickTransition(e, task.id, 'QA_TESTING')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-xl transition-colors shadow-xs cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Pass to QA</span>
                  </button>
                )}

                {task.status === 'QA_TESTING' && (
                  <button
                    type="button"
                    onClick={(e) => handleQuickTransition(e, task.id, 'CLIENT_REVIEW')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-purple-600 hover:bg-purple-700 rounded-xl transition-colors shadow-xs cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Pass to Client Demo</span>
                  </button>
                )}

                {task.status === 'CLIENT_REVIEW' && (
                  <button
                    type="button"
                    onClick={(e) => handleQuickTransition(e, task.id, 'COMPLETED')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors shadow-xs cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                    <span>Mark Complete</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setSelectedTaskId(task.id)}
                  className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                >
                  View Details
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TASK DETAILS MODAL */}
      {selectedTaskId && (
        <TaskDetailsModal
          isOpen={!!selectedTaskId}
          taskId={selectedTaskId}
          onClose={() => setSelectedTaskId(null)}
          onTaskUpdated={() => {
            loadMyWork();
          }}
        />
      )}

      {/* SINGLE TASK DAILY UPDATE MODAL */}
      <DailyTaskUpdateModal
        isOpen={!!dailyUpdateTask}
        onClose={() => setDailyUpdateTask(null)}
        task={dailyUpdateTask}
        source="MY_WORK"
        attendanceStatus={todayCheck?.attendanceStatus}
        onSaved={() => {
          loadMyWork();
        }}
      />

      {/* BATCH UPDATE TODAY'S TASKS MODAL */}
      {todayCheck && (
        <PendingDailyUpdatesModal
          isOpen={isBatchModalOpen}
          onClose={() => setIsBatchModalOpen(false)}
          checkData={todayCheck}
          mode="daily"
          onCompleted={() => {
            setIsBatchModalOpen(false);
            loadMyWork();
          }}
        />
      )}
    </div>
  );
};

export default MyWorkPage;
