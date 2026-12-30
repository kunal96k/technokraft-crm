import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/layout/PageHeader';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Edit3,
  Sparkles,
  Loader2,
  Repeat,
  Clock,
  CheckCircle2,
  Settings,
  X,
  ArrowLeft,
} from 'lucide-react';
import {
  CompanyHolidayRecord,
  HolidayType,
  MonthCalendarResponse,
  ResolvedCalendarDay,
  SaturdayOffPattern,
} from '../../types/calendar';
import {
  createHoliday,
  deleteHoliday,
  fetchHolidaysForYear,
  fetchMonthCalendar,
  getHolidayTypeMeta,
  seedStandardHolidays,
  updateCalendarSettings,
  updateHoliday,
} from '../../services/calendarService';
import { DEPARTMENTS } from '../../types/employees';
import { useAuth } from '../../context/AuthContext';
import { isSuperAdminOrSystemAdmin } from '../../utils/securityUtils';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const DAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const ALL_WEEKDAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const HOLIDAY_TYPES: HolidayType[] = ['COMPANY', 'NATIONAL', 'FESTIVAL', 'REGIONAL', 'OPTIONAL', 'HALF_DAY_HOLIDAY'];

function getDayFlags(day: ResolvedCalendarDay) {
  return {
    isHoliday: Boolean(day.isHoliday ?? day.holiday),
    isWeeklyOff: Boolean(day.isWeeklyOff ?? day.weeklyOff),
    isCustomHoliday: Boolean(day.isCustomHoliday ?? day.customHoliday),
  };
}

function getLocalIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const CompanyCalendarPage: React.FC = () => {
  const { user } = useAuth();
  const canManage =
    isSuperAdminOrSystemAdmin(user) ||
    ['admin', 'manager', 'sales manager', 'hr executive', 'hr'].includes(
      (user?.accessRole || '').trim().toLowerCase()
    ) ||
    ['admin', 'manager', 'sales manager', 'hr executive', 'hr'].includes(
      (user?.role || '').trim().toLowerCase()
    ) ||
    (Array.isArray(user?.allowedModules) && user.allowedModules.includes('employees'));

  const now = new Date();
  const todayIso = getLocalIsoDate(now);

  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [calendar, setCalendar] = useState<MonthCalendarResponse | null>(null);
  const [yearHolidays, setYearHolidays] = useState<CompanyHolidayRecord[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Settings form
  const [weeklyOffDays, setWeeklyOffDays] = useState<string[]>(['SUNDAY']);
  const [satPattern, setSatPattern] = useState<SaturdayOffPattern>('NONE');
  const [savingSettings, setSavingSettings] = useState(false);

  // Holiday Modal
  const [showModal, setShowModal] = useState(false);
  const [editingHoliday, setEditingHoliday] = useState<CompanyHolidayRecord | null>(null);
  const [hDate, setHDate] = useState(todayIso);
  const [hName, setHName] = useState('');
  const [hType, setHType] = useState<HolidayType>('COMPANY');
  const [hDesc, setHDesc] = useState('');
  const [hRecurring, setHRecurring] = useState(false);
  const [hDept, setHDept] = useState('');
  const [savingHoliday, setSavingHoliday] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const monthPrefix = `${year}-${String(month).padStart(2, '0')}-`;

  const monthHolidays = useMemo(
    () => yearHolidays.filter((h) => (h.holidayDate || '').startsWith(monthPrefix)),
    [yearHolidays, monthPrefix]
  );

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [mRes, yRes] = await Promise.all([
        fetchMonthCalendar(year, month),
        fetchHolidaysForYear(year),
      ]);
      setCalendar(mRes);
      setYearHolidays(yRes);
      setWeeklyOffDays(mRes.settings?.weeklyOffDays || ['SUNDAY']);
      setSatPattern(mRes.settings?.saturdayOffPattern || 'NONE');
    } catch (err: any) {
      setError(err?.message || 'Failed to load company calendar');
    } finally {
      setLoading(false);
    }
  }, [year, month]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Keep mobile/inspector selected day within active calendar month
  useEffect(() => {
    if (!calendar?.days?.length) return;
    const stillInMonth = calendar.days.some((d) => d.date === selectedDate);
    if (!stillInMonth) {
      const todayInMonth = calendar.days.find((d) => d.date === todayIso);
      const firstHoliday = calendar.days.find((d) => getDayFlags(d).isCustomHoliday);
      setSelectedDate((todayInMonth || firstHoliday || calendar.days[0]).date);
    }
  }, [calendar, selectedDate, todayIso]);

  const selectedDayObj = useMemo(
    () => calendar?.days?.find((d) => d.date === selectedDate) || null,
    [calendar, selectedDate]
  );

  const handlePrevMonth = () => {
    if (month === 1) {
      setMonth(12);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (month === 12) {
      setMonth(1);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const openAddModal = (dateStr?: string) => {
    if (!canManage) return;
    setEditingHoliday(null);
    setHDate(dateStr || `${year}-${String(month).padStart(2, '0')}-01`);
    setHName('');
    setHType('COMPANY');
    setHDesc('');
    setHRecurring(false);
    setHDept('');
    setShowModal(true);
  };

  const openEditModal = (h: CompanyHolidayRecord) => {
    if (!canManage) return;
    setEditingHoliday(h);
    setHDate(h.holidayDate);
    setHName(h.name);
    setHType(h.holidayType);
    setHDesc(h.description || '');
    setHRecurring(Boolean(h.isRecurring));
    setHDept(h.department || '');
    setShowModal(true);
  };

  const handleSaveHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingHoliday(true);
      setError(null);
      const payload = {
        holidayDate: hDate,
        name: hName.trim(),
        holidayType: hType,
        description: hDesc.trim() || undefined,
        isRecurring: hRecurring,
        department: hDept.trim() || undefined,
      };
      if (editingHoliday) {
        await updateHoliday(editingHoliday.id, payload);
        showToast(`Updated "${hName.trim()}" and synced attendance.`);
      } else {
        await createHoliday(payload);
        showToast(`Added "${hName.trim()}" and synced attendance.`);
      }
      setShowModal(false);
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to save holiday');
    } finally {
      setSavingHoliday(false);
    }
  };

  const handleDelete = async (h: CompanyHolidayRecord) => {
    if (!confirm(`Remove holiday "${h.name}" (${h.holidayDate})? Unpunched attendance for that day will be recalculated.`)) return;
    try {
      await deleteHoliday(h.id);
      showToast(`Removed "${h.name}" and recalculated attendance.`);
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to delete holiday');
    }
  };

  const handleSaveSettings = async () => {
    try {
      setSavingSettings(true);
      setError(null);
      await updateCalendarSettings({ weeklyOffDays, saturdayOffPattern: satPattern });
      showToast('Weekly off schedule updated.');
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to update settings');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSeed = async () => {
    try {
      setError(null);
      const res = await seedStandardHolidays(year);
      showToast(res.added > 0 ? `Added ${res.added} standard holiday(s) for ${year}.` : `Standard holidays already exist for ${year}.`);
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to seed standard holidays');
    }
  };

  const handleCellClick = (day: ResolvedCalendarDay) => {
    setSelectedDate(day.date);
    if (!canManage) return;
    // On mobile (< 640px), tap selects the day in the mobile inspector banner so scrolling/tapping doesn't unexpectedly pop modals
    if (typeof window !== 'undefined' && window.innerWidth < 640) {
      return;
    }
    const { isCustomHoliday } = getDayFlags(day);
    if (isCustomHoliday && day.customHolidayId) {
      const existing = yearHolidays.find((h) => h.id === day.customHolidayId);
      if (existing) {
        openEditModal(existing);
        return;
      }
    }
    openAddModal(day.date);
  };

  const toggleWeekday = (wd: string) => {
    setWeeklyOffDays((prev) => (prev.includes(wd) ? prev.filter((d) => d !== wd) : [...prev, wd]));
  };

  // Pad first week starting Sunday (0 = Sun)
  const firstDayOffset = calendar?.days?.[0]
    ? Math.max(0, ALL_WEEKDAYS.indexOf(calendar.days[0].dayOfWeek))
    : 0;

  return (
    <div className="space-y-4 sm:space-y-6 pb-12">
      {toast && (
        <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:bottom-5 sm:right-5 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-xl">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="truncate">{toast}</span>
        </div>
      )}

      <PageHeader
        title="Company Calendar & Holidays"
        description="Manage weekly offs (Sunday default), custom company holidays, and recurring festival dates. Employee attendance and reports automatically respect this calendar."
        actions={
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <Link
              to="/employees/attendance"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Attendance</span>
            </Link>
            {canManage && (
              <>
                <button
                  type="button"
                  onClick={handleSeed}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#5B4DB7] dark:text-purple-300 bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 rounded-xl hover:bg-purple-100 cursor-pointer transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Seed {year} Holidays</span>
                </button>
                <button
                  type="button"
                  onClick={() => openAddModal()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs font-bold text-white bg-[#5B4DB7] hover:bg-[#4E41A2] rounded-xl shadow-xs cursor-pointer transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Custom Holiday</span>
                </button>
              </>
            )}
          </div>
        }
      />

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="cursor-pointer shrink-0 p-0.5"><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-3 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <span className="text-[11px] sm:text-xs text-slate-500 line-clamp-1">Working Days ({MONTH_NAMES[month - 1]})</span>
          <p className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
            {calendar?.workingDays ?? '—'}
          </p>
          <span className="text-[10px] sm:text-[11px] text-slate-400">Of {calendar?.totalDays ?? 0} total calendar days</span>
        </div>
        <div className="p-3 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <span className="text-[11px] sm:text-xs text-slate-500 line-clamp-1">Weekly Offs</span>
          <p className="text-xl sm:text-2xl font-bold font-mono text-slate-700 dark:text-slate-200 mt-1">
            {calendar?.weeklyOffCount ?? '—'}
          </p>
          <span className="text-[10px] sm:text-[11px] text-slate-400">Default: Sunday</span>
        </div>
        <div className="p-3 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <span className="text-[11px] sm:text-xs text-slate-500 line-clamp-1">Custom Holidays ({MONTH_NAMES[month - 1].slice(0, 3)})</span>
          <p className="text-xl sm:text-2xl font-bold font-mono text-[#5B4DB7] dark:text-purple-300 mt-1">
            {calendar?.customHolidayCount ?? '—'}
          </p>
          <span className="text-[10px] sm:text-[11px] text-slate-400">{yearHolidays.length} scheduled in {year}</span>
        </div>
        <div className="p-3 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <span className="text-[11px] sm:text-xs text-slate-500 line-clamp-1">Non-Working Days</span>
          <p className="text-xl sm:text-2xl font-bold font-mono text-orange-600 dark:text-orange-400 mt-1">
            {calendar?.totalHolidayDays ?? '—'}
          </p>
          <span className="text-[10px] sm:text-[11px] text-slate-400">Excluded from absent rate</span>
        </div>
      </div>

      {/* Main Split: Calendar Grid (Left on xl, Full Width on sm/md) + Active Month Holidays & Weekly Off Rules */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-4 sm:gap-5 items-start">
        <div className="xl:col-span-3 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
          {/* Month Switcher Header */}
          <div className="px-3 sm:px-5 py-3 sm:py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="Previous month"
                className="p-1.5 sm:p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white min-w-[125px] sm:min-w-[165px] text-center">
                {MONTH_NAMES[month - 1]} {year}
              </h2>
              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Next month"
                className="p-1.5 sm:p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => { setYear(now.getFullYear()); setMonth(now.getMonth() + 1); setSelectedDate(todayIso); }}
              className="px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Today
            </button>
          </div>

          {loading ? (
            <div className="py-20 sm:py-24 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-[#5B4DB7]" />
              <span>Loading calendar...</span>
            </div>
          ) : (
            <div className="p-2.5 sm:p-4 space-y-3">
              {/* Weekday Headers */}
              <div className="grid grid-cols-7 gap-1 sm:gap-1.5 md:gap-2 text-center text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {DAY_HEADERS.map((d) => (
                  <div key={d} className={`py-1 ${d === 'Sun' ? 'text-rose-500' : ''}`}>{d}</div>
                ))}
              </div>

              {/* 7-Column Responsive Grid */}
              <div className="grid grid-cols-7 gap-1 sm:gap-1.5 md:gap-2">
                {Array.from({ length: firstDayOffset }).map((_, idx) => (
                  <div
                    key={`pad-${idx}`}
                    className="min-h-[50px] sm:min-h-[76px] md:min-h-[88px] rounded-lg sm:rounded-xl bg-slate-50/40 dark:bg-slate-800/15"
                  />
                ))}
                {(calendar?.days || []).map((day) => {
                  const { isWeeklyOff, isCustomHoliday } = getDayFlags(day);
                  const meta = isCustomHoliday
                    ? getHolidayTypeMeta(day.holidayType)
                    : isWeeklyOff
                      ? getHolidayTypeMeta('WEEKLY_OFF')
                      : null;
                  const isToday = day.date === todayIso;
                  const isSelectedMobile = day.date === selectedDate;
                  const dayNum = Number(day.date.split('-')[2]);

                  return (
                    <button
                      type="button"
                      key={day.date}
                      onClick={() => handleCellClick(day)}
                      title={day.label || day.date}
                      className={`group text-left min-h-[50px] sm:min-h-[76px] md:min-h-[88px] p-1 sm:p-1.5 md:p-2 rounded-lg sm:rounded-xl border transition-all flex flex-col justify-between overflow-hidden ${
                        meta ? meta.cellClass : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800'
                      } ${
                        isToday
                          ? 'ring-2 ring-[#5B4DB7]'
                          : isSelectedMobile
                            ? 'ring-2 ring-slate-400 sm:ring-0'
                            : ''
                      } ${
                        canManage ? 'cursor-pointer hover:shadow-sm hover:border-[#5B4DB7]/60' : 'cursor-pointer sm:cursor-default'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full gap-0.5">
                        <span
                          className={`text-[11px] sm:text-xs font-bold font-mono leading-none ${
                            isToday
                              ? 'px-1 sm:px-1.5 py-0.5 rounded bg-[#5B4DB7] text-white'
                              : isWeeklyOff
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {dayNum}
                        </span>
                        {day.isRecurring && (
                          <Repeat className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-slate-400 shrink-0 hidden sm:block" />
                        )}
                      </div>

                      {/* Mobile (< sm): Compact Indicator Dot / Tag so 7 columns stay clean on 360px+ phones */}
                      {day.label ? (
                        <>
                          <div className="sm:hidden flex items-center gap-1 mt-auto w-full">
                            <span className={`w-2 h-2 rounded-full shrink-0 ${meta?.dotClass || 'bg-slate-400'}`} />
                            <span className="text-[8px] font-semibold text-slate-600 dark:text-slate-300 truncate">
                              {isCustomHoliday ? day.label : 'Off'}
                            </span>
                          </div>
                          {/* sm / md / desktop Badge */}
                          <span
                            className={`hidden sm:inline-block w-full text-[9px] md:text-[10px] font-bold px-1.5 py-0.5 rounded border leading-tight break-words line-clamp-2 ${meta?.badgeClass || ''}`}
                          >
                            {isWeeklyOff && !isCustomHoliday ? 'Weekly Off' : day.label}
                          </span>
                        </>
                      ) : canManage ? (
                        <span className="hidden sm:inline-block text-[10px] text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity">
                          + Holiday
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {/* Mobile Selected Day Details Banner (< sm only) */}
              {selectedDayObj && (() => {
                const { isWeeklyOff, isCustomHoliday } = getDayFlags(selectedDayObj);
                const meta = isCustomHoliday
                  ? getHolidayTypeMeta(selectedDayObj.holidayType)
                  : isWeeklyOff
                    ? getHolidayTypeMeta('WEEKLY_OFF')
                    : null;
                const matchedHoliday = isCustomHoliday && selectedDayObj.customHolidayId
                  ? yearHolidays.find((h) => h.id === selectedDayObj.customHolidayId)
                  : undefined;

                return (
                  <div className="sm:hidden p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 flex items-center justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold font-mono text-slate-800 dark:text-slate-100">
                          {selectedDayObj.date}
                        </span>
                        {meta ? (
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${meta.badgeClass}`}>
                            {meta.label}
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            Working Day
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-medium text-slate-600 dark:text-slate-300 truncate">
                        {selectedDayObj.label || 'Regular working day'}
                      </p>
                    </div>
                    {canManage && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {matchedHoliday ? (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(matchedHoliday)}
                              className="px-2.5 py-1.5 text-[11px] font-bold rounded-lg bg-[#5B4DB7] text-white cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(matchedHoliday)}
                              aria-label="Delete holiday"
                              className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openAddModal(selectedDayObj.date)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold rounded-lg bg-[#5B4DB7] text-white cursor-pointer"
                          >
                            <Plus className="w-3 h-3" /> Add
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Compact Type Legend */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[10px] sm:text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-400" /> Weekly Off</span>
                <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-orange-500" /> National</span>
                <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#5B4DB7]" /> Festival</span>
                <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" /> Company</span>
                <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-teal-500" /> Regional</span>
                <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500" /> Half-Day</span>
                <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-sky-500" /> Optional</span>
              </div>
            </div>
          )}
        </div>

        {/* Side Cards: Active Month Holidays + Weekly Off Rules (side-by-side on md tablets, stacked on mobile & xl sidebar) */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-1 gap-4">
          {/* Active Month Holidays ONLY */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5 min-w-0">
                <CalendarDays className="w-3.5 h-3.5 text-[#5B4DB7] shrink-0" />
                <span className="truncate">{MONTH_NAMES[month - 1]} {year} Holidays ({monthHolidays.length})</span>
              </h3>
              {canManage && (
                <button
                  type="button"
                  onClick={() => openAddModal(`${year}-${String(month).padStart(2, '0')}-01`)}
                  className="text-[11px] font-semibold text-[#5B4DB7] dark:text-purple-300 hover:underline shrink-0 cursor-pointer"
                >
                  + Add
                </button>
              )}
            </div>

            {monthHolidays.length === 0 ? (
              <div className="py-4 px-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700 text-center space-y-1.5">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No custom holidays in {MONTH_NAMES[month - 1]} {year}.
                </p>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => openAddModal(`${year}-${String(month).padStart(2, '0')}-01`)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#5B4DB7] dark:text-purple-300 hover:underline cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Schedule holiday in {MONTH_NAMES[month - 1]}
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                {monthHolidays.map((h) => {
                  const meta = getHolidayTypeMeta(h.holidayType);
                  return (
                    <div
                      key={`${h.id}-${h.holidayDate}`}
                      className="p-2.5 sm:p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 text-xs flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-slate-900 dark:text-white break-words">{h.name}</p>
                        <div className="flex items-center gap-1.5 flex-wrap mt-1">
                          <span className="font-mono text-[10px] text-slate-500 flex items-center gap-0.5">
                            <Clock className="w-2.5 h-2.5" /> {h.holidayDate}
                          </span>
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${meta.badgeClass}`}>
                            {meta.label}
                          </span>
                          {h.isRecurring && (
                            <span className="text-[9px] text-purple-600 dark:text-purple-300 font-semibold flex items-center gap-0.5">
                              <Repeat className="w-2.5 h-2.5" /> Yearly
                            </span>
                          )}
                        </div>
                        {h.department && (
                          <p className="text-[10px] text-slate-400 mt-0.5">Dept: {h.department}</p>
                        )}
                      </div>
                      {canManage && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditModal(h)}
                            aria-label={`Edit ${h.name}`}
                            className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-slate-500" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(h)}
                            aria-label={`Delete ${h.name}`}
                            className="p-1.5 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-950/60 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Weekly Off Rules */}
          {canManage && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-2xs">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Settings className="w-3.5 h-3.5 text-[#5B4DB7]" />
                <span>Weekly Off Rules</span>
              </h3>
              <div className="grid grid-cols-7 sm:flex sm:flex-wrap gap-1.5">
                {ALL_WEEKDAYS.map((wd) => {
                  const active = weeklyOffDays.includes(wd);
                  return (
                    <button
                      key={wd}
                      type="button"
                      onClick={() => toggleWeekday(wd)}
                      className={`px-2 py-1.5 sm:py-1 rounded-lg text-[10px] font-bold border cursor-pointer text-center ${
                        active
                          ? 'bg-[#5B4DB7] text-white border-[#5B4DB7]'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {wd.slice(0, 3)}
                    </button>
                  );
                })}
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Saturday Pattern
                </label>
                <select
                  value={satPattern}
                  onChange={(e) => setSatPattern(e.target.value as SaturdayOffPattern)}
                  className="w-full px-2.5 py-2 sm:py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                >
                  <option value="NONE">Working Saturdays (Default)</option>
                  <option value="SECOND_AND_FOURTH">2nd & 4th Saturday Off</option>
                  <option value="FIRST_AND_THIRD">1st & 3rd Saturday Off</option>
                  <option value="ALL">All Saturdays Off</option>
                </select>
              </div>
              <button
                type="button"
                disabled={savingSettings}
                onClick={handleSaveSettings}
                className="w-full py-2 rounded-xl bg-slate-900 dark:bg-[#5B4DB7] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {savingSettings ? 'Saving...' : 'Save Weekly Off Schedule'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Holiday Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between sticky top-0 bg-white dark:bg-slate-900 z-10">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {editingHoliday ? 'Edit Custom Holiday' : 'Add Custom Holiday'}
              </h3>
              <button type="button" onClick={() => setShowModal(false)} className="cursor-pointer p-1">
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            <form onSubmit={handleSaveHoliday} className="p-4 sm:p-5 space-y-3 text-xs">
              <div>
                <label className="font-semibold">Holiday Name <span className="text-rose-500">*</span></label>
                <input
                  required
                  value={hName}
                  onChange={(e) => setHName(e.target.value)}
                  placeholder="Enter holiday name"
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold">Date <span className="text-rose-500">*</span></label>
                  <input
                    required
                    type="date"
                    value={hDate}
                    onChange={(e) => setHDate(e.target.value)}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="font-semibold">Holiday Type</label>
                  <select
                    value={hType}
                    onChange={(e) => setHType(e.target.value as HolidayType)}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    {HOLIDAY_TYPES.map((t) => (
                      <option key={t} value={t}>{getHolidayTypeMeta(t).label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="font-semibold">Department Scope</label>
                <select
                  value={hDept}
                  onChange={(e) => setHDept(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="">All Departments (Company-Wide)</option>
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 p-2.5 rounded-xl bg-purple-50/60 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hRecurring}
                  onChange={(e) => setHRecurring(e.target.checked)}
                />
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Repeat every year on the same date
                </span>
              </label>
              <div>
                <label className="font-semibold">Description / Notes</label>
                <textarea
                  rows={2}
                  value={hDesc}
                  onChange={(e) => setHDesc(e.target.value)}
                  placeholder="Enter optional holiday notes"
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-3.5 py-2 rounded-xl border font-semibold cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={savingHoliday} className="px-4 py-2 rounded-xl bg-[#5B4DB7] text-white font-bold cursor-pointer disabled:opacity-50">
                  {savingHoliday ? 'Saving...' : editingHoliday ? 'Update Holiday' : 'Add Holiday'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
