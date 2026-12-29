import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Kanban,
  Search,
  RefreshCw,
  Loader2,
  X,
  Eye,
  Clock,
  Calendar,
  Flag,
} from 'lucide-react';
import { CollegeKanbanBoardDTO } from '../../types/college';
import { fetchPortalKanban } from '../../services/collegeService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const BOARD_COLUMNS = [
  { key: 'BACKLOG', label: 'Backlog', color: 'border-slate-300 dark:border-slate-700' },
  { key: 'TODO', label: 'To Do', color: 'border-sky-300 dark:border-sky-800' },
  { key: 'IN_PROGRESS', label: 'In Progress', color: 'border-amber-300 dark:border-amber-800' },
  { key: 'INTERNAL_REVIEW', label: 'Internal Review', color: 'border-purple-300 dark:border-purple-800' },
  { key: 'QA_TESTING', label: 'QA Testing', color: 'border-indigo-300 dark:border-indigo-800' },
  { key: 'COMPLETED', label: 'Completed', color: 'border-emerald-300 dark:border-emerald-800' },
];

export const CollegeKanbanPage: React.FC = () => {
  const { user } = useAuth();
  const { toast } = useToast();

  const [board, setBoard] = useState<CollegeKanbanBoardDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [projectId, setProjectId] = useState<string>('');
  const [internId, setInternId] = useState<string>('');
  const [search, setSearch] = useState('');
  const [selectedTask, setSelectedTask] = useState<any | null>(null);

  const loadBoard = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetchPortalKanban({
        projectId: projectId || undefined,
        internId: internId || undefined,
        search: search.trim() || undefined,
      });
      setBoard(res);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load intern Kanban board', 'Kanban Error');
    } finally {
      setIsLoading(false);
    }
  }, [projectId, internId, search, toast]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  const tasks = board?.tasks || [];

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Intern Project Kanban Board
            </h1>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-[#5B4DB7] dark:bg-purple-950 dark:text-purple-300">
              Read-Only
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Live work board of tasks assigned specifically to interns from <strong>{user?.collegeName}</strong>.
          </p>
        </div>
        <button
          type="button"
          onClick={loadBoard}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search task key, title, assignee..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none"
          />
        </div>

        <select
          value={projectId}
          onChange={(e) => setProjectId(e.target.value)}
          className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-700 dark:text-slate-200 outline-none"
        >
          <option value="">All Projects ({board?.projects?.length ?? 0})</option>
          {(board?.projects || []).map((p) => (
            <option key={p.id} value={p.id}>
              {p.projectCode} — {p.name} ({p.completedInternTasks}/{p.totalInternTasks})
            </option>
          ))}
        </select>

        <select
          value={internId}
          onChange={(e) => setInternId(e.target.value)}
          className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-700 dark:text-slate-200 outline-none"
        >
          <option value="">All College Interns</option>
          {(board?.interns || []).map((i) => (
            <option key={i.id} value={i.id}>
              {i.name} ({i.employeeCode})
            </option>
          ))}
        </select>
      </div>

      {/* Kanban Columns */}
      {isLoading && !board ? (
        <div className="py-20 text-center text-slate-400 text-xs">
          <Loader2 className="w-6 h-6 animate-spin inline mr-2 text-[#5B4DB7]" />
          Loading Kanban tasks...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5 items-start">
          {BOARD_COLUMNS.map((col) => {
            const colTasks = tasks.filter((t) => {
              if (col.key === 'COMPLETED') {
                return t.status === 'COMPLETED' || t.status === 'APPROVED' || t.status === 'DEPLOYMENT';
              }
              return t.status === col.key;
            });

            return (
              <div
                key={col.key}
                className={`rounded-2xl border-t-4 ${col.color} border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 p-3 space-y-2.5 min-h-[240px]`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">{col.label}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                    {colTasks.length}
                  </span>
                </div>

                {colTasks.length === 0 ? (
                  <p className="text-[11px] text-slate-400 text-center py-6">No tasks</p>
                ) : (
                  <div className="space-y-2">
                    {colTasks.map((t) => (
                      <div
                        key={t.id}
                        onClick={() => setSelectedTask(t)}
                        className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#5B4DB7] transition-all cursor-pointer space-y-1.5 shadow-2xs"
                      >
                        <div className="flex items-center justify-between gap-1 text-[10px]">
                          <span className="font-mono font-bold text-[#5B4DB7] dark:text-purple-400">{t.taskKey}</span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-semibold text-slate-600 dark:text-slate-300">
                            {t.priority}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-slate-900 dark:text-white line-clamp-2">
                          {t.title}
                        </div>
                        {t.projectName && (
                          <div className="text-[10px] text-slate-500 truncate">{t.projectName}</div>
                        )}
                        <div className="pt-1 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-500">
                          <span className="font-medium text-slate-700 dark:text-slate-300 truncate">{t.assigneeName || 'Intern'}</span>
                          {t.dueDate && <span className="font-mono">{t.dueDate}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Read-Only Task Details Modal */}
      {selectedTask && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <span className="font-mono text-xs font-bold text-[#5B4DB7] dark:text-purple-400">
                  {selectedTask.taskKey} • {selectedTask.projectName || 'Project'}
                </span>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{selectedTask.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTask(null)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Close</span>
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div><span className="text-slate-400 block">Assignee</span><strong>{selectedTask.assigneeName}</strong></div>
                <div><span className="text-slate-400 block">Status</span><strong>{selectedTask.status}</strong></div>
                <div><span className="text-slate-400 block">Priority</span><strong>{selectedTask.priority}</strong></div>
                <div><span className="text-slate-400 block">Due Date</span><strong>{selectedTask.dueDate || '—'}</strong></div>
              </div>
              <div>
                <span className="text-slate-400 block mb-1">Description</span>
                <p className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                  {selectedTask.description || 'No description provided.'}
                </p>
              </div>
            </div>
            <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedTask(null)}
                className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
