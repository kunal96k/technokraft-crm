import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  RefreshCw,
  FileDown,
  Loader2,
  ClipboardCheck,
  Clock,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { fetchPortalDailyUpdates, fetchPortalInterns } from '../../services/collegeService';
import { CollegeInternDTO } from '../../types/college';
import { SuperAdminDailyTrackerResponse } from '../../types/projects';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { hasCollegeModuleAccess } from '../../utils/securityUtils';

export const CollegeDailyUpdatesPage: React.FC = () => {
  const { user } = useAuth();
  const { toast } = useToast();

  const [tracker, setTracker] = useState<SuperAdminDailyTrackerResponse | null>(null);
  const [interns, setInterns] = useState<CollegeInternDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [datePreset, setDatePreset] = useState<'today' | 'yesterday' | 'week' | 'month' | 'custom'>('today');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [internId, setInternId] = useState('');
  const [department, setDepartment] = useState('');
  const [updateType, setUpdateType] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (hasCollegeModuleAccess(user, 'college-interns')) {
      fetchPortalInterns().then(setInterns).catch(() => {});
    }
  }, [user]);

  const loadUpdates = useCallback(async () => {
    if (datePreset === 'custom' && (!dateFrom || !dateTo)) return;
    setIsLoading(true);
    try {
      const res = await fetchPortalDailyUpdates({
        datePreset,
        dateFrom: datePreset === 'custom' ? dateFrom : undefined,
        dateTo: datePreset === 'custom' ? dateTo : undefined,
        internId: internId || undefined,
        department: department || undefined,
        updateType: updateType || undefined,
        search: search.trim() || undefined,
      });
      setTracker(res);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load daily task updates', 'Error');
    } finally {
      setIsLoading(false);
    }
  }, [datePreset, dateFrom, dateTo, internId, department, updateType, search, toast]);

  useEffect(() => {
    loadUpdates();
  }, [loadUpdates]);

  const departments = Array.from(new Set(interns.map((i) => i.department).filter(Boolean))) as string[];
  const updates = tracker?.updates || [];
  const summary = tracker?.summary;

  const handleExportPdf = () => {
    if (!tracker) return;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    doc.setFontSize(14);
    doc.setTextColor(26, 16, 69);
    doc.text(`${user?.collegeName || 'Partner College'} — Intern Daily Task Updates`, 14, 15);
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Period: ${tracker.dateFrom} to ${tracker.dateTo} | Updates: ${updates.length} | Hours: ${(summary?.totalHoursLogged ?? 0).toFixed(1)}h | Generated: ${new Date().toLocaleString()}`,
      14,
      21
    );

    autoTable(doc, {
      startY: 26,
      head: [['Date', 'Intern', 'ID', 'Project / Task', 'Type', 'Status', 'Hours', 'Work Summary']],
      body: updates.map((u) => [
        u.updateDate || '',
        u.employeeName || '',
        u.employeeCode || '',
        `${u.taskKey || ''} ${u.taskTitle || ''}`,
        u.updateType || '',
        u.taskStatus || '',
        String(u.hoursSpent ?? 0),
        (u.workSummary || u.reason || '—').slice(0, 120),
      ]),
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [91, 77, 183] },
    });

    const safeCode = (user?.collegeCode || 'COLLEGE').replace(/[^A-Za-z0-9_-]/g, '');
    doc.save(`${safeCode}_Daily_Updates_${tracker.dateFrom}_${tracker.dateTo}.pdf`);
    toast.success('Filtered daily task updates PDF downloaded.', 'PDF Exported');
  };

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Intern Daily Task Updates
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Daily work logs &amp; compliance tracking for <strong>{user?.collegeName}</strong> interns (Read-Only).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadUpdates}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={updates.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Export PDF Report</span>
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <span className="text-[11px] text-slate-500 block">Total Updates</span>
          <span className="text-xl font-bold text-slate-900 dark:text-white">{summary?.totalUpdates ?? updates.length}</span>
        </div>
        <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <span className="text-[11px] text-slate-500 block">Interns Updated</span>
          <span className="text-xl font-bold text-emerald-600">{summary?.employeesUpdatedCount ?? 0}</span>
        </div>
        <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <span className="text-[11px] text-slate-500 block">Pending Updates</span>
          <span className="text-xl font-bold text-amber-600">{summary?.employeesMissingUpdateCount ?? 0}</span>
        </div>
        <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <span className="text-[11px] text-slate-500 block">Total Hours Logged</span>
          <span className="text-xl font-bold text-[#5B4DB7]">{(summary?.totalHoursLogged ?? 0).toFixed(1)}h</span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {(['today', 'yesterday', 'week', 'month', 'custom'] as const).map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setDatePreset(preset)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize cursor-pointer ${
                datePreset === preset
                  ? 'bg-[#5B4DB7] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {preset === 'week' ? 'This Week' : preset === 'month' ? 'This Month' : preset}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {datePreset === 'custom' && (
            <>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
              />
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
              />
            </>
          )}

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search summary, task, intern..."
              className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none"
            />
          </div>

          <select
            value={internId}
            onChange={(e) => setInternId(e.target.value)}
            className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-700 dark:text-slate-200 outline-none"
          >
            <option value="">All College Interns</option>
            {interns.map((i) => (
              <option key={i.id} value={i.id}>{i.name} ({i.employeeCode})</option>
            ))}
          </select>

          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-700 dark:text-slate-200 outline-none"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          <select
            value={updateType}
            onChange={(e) => setUpdateType(e.target.value)}
            className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-700 dark:text-slate-200 outline-none"
          >
            <option value="">All Update Types</option>
            <option value="PROGRESS">Progress</option>
            <option value="COMPLETED">Completed</option>
            <option value="BLOCKED">Blocked</option>
            <option value="HALF_DAY">Half Day</option>
            <option value="ON_LEAVE">On Leave</option>
            <option value="NO_WORK_TODAY">No Work Today</option>
          </select>
        </div>
      </div>

      {/* Updates Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
        <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
          <thead className="bg-slate-50/80 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
            <tr>
              <th className="py-3 px-4">Date</th>
              <th className="py-3 px-3">Intern</th>
              <th className="py-3 px-3">Project &amp; Task</th>
              <th className="py-3 px-3">Type / Status</th>
              <th className="py-3 px-3">Hours</th>
              <th className="py-3 px-4">Work Summary &amp; Next Plan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-slate-400">
                  <Loader2 className="w-5 h-5 animate-spin inline mr-2" />
                  Loading daily updates...
                </td>
              </tr>
            ) : updates.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-slate-400">
                  No daily task updates found matching selected filters.
                </td>
              </tr>
            ) : (
              updates.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                  <td className="py-3.5 px-4 whitespace-nowrap font-mono text-[11px]">{u.updateDate}</td>
                  <td className="py-3.5 px-3">
                    <div className="font-semibold text-slate-900 dark:text-white">{u.employeeName}</div>
                    <div className="text-[10px] font-mono text-slate-500">{u.employeeCode} • {u.department}</div>
                  </td>
                  <td className="py-3.5 px-3">
                    <div className="font-semibold text-[#5B4DB7] dark:text-purple-400">{u.taskKey}</div>
                    <div className="text-slate-800 dark:text-slate-200 max-w-xs truncate">{u.taskTitle}</div>
                  </td>
                  <td className="py-3.5 px-3 whitespace-nowrap">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-100 text-[#5B4DB7] dark:bg-purple-950 dark:text-purple-300">
                      {u.updateType}
                    </span>
                    <div className="text-[10px] text-slate-500 mt-0.5">{u.taskStatus}</div>
                  </td>
                  <td className="py-3.5 px-3 whitespace-nowrap font-mono font-bold">
                    {u.hoursSpent ?? 0}h
                  </td>
                  <td className="py-3.5 px-4 max-w-md">
                    <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap">{u.workSummary || u.reason || '—'}</p>
                    {u.nextPlan && (
                      <p className="text-[11px] text-slate-500 mt-1"><strong>Next:</strong> {u.nextPlan}</p>
                    )}
                    {u.blockers && (
                      <p className="text-[11px] text-rose-600 mt-0.5"><strong>Blocker:</strong> {u.blockers}</p>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
