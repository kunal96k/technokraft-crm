import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  GraduationCap,
  Users,
  CheckCircle2,
  Clock,
  ClipboardCheck,
  Kanban,
  Calendar,
  BarChart3,
  RefreshCw,
  ArrowRight,
  Building2,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { CollegeDashboardDTO } from '../../types/college';
import { fetchPortalDashboard } from '../../services/collegeService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { hasCollegeModuleAccess } from '../../utils/securityUtils';

export const CollegeDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [data, setData] = useState<CollegeDashboardDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetchPortalDashboard();
      setData(res);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load college dashboard', 'Dashboard Error');
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (isLoading && !data) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-slate-500 dark:text-slate-400">
        <Loader2 className="w-7 h-7 animate-spin text-[#5B4DB7] mb-3" />
        <p className="text-xs font-medium">Loading your college intern telemetry...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Header Banner */}
      <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-r from-[#1A1045] via-[#2D1B78] to-[#5B4DB7] text-white shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/15 border border-white/20 uppercase tracking-wider">
              <GraduationCap className="w-3.5 h-3.5" />
              College Authority Portal
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-400/20 text-emerald-200 border border-emerald-300/30">
              <ShieldCheck className="w-3 h-3" />
              Read-Only Verified
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
            {data?.collegeName || user?.collegeName || 'Partner College Portal'}
          </h1>
          <p className="text-xs sm:text-sm text-purple-100/90">
            Code: <span className="font-mono font-semibold">{data?.collegeCode || user?.collegeCode}</span>
            {data?.city ? ` • ${data.city}${data.state ? `, ${data.state}` : ''}` : ''}
            {' '}• Signed in as <span className="font-semibold">{user?.name}</span> ({user?.collegeDesignation || user?.role})
          </p>
        </div>

        <button
          type="button"
          onClick={loadDashboard}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-semibold text-white transition-colors cursor-pointer self-start md:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh Data</span>
        </button>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">Mapped Interns</span>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white">{data?.totalInterns ?? 0}</div>
          <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
            {data?.activeInterns ?? 0} active
          </span>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">Present Today</span>
          <div className="mt-1.5 text-2xl font-bold text-emerald-600 dark:text-emerald-400">{data?.presentToday ?? 0}</div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">logged attendance</span>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">Working Now</span>
          <div className="mt-1.5 text-2xl font-bold text-indigo-600 dark:text-indigo-400">{data?.workingNow ?? 0}</div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">active sessions</span>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">Updated Today</span>
          <div className="mt-1.5 text-2xl font-bold text-[#5B4DB7] dark:text-purple-400">{data?.updatedTodayCount ?? 0}</div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">daily logs submitted</span>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">Tasks Completed</span>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white">
            {data?.completedTasks ?? 0}
            <span className="text-sm font-normal text-slate-400">/{data?.totalTasks ?? 0}</span>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">across projects</span>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">Avg Attendance</span>
          <div className="mt-1.5 text-2xl font-bold text-teal-600 dark:text-teal-400">
            {(data?.averageAttendancePercentage ?? 0).toFixed(1)}%
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">Present + Leave + Late</span>
        </div>
      </div>

      {/* Quick Portal Shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { id: 'college-interns', to: '/college/interns', label: 'Mapped Interns', desc: 'View college intern roster & progress', icon: Users },
          { id: 'college-kanban', to: '/college/kanban', label: 'Kanban Board', desc: 'Track intern task pipeline', icon: Kanban },
          { id: 'college-daily-updates', to: '/college/daily-updates', label: 'Daily Task Updates', desc: 'Daily work logs & PDF export', icon: ClipboardCheck },
          { id: 'college-attendance', to: '/college/attendance', label: 'Attendance & Calendar', desc: 'Logs, percentages & holidays', icon: Calendar },
          { id: 'college-reports', to: '/college/reports', label: 'Intern Reports', desc: 'Export Excel, PDF & CSV sheets', icon: BarChart3 },
        ]
          .filter((item) => hasCollegeModuleAccess(user, item.id))
          .map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-[#5B4DB7] dark:hover:border-purple-500 transition-all group flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-[#5B4DB7] dark:text-purple-300 flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{item.label}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{item.desc}</div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#5B4DB7] shrink-0" />
            </Link>
          );
        })}
      </div>

      {/* Distribution Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <BreakdownCard title="Interns by Department" entries={data?.internsByDepartment || {}} />
        <BreakdownCard title="Interns by Academic Year" entries={data?.internsByYear || {}} />
        <BreakdownCard title="Interns by Work Mode" entries={data?.internsByWorkMode || {}} />
      </div>

      {/* Recent Updates & Top Interns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Recent Daily Work Updates</h2>
            <Link to="/college/daily-updates" className="text-xs font-semibold text-[#5B4DB7] dark:text-purple-400 hover:underline">
              View All
            </Link>
          </div>
          {!data?.recentUpdates || data.recentUpdates.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No daily updates submitted yet for your college interns.</p>
          ) : (
            <div className="space-y-2.5">
              {data.recentUpdates.slice(0, 6).map((u: any) => (
                <div key={u.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-900 dark:text-white">{u.employeeName}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-100 text-[#5B4DB7] dark:bg-purple-950 dark:text-purple-300">
                      {u.updateType}
                    </span>
                  </div>
                  <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    {u.taskKey} • {u.taskTitle}
                  </div>
                  {u.workSummary && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">{u.workSummary}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Intern Progress Snapshot</h2>
            <Link to="/college/interns" className="text-xs font-semibold text-[#5B4DB7] dark:text-purple-400 hover:underline">
              Full Roster
            </Link>
          </div>
          {!data?.topInterns || data.topInterns.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No mapped interns found for this college.</p>
          ) : (
            <div className="space-y-2.5">
              {data.topInterns.slice(0, 6).map((intern) => (
                <div key={intern.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-bold text-slate-900 dark:text-white">{intern.name}</span>
                      <span className="text-[11px] text-slate-500 ml-1.5 font-mono">({intern.employeeCode})</span>
                    </div>
                    <span className="text-[11px] font-semibold text-teal-600 dark:text-teal-400">
                      {intern.presentPlusLeavePlusLatePercentage ?? 0}% att.
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    <span>{intern.department} {intern.academicYear ? `• ${intern.academicYear}` : ''}</span>
                    <span>{intern.completedTasks}/{intern.totalTasks} tasks ({intern.progressPercentage}%)</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full mt-1.5 overflow-hidden">
                    <div
                      className="h-full bg-[#5B4DB7] rounded-full transition-all"
                      style={{ width: `${Math.min(100, intern.progressPercentage || 0)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const BreakdownCard: React.FC<{ title: string; entries: Record<string, number> }> = ({ title, entries }) => {
  const list = Object.entries(entries);
  return (
    <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5">
      <h3 className="text-xs font-bold text-slate-900 dark:text-white">{title}</h3>
      {list.length === 0 ? (
        <p className="text-[11px] text-slate-400">No data</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {list.map(([label, count]) => (
            <span
              key={label}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200"
            >
              <span>{label}</span>
              <span className="font-bold text-[#5B4DB7] dark:text-purple-400">{count}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
