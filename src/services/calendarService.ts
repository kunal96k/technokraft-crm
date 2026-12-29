import { authFetch } from './apiClient';
import {
  CalendarSettingsRecord,
  CompanyHolidayRecord,
  HolidayRequestPayload,
  MonthCalendarResponse,
} from '../types/calendar';

const BASE_URL = '/api/calendar';

async function parseError(res: Response, fallback: string): Promise<Error> {
  try {
    const data = await res.json();
    if (data?.message) return new Error(data.message);
  } catch {
    // ignore
  }
  return new Error(`${fallback} (HTTP ${res.status})`);
}

export function emitCalendarUpdated(): void {
  window.dispatchEvent(new Event('crm-calendar-updated'));
}

export async function fetchMonthCalendar(
  year: number,
  month: number,
  department?: string
): Promise<MonthCalendarResponse> {
  const q = new URLSearchParams({ year: String(year), month: String(month) });
  if (department && department !== 'ALL') q.append('department', department);
  const res = await authFetch(`${BASE_URL}/month?${q.toString()}`);
  if (!res.ok) throw await parseError(res, 'Failed to load company calendar');
  return res.json();
}

export async function fetchHolidaysForYear(year: number): Promise<CompanyHolidayRecord[]> {
  const res = await authFetch(`${BASE_URL}/holidays?year=${year}`);
  if (!res.ok) throw await parseError(res, 'Failed to load holidays');
  return res.json();
}

export async function createHoliday(payload: HolidayRequestPayload): Promise<CompanyHolidayRecord> {
  const res = await authFetch(`${BASE_URL}/holidays`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await parseError(res, 'Failed to add holiday');
  const data = await res.json();
  emitCalendarUpdated();
  return data;
}

export async function updateHoliday(
  id: number,
  payload: HolidayRequestPayload
): Promise<CompanyHolidayRecord> {
  const res = await authFetch(`${BASE_URL}/holidays/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await parseError(res, 'Failed to update holiday');
  const data = await res.json();
  emitCalendarUpdated();
  return data;
}

export async function deleteHoliday(id: number): Promise<void> {
  const res = await authFetch(`${BASE_URL}/holidays/${id}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw await parseError(res, 'Failed to delete holiday');
  emitCalendarUpdated();
}

export async function updateCalendarSettings(
  payload: CalendarSettingsRecord
): Promise<CalendarSettingsRecord> {
  const res = await authFetch(`${BASE_URL}/settings`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await parseError(res, 'Failed to update weekly off settings');
  const data = await res.json();
  emitCalendarUpdated();
  return data;
}

export async function seedStandardHolidays(year: number): Promise<{ year: number; added: number }> {
  const res = await authFetch(`${BASE_URL}/holidays/seed-standard?year=${year}`, {
    method: 'POST',
  });
  if (!res.ok) throw await parseError(res, 'Failed to seed standard holidays');
  const data = await res.json();
  emitCalendarUpdated();
  return data;
}

export function getHolidayTypeMeta(type?: string | null): {
  label: string;
  badgeClass: string;
  cellClass: string;
  dotClass: string;
} {
  switch ((type || 'COMPANY').toUpperCase()) {
    case 'NATIONAL':
      return {
        label: 'National',
        badgeClass: 'bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800',
        cellClass: 'bg-orange-50/70 dark:bg-orange-950/20 border-orange-200/80 dark:border-orange-900/50',
        dotClass: 'bg-orange-500',
      };
    case 'FESTIVAL':
      return {
        label: 'Festival',
        badgeClass: 'bg-purple-100 dark:bg-purple-950/60 text-[#5B4DB7] dark:text-purple-300 border-purple-200 dark:border-purple-800',
        cellClass: 'bg-purple-50/70 dark:bg-purple-950/20 border-purple-200/80 dark:border-purple-900/50',
        dotClass: 'bg-[#5B4DB7] dark:bg-purple-400',
      };
    case 'REGIONAL':
      return {
        label: 'Regional',
        badgeClass: 'bg-teal-100 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-800',
        cellClass: 'bg-teal-50/70 dark:bg-teal-950/20 border-teal-200/80 dark:border-teal-900/50',
        dotClass: 'bg-teal-500',
      };
    case 'OPTIONAL':
      return {
        label: 'Optional',
        badgeClass: 'bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800',
        cellClass: 'bg-sky-50/60 dark:bg-sky-950/15 border-sky-200/80 dark:border-sky-900/40',
        dotClass: 'bg-sky-500',
      };
    case 'HALF_DAY_HOLIDAY':
      return {
        label: 'Half-Day Holiday',
        badgeClass: 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
        cellClass: 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-200/80 dark:border-amber-900/50',
        dotClass: 'bg-amber-500',
      };
    case 'WEEKLY_OFF':
      return {
        label: 'Weekly Off',
        badgeClass: 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700',
        cellClass: 'bg-slate-100/80 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/70',
        dotClass: 'bg-rose-400',
      };
    case 'COMPANY':
    default:
      return {
        label: 'Company',
        badgeClass: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
        cellClass: 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-900/50',
        dotClass: 'bg-emerald-500',
      };
  }
}
