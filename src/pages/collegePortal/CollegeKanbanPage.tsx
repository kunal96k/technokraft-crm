import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  RefreshCw,
  Loader2,
  X,
  RotateCcw,
  AlertTriangle,
  LayoutGrid,
  List,
  ClipboardCheck,
  Bug,
  Sparkles,
  CheckSquare,
  Zap,
} from 'lucide-react';
import { CollegeKanbanBoardDTO } from '../../types/college';
import { Employee } from '../../types/employees';
import { ProjectTaskRecord, TaskPriority, TaskType } from '../../types/projects';
import { fetchPortalKanban, fetchPortalTaskDetails } from '../../services/collegeService';
import { getUpdateTypeMeta } from '../../services/dailyTaskUpdateService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { hasCollegeModuleAccess } from '../../utils/securityUtils';
import { PageHeader } from '../../components/layout/PageHeader';
import { ProjectBoard } from '../../components/projects/ProjectBoard';
import { ProjectSummaryCards } from '../../components/projects/ProjectSummaryCards';
import { TaskDetailsModal } from '../../components/projects/TaskDetailsModal';
import { EmployeeSelect } from '../../components/common/EmployeeSelect';
import { EmployeeAvatar } from '../../components/common/EmployeeAvatar';
import { TruncatedTextCell } from '../../components/common/TruncatedTextCell';

const STAGE_LABEL_MAP: Record<string, string> = {
  BACKLOG: 'Backlog',
  TODO: 'To Do',
  IN_PROGRESS: 'In Development',
  REVISION_REQUIRED: 'Revision Required',
  INTERNAL_REVIEW: 'Code Review',
  QA_TESTING: 'QA & Testing',
  CLIENT_REVIEW: 'Client Demo',
  APPROVED: 'Approved',
  DEPLOYMENT: 'CI/CD & Deploy',
  COMPLETED: 'Done / Released',
};

