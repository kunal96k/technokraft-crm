import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { CollegeDashboardDTO } from '../../types/college';
import { MonthCalendarResponse } from '../../types/calendar';
import { AuthUser } from '../../types/auth';
import { fetchPortalCalendarMonth } from '../../services/collegeService';
import { getHolidayTypeMeta } from '../../services/calendarService';
import { hasCollegeModuleAccess } from '../../utils/securityUtils';

interface CollegeDashboardInsightsProps {
  data: CollegeDashboardDTO;
  user: AuthUser | null;
}

export const CollegeDashboardInsights: React.FC<CollegeDashboardInsightsProps> = ({ data, user }) => {
  const canViewAttendance = hasCollegeModuleAccess(user, 'college-attendance');
  const canViewDailyUpdates = hasCollegeModuleAccess(user, 'college-daily-updates');
  const canViewInterns = hasCollegeModuleAccess(user, 'college-interns');
  const canViewReports = hasCollegeModuleAccess(user, 'college-reports');

  const [calendarMonth, setCalendarMonth] = useState<MonthCalendarResponse | null>(null);

  useEffect(() => {
    if (!canViewAttendance) return;
    const now = new Date();
    fetchPortalCalendarMonth(now.getFullYear(), now.getMonth() + 1)
      .then(setCalendarMonth)
      .catch(() => {});
  }, [canViewAttendance]);

  const activeBase = Math.max(data.activeInterns || data.totalInterns || 0, 1);
  const attendanceTodayPct = Math.min(100, Math.round(((data.presentToday || 0) / activeBase) * 100));
  const dailyCompliancePct = Math.min(100, Math.round(((data.updatedTodayCount || 0) / activeBase) * 100));
  const taskCompletionPct =
    data.totalTasks > 0 ? Math.min(100, Math.round(((data.completedTasks || 0) / data.totalTasks) * 100)) : 0;
  const avgAttendance = Number(data.averageAttendancePercentage || 0);

  const statusEntries = Object.entries(data.internsByStatus || {});
  const lowAttendanceInterns = (data.topInterns || []).filter(
    (intern) =>
      intern.status === 'Active' &&
      Number(intern.presentPlusLeavePlusLatePercentage ?? intern.presentOnlyPercentage ?? 100) < 75
  );

  const todayIso = new Date().toISOString().slice(0, 10);
  const upcomingHolidays = (calendarMonth?.days || [])
    .filter((d) => Boolean(d.isCustomHoliday ?? d.customHoliday) && d.date >= todayIso)
    .slice(0, 4);

  return (
    <div className="space-y-5">
      {/* Attendance & Compliance Health Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#5B4DB7] dark:text-purple-400" />
                <span>Attendance &amp; Daily Updates Summary</span>
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Live attendance and task summary for {data.appliedStatus && data.appliedStatus !== 'ALL' ? data.appliedStatus.toLowerCase() : 'all'} interns from {data.collegeName}
                {user?.department ? ` • Department: ${user.department}` : ''}
              </p>
            </div>
            {canViewReports && (
              <Link
                to="/college/reports"
                className="text-xs font-semibold text-[#5B4DB7] dark:text-purple-400 hover:underline"
              >
                Open Intern Reports &rarr;
              </Link>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200">Present Today</span>
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  {data.presentToday}/{data.activeInterns} ({attendanceTodayPct}%)
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${attendanceTodayPct}%` }}
                />
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                {data.workingNow} currently active online in CRM
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200">Daily Task Updates</span>
                <span className="font-mono font-bold text-[#5B4DB7] dark:text-purple-300">
                  {data.updatedTodayCount}/{data.activeInterns} ({dailyCompliancePct}%)
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#5B4DB7] transition-all"
                  style={{ width: `${dailyCompliancePct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                <span>Daily updates submitted today</span>
                {canViewDailyUpdates && (
                  <Link to="/college/daily-updates" className="text-[#5B4DB7] dark:text-purple-400 font-semibold hover:underline">
                    View Updates
                  </Link>
                )}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200">Average Attendance</span>
                <span
                  className={`font-mono font-bold ${
                    avgAttendance >= 75
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : avgAttendance >= 60
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {avgAttendance.toFixed(1)}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    avgAttendance >= 75 ? 'bg-emerald-500' : avgAttendance >= 60 ? 'bg-amber-500' : 'bg-rose-500'
                  }`}
                  style={{ width: `${Math.min(100, avgAttendance)}%` }}
                />
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                Target: 75.0% attendance from joining date
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200">Tasks Completed</span>
                <span className="font-mono font-bold text-sky-600 dark:text-sky-400">
                  {data.completedTasks}/{data.totalTasks} ({taskCompletionPct}%)
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div
                  className="h-full rounded-full bg-sky-500 transition-all"
                  style={{ width: `${taskCompletionPct}%` }}
                />
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                Completed tasks across projects
              </p>
            </div>
          </div>
        </div>

        {/* Right Side: Account Status Mix + Upcoming Company Holidays / Watchlist */}
        <div className="space-y-4">
          <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#5B4DB7]" />
                <span>Intern Status Summary</span>
              </h3>
              <span className="text-[11px] font-mono font-bold text-slate-500">
                {data.totalInterns} total
              </span>
            </div>

            {statusEntries.length === 0 ? (
              <p className="text-xs text-slate-400 py-3">No status breakdown available.</p>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {statusEntries.map(([st, count]) => (
                  <div
                    key={st}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between text-xs"
                  >
                    <span className="font-medium text-slate-700 dark:text-slate-300 truncate">{st}</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">{count}</span>
                  </div>
                ))}
              </div>
            )}

            {lowAttendanceInterns.length > 0 && (
              <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-start gap-2 text-[11px] text-amber-800 dark:text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
                <div>
                  <span className="font-bold">Low Attendance Alert:</span>{' '}
                  {lowAttendanceInterns.length} intern(s) currently below 75% attendance.
                  {canViewInterns && (
                    <>
                      {' '}
                      <Link to="/college/interns" className="underline font-semibold">
                        View interns
                      </Link>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          {canViewAttendance && (
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <CalendarDays className="w-3.5 h-3.5 text-[#5B4DB7]" />
                  <span>Upcoming Company Holidays</span>
                </h3>
                <Link
                  to="/college/attendance"
                  className="text-[11px] font-semibold text-[#5B4DB7] dark:text-purple-400 hover:underline shrink-0"
                >
                  Calendar &rarr;
                </Link>
              </div>

              {upcomingHolidays.length === 0 ? (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700 text-[11px] text-slate-500 flex items-center justify-between">
                  <span>No upcoming custom holidays this month</span>
                  {calendarMonth && (
                    <span className="font-mono font-bold text-emerald-600">
                      {calendarMonth.workingDays} work days
                    </span>
                  )}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {upcomingHolidays.map((h) => {
                    const meta = getHolidayTypeMeta(h.holidayType);
                    return (
                      <div
                        key={h.date}
                        className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 dark:text-white truncate">{h.label || 'Company Holiday'}</p>
                          <p className="text-[10px] font-mono text-slate-500 flex items-center gap-1">
                            <Clock className="w-2.5 h-2.5" /> {h.date}
                          </p>
                        </div>
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border shrink-0 ${meta.badgeClass}`}>
                          {meta.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