export const CollegeKanbanPage: React.FC = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();

  const [board, setBoard] = useState<CollegeKanbanBoardDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'board' | 'list'>('board');
  const [projectId, setProjectId] = useState<string>('');
  const [internId, setInternId] = useState<string>(() => searchParams.get('internId') || '');
  const [accountStatus, setAccountStatus] = useState<string>('Active');
  const [priority, setPriority] = useState<string>('');
  const [stageFilter, setStageFilter] = useState<string>('');
  const [overdueOnly, setOverdueOnly] = useState<boolean>(false);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedTask, setSelectedTask] = useState<ProjectTaskRecord | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const loadBoard = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetchPortalKanban({
        projectId: projectId || undefined,
        internId: internId || undefined,
        accountStatus,
        search: debouncedSearch || undefined,
      });
      setBoard(res);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load Kanban board', 'Board Error');
    } finally {
      setIsLoading(false);
    }
  }, [projectId, internId, accountStatus, debouncedSearch, toast]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  const todayIso = new Date().toISOString().slice(0, 10);

  const isTaskOverdue = (t: ProjectTaskRecord) => {
    if (!t.dueDate) return false;
    const st = (t.status || '').toUpperCase();
    if (st === 'COMPLETED' || st === 'APPROVED' || st === 'DEPLOYMENT') return false;
    return String(t.dueDate) < todayIso;
  };

  const internEmployeeOptions: Employee[] = useMemo(() => {
    return (board?.interns || []).map(
      (i) =>
        ({
          id: i.id,
          employeeCode: i.employeeCode,
          name: i.name,
          role: i.role || 'Intern',
          department: i.department || '',
          status: i.status || 'Active',
          avatar: i.avatar || i.name.slice(0, 2).toUpperCase(),
        } as unknown as Employee)
    );
  }, [board?.interns]);

  const allTasks = (board?.tasks || []) as ProjectTaskRecord[];

  const filteredTasks = useMemo(() => {
    return allTasks.filter((t) => {
      const st = (t.status || '').toUpperCase();
      if (priority && (t.priority || '').toUpperCase() !== priority) return false;
      if (stageFilter) {
        if (stageFilter === 'QA_TESTING') {
          if (!['INTERNAL_REVIEW', 'QA_TESTING', 'CLIENT_REVIEW'].includes(st)) return false;
        } else if (stageFilter === 'COMPLETED') {
          if (!['APPROVED', 'DEPLOYMENT', 'COMPLETED'].includes(st)) return false;
        } else if (st !== stageFilter) {
          return false;
        }
      }
      if (overdueOnly && !isTaskOverdue(t)) return false;
      return true;
    });
  }, [allTasks, priority, stageFilter, overdueOnly]);

  const kpis = useMemo(() => {
    const totalCount = filteredTasks.length;
    const inProgressCount = filteredTasks.filter((t) =>
      ['IN_PROGRESS', 'REVISION_REQUIRED'].includes((t.status || '').toUpperCase())
    ).length;
    const reviewCount = filteredTasks.filter((t) =>
      ['INTERNAL_REVIEW', 'QA_TESTING', 'CLIENT_REVIEW'].includes((t.status || '').toUpperCase())
    ).length;
    const completedCount = filteredTasks.filter((t) =>
      ['APPROVED', 'DEPLOYMENT', 'COMPLETED'].includes((t.status || '').toUpperCase())
    ).length;
    const totalHours = filteredTasks.reduce((sum, t) => sum + Number(t.estimatedHours || 0), 0);
    const overdueCount = filteredTasks.filter(isTaskOverdue).length;
    return { totalCount, inProgressCount, reviewCount, completedCount, totalHours, overdueCount };
  }, [filteredTasks]);

  const currentProject = (board?.projects || []).find((p) => String(p.id) === projectId);

  const hasFilters =
    projectId !== '' ||
    internId !== '' ||
    accountStatus !== 'Active' ||
    priority !== '' ||
    stageFilter !== '' ||
    overdueOnly ||
    search.trim() !== '';

  const resetFilters = () => {
    setProjectId('');
    setInternId('');
    setAccountStatus('Active');
    setPriority('');
    setStageFilter('');
    setOverdueOnly(false);
    setSearch('');
    setDebouncedSearch('');
  };

  const getTaskTypeIcon = (type?: TaskType | string) => {
    switch ((type || 'TASK').toUpperCase()) {
      case 'BUG':
        return <Bug className="w-3.5 h-3.5 text-rose-500 shrink-0" />;
      case 'CHANGE_REQUEST':
        return <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0" />;
      case 'FEATURE':
        return <Sparkles className="w-3.5 h-3.5 text-purple-500 shrink-0" />;
      case 'SPIKE':
        return <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />;
      default:
        return <CheckSquare className="w-3.5 h-3.5 text-blue-500 shrink-0" />;
    }
  };

  const getPriorityBadge = (p?: TaskPriority | string) => {
    const norm = (p || 'LOW').toUpperCase();
    if (norm === 'CRITICAL' || norm === 'URGENT') {
      return (
        <span className="text-[10px] font-bold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 px-1.5 py-0.5 rounded border border-rose-200 dark:border-rose-900">
          {norm === 'URGENT' ? 'Urgent' : 'Critical'}
        </span>
      );
    }
    if (norm === 'HIGH') {
      return (
        <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-1.5 py-0.5 rounded border border-amber-200 dark:border-amber-900">
          High
        </span>
      );
    }
    if (norm === 'MEDIUM') {
      return (
        <span className="text-[10px] font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.5 rounded border border-blue-200 dark:border-blue-900/60">
          Medium
        </span>
      );
    }
    return (
      <span className="text-[10px] text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
        Low
      </span>
    );
  };

  return (
    <div className="space-y-5 pb-8">
      <PageHeader
        title={currentProject ? `${currentProject.name} — Kanban Board` : 'Kanban Board'}
        description={
          currentProject
            ? `Code: ${currentProject.projectCode} • Progress: ${currentProject.completedInternTasks}/${currentProject.totalInternTasks} intern tasks`
            : `View project tasks and progress for interns from ${user?.collegeName || 'your college'}.`
        }
        breadcrumbs={[{ label: 'College Portal' }, { label: 'Kanban Board' }]}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={loadBoard}
              title="Refresh Work Board"
              className="p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-xl transition-colors cursor-pointer shadow-2xs"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-[#5B4DB7]' : ''}`} />
            </button>

            <div className="hidden sm:flex items-center bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200 dark:border-slate-700 transition-colors">
              <button
                type="button"
                onClick={() => setViewMode('board')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'board'
                    ? 'bg-white dark:bg-slate-700 text-[#5B4DB7] dark:text-purple-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Kanban</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-white dark:bg-slate-700 text-[#5B4DB7] dark:text-purple-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>List View</span>
              </button>
            </div>

            {hasCollegeModuleAccess(user, 'college-daily-updates') && (
              <Link
                to="/college/daily-updates"
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 dark:bg-purple-950/40 hover:bg-purple-100 dark:hover:bg-purple-900/60 text-[#5B4DB7] dark:text-purple-300 border border-purple-200 dark:border-purple-800 rounded-xl text-xs font-semibold transition-colors shadow-2xs"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                <span>Daily Task Updates</span>
              </Link>
            )}
          </div>
        }
      />

      {/* 5 Summary KPI Cards (ProjectSummaryCards Component) */}
      <ProjectSummaryCards
        totalCount={kpis.totalCount}
        inProgressCount={kpis.inProgressCount}
        reviewCount={kpis.reviewCount}
        completedCount={kpis.completedCount}
        totalHours={kpis.totalHours}
        activeFilterStatus={stageFilter || undefined}
        onSelectStatus={(stg) => setStageFilter((prev) => (prev === stg ? '' : stg))}
      />

      {/* Filter & Search Bar */}
      <div className="p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs flex flex-col xl:flex-row xl:items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search task key, title, assignee, project..."
            className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#5B4DB7]/40"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-700 dark:text-slate-200 outline-none max-w-[230px]"
          >
            <option value="">All Projects ({board?.projects?.length ?? 0})</option>
            {(board?.projects || []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.projectCode} — {p.name} ({p.completedInternTasks}/{p.totalInternTasks})
              </option>
            ))}
          </select>

          <div className="w-full sm:w-56">
            <EmployeeSelect
              value={internId}
              onChange={(e) => setInternId(typeof e === 'string' ? e : e.target.value)}
              valueField="id"
              showAllOption="All Interns"
              placeholder="All Interns"
              employeesList={internEmployeeOptions}
              includeInactive={true}
              showRoleInLabel={false}
              showCodeInLabel={true}
            />
          </div>

          <select
            value={accountStatus}
            onChange={(e) => {
              setAccountStatus(e.target.value);
              setInternId('');
            }}
            aria-label="Filter by Intern Account Status"
            className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-700 dark:text-slate-200 outline-none cursor-pointer"
          >
            <option value="Active">Active Interns (Default)</option>
            <option value="active_pool">Active &amp; On Leave</option>
            <option value="On Leave">On Leave</option>
            <option value="Completed">Completed</option>
            <option value="Inactive">Inactive</option>
            <option value="Suspended">Suspended</option>
            <option value="ALL">All Statuses</option>
          </select>

          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-700 dark:text-slate-200 outline-none"
          >
            <option value="">All Priorities</option>
            <option value="URGENT">Urgent</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>

          <button
            type="button"
            onClick={() => setOverdueOnly((v) => !v)}
            className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
              overdueOnly
                ? 'bg-rose-600 text-white border-rose-600'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Overdue ({kpis.overdueCount})</span>
          </button>

          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Board View vs List View (Identical ProjectBoard / ProjectTaskCard look, strict read-only without action buttons) */}
      {isLoading && !board ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-16 flex flex-col items-center justify-center space-y-3 shadow-2xs">
          <Loader2 className="w-8 h-8 text-[#5B4DB7] animate-spin" />
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
            Loading Kanban board...
          </p>
        </div>
      ) : viewMode === 'board' ? (
        <ProjectBoard
          tasks={filteredTasks}
          readOnly={true}
          onSelectTask={(task) => setSelectedTask(task)}
        />
      ) : (
        /* List View Mode (Desktop Table with <= 15-word cell truncation + Mobile Card Layout) */
        <>
          <div className="hidden lg:block bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-x-auto shadow-2xs">
            <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase tracking-wider text-[10px] font-bold border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3">Key</th>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Assignee</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3">Today&apos;s Update</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3 text-right">Est. Hours</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
                {filteredTasks.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="text-center py-12 text-slate-400">
                      No tasks match the active filters.
                    </td>
                  </tr>
                ) : (
                  filteredTasks.map((task) => {
                    const updateSnippet = task.todayUpdate?.workSummary || task.todayUpdate?.reason || '';
                    return (
                      <tr
                        key={task.id}
                        onClick={() => setSelectedTask(task)}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                      >
                        <td className="px-4 py-3 whitespace-nowrap font-mono font-bold text-[#5B4DB7] dark:text-purple-300">
                          {task.taskKey}
                        </td>
                        <td className="px-4 py-3 text-slate-900 dark:text-white font-semibold max-w-[260px]">
                          <TruncatedTextCell
                            text={task.title}
                            maxWords={15}
                            onViewDetails={() => setSelectedTask(task)}
                          />
                        </td>
                        <td className="px-4 py-3 text-slate-500 max-w-[200px]">
                          <TruncatedTextCell
                            text={task.projectName || 'General / Intern'}
                            maxWords={15}
                            onViewDetails={() => setSelectedTask(task)}
                          />
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-2 max-w-[170px]">
                            <EmployeeAvatar name={task.assigneeName || 'Intern'} avatar={task.assigneeAvatar} size="xs" />
                            <span className="truncate">{task.assigneeName || 'Unassigned'}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">{getPriorityBadge(task.priority)}</td>
                        <td className="px-4 py-3 whitespace-nowrap font-semibold">
                          {STAGE_LABEL_MAP[(task.status || '').toUpperCase()] || task.status}
                        </td>
                        <td className="px-4 py-3 max-w-[220px]">
                          {task.todayUpdate ? (() => {
                            const meta = getUpdateTypeMeta(task.todayUpdate.updateType);
                            return (
                              <div className="space-y-0.5">
                                <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border ${meta.badgeClass}`}>
                                  {meta.shortLabel} ({task.todayUpdate.progressPercent ?? 0}%)
                                </span>
                                {updateSnippet && (
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                    <TruncatedTextCell
                                      text={updateSnippet}
                                      maxWords={15}
                                      showInlineViewButton={false}
                                    />
                                  </div>
                                )}
                              </div>
                            );
                          })() : (
                            <span className="text-[11px] text-slate-400">—</span>
                          )}
                        </td>
                        <td className={`px-4 py-3 whitespace-nowrap font-mono ${isTaskOverdue(task) ? 'text-rose-600 font-bold' : ''}`}>
                          {task.dueDate || '—'}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-right font-mono font-bold">
                          {task.estimatedHours != null ? `${task.estimatedHours}h` : '—'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="lg:hidden">
            {filteredTasks.length === 0 ? (
              <div className="p-10 text-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-400">
                No tasks match the active filters.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredTasks.map((task) => {
                  const overdue = isTaskOverdue(task);
                  return (
                    <div
                      key={task.id}
                      onClick={() => setSelectedTask(task)}
                      className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs space-y-2.5 cursor-pointer hover:border-[#5B4DB7]/50 transition-all"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {getTaskTypeIcon(task.taskType)}
                          <span className="font-mono text-[11px] font-bold text-[#5B4DB7] dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 px-1.5 py-0.5 rounded border border-purple-200 dark:border-purple-900 truncate">
                            {task.taskKey}
                          </span>
                        </div>
                        {getPriorityBadge(task.priority)}
                      </div>

                      <h4 className="text-xs font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                        {task.title}
                      </h4>

                      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span className="px-2 py-0.5 rounded-md font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                          {STAGE_LABEL_MAP[(task.status || '').toUpperCase()] || task.status}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-50 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400 border border-slate-200/70 dark:border-slate-700 truncate max-w-[200px]">
                          {task.projectName || 'General / Intern'}
                        </span>
                      </div>

                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px]">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <EmployeeAvatar name={task.assigneeName || 'Intern'} avatar={task.assigneeAvatar} size="xs" />
                          <span className="font-semibold text-slate-700 dark:text-slate-300 truncate">
                            {task.assigneeName || 'Unassigned'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 font-mono shrink-0">
                          <span className={overdue ? 'text-rose-600 font-bold' : 'text-slate-500'}>
                            {task.dueDate || '—'}
                          </span>
                          <span className="text-slate-400">•</span>
                          <span className="font-semibold text-slate-700 dark:text-slate-200">
                            {task.estimatedHours ?? 0}h
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {/* Identical Task Details Modal in strict read-only mode (without action buttons) */}
      {selectedTask && (
        <TaskDetailsModal
          isOpen={!!selectedTask}
          task={selectedTask}
          taskId={selectedTask.id}
          readOnly={true}
          fetchTaskDetails={fetchPortalTaskDetails}
          onClose={() => setSelectedTask(null)}
        />
      )}
    </div>
  );
};
