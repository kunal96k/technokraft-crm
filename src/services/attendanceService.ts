import { authFetch } from './apiClient';
import { DailyAttendanceRecord, AttendanceAlertSettings } from '../types/employees';

export interface AttendanceQueryParams {
  search?: string;
  department?: string;
  status?: string;
  accountStatus?: string;
  employeeId?: string;
  datePreset?: string;
  startDate?: string;
  endDate?: string;
  workStatus?: string;
  page?: number;
  size?: number;
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
}

export interface AttendancePageResponse {
  content: DailyAttendanceRecord[];
  totalElements?: number;
  totalPages?: number;
  size?: number;
  number?: number;
  first?: boolean;
  last?: boolean;
  empty?: boolean;
  page?: {
    size: number;
    number: number;
    totalElements: number;
    totalPages: number;
  };
}

export interface AttendanceSummaryData {
  presentToday: number;
  absent: number;
  onLeave: number;
  late: number;
  halfDay?: number;
  holiday?: number;
  currentlyWorking: number;
  totalEmployees: number;
  attendanceRate: number;
}

export type PercentageCalculationMode =
  | 'PRESENT_ONLY'
  | 'PRESENT_PLUS_LEAVE'
  | 'PRESENT_PLUS_LEAVE_PLUS_LATE';

export interface AttendancePercentageRecord {
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  department: string;
  role: string;
  employeeStatus: string;
  joiningDate?: string | null;
  evaluationStartDate: string;
  evaluationEndDate: string;
  calendarWorkingDays: number;
  workingDays: number;
  presentDays: number;
  halfDayDays: number;
  lateDays: number;
  leaveDays: number;
  absentDays: number;
  holidayDays: number;
  presentOnlyPercentage: number;
  presentPlusLeavePercentage: number;
  presentPlusLeavePlusLatePercentage: number;
}

/**
 * Fetch server-side paginated, sorted, and filtered attendance records
 */
export async function fetchAttendanceRecords(
  params: AttendanceQueryParams = {}
): Promise<AttendancePageResponse> {
  const query = new URLSearchParams();

  if (params.search) query.append('search', params.search.trim());
  if (params.department && params.department !== 'All') query.append('department', params.department);
  if (params.status && params.status !== 'All') query.append('status', params.status);
  query.append('accountStatus', params.accountStatus?.trim() || 'Active');
  if (params.employeeId) query.append('employeeId', params.employeeId);
  if (params.datePreset) query.append('datePreset', params.datePreset);
  if (params.startDate) query.append('startDate', params.startDate);
  if (params.endDate) query.append('endDate', params.endDate);
  if (params.workStatus) query.append('workStatus', params.workStatus);
  if (params.page !== undefined) query.append('page', String(params.page));
  if (params.size !== undefined) query.append('size', String(params.size));
  if (params.sortBy) query.append('sortBy', params.sortBy);
  if (params.sortDirection) query.append('sortDirection', params.sortDirection);

  const res = await authFetch(`/api/attendance?${query.toString()}`);
  if (!res.ok) {
    throw new Error(`Failed to fetch attendance records: HTTP ${res.status}`);
  }
  return res.json();
}

/**
 * Fetch ALL filtered & sorted attendance records (unbounded for full CSV / Excel / PDF exports).
 * Uses /api/attendance/export with automatic paginated fallback if hitting an older backend.
 */
export async function exportAllAttendanceRecords(
  params: AttendanceQueryParams = {}
): Promise<DailyAttendanceRecord[]> {
  const buildQuery = (page?: number, size?: number) => {
    const q = new URLSearchParams();
    if (params.search) q.append('search', params.search.trim());
    if (params.department && params.department !== 'All') q.append('department', params.department);
    if (params.status && params.status !== 'All') q.append('status', params.status);
    q.append('accountStatus', params.accountStatus?.trim() || 'Active');
    if (params.employeeId) q.append('employeeId', params.employeeId);
    if (params.datePreset) q.append('datePreset', params.datePreset);
    if (params.startDate) q.append('startDate', params.startDate);
    if (params.endDate) q.append('endDate', params.endDate);
    if (params.workStatus) q.append('workStatus', params.workStatus);
    if (params.sortBy) q.append('sortBy', params.sortBy);
    if (params.sortDirection) q.append('sortDirection', params.sortDirection);
    if (page !== undefined) q.append('page', String(page));
    if (size !== undefined) q.append('size', String(size));
    return q.toString();
  };

  try {
    const res = await authFetch(`/api/attendance/export?${buildQuery()}`);
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn('[AttendanceService] /export unavailable, falling back to paginated crawl:', err);
  }

  // Fallback: paginate through /api/attendance at page size 200 until all records are retrieved
  const all: DailyAttendanceRecord[] = [];
  let page = 0;
  let totalPages = 1;
  do {
    const res = await fetchAttendanceRecords({ ...params, page, size: 200 });
    const chunk = res.content || [];
    all.push(...chunk);
    totalPages = res.page?.totalPages ?? res.totalPages ?? (chunk.length < 200 ? page + 1 : page + 2);
    page++;
  } while (page < totalPages && page < 100);

  return all;
}

/**
 * Fetch per-employee attendance percentage report (supporting Joining Date -> Today and all 3 calculation formulas).
 * Falls back to client-side computation from /api/attendance + /api/employees if the backend endpoint is unavailable.
 */
export async function fetchAttendancePercentageReport(params: {
  startDate?: string;
  endDate?: string;
  joiningToDate?: boolean;
  accountStatus?: string;
  department?: string;
  employeeId?: string;
} = {}): Promise<AttendancePercentageRecord[]> {
  const q = new URLSearchParams();
  if (params.startDate) q.append('startDate', params.startDate);
  if (params.endDate) q.append('endDate', params.endDate);
  if (params.joiningToDate) q.append('joiningToDate', 'true');
  if (params.accountStatus) q.append('accountStatus', params.accountStatus);
  if (params.department && params.department !== 'All') q.append('department', params.department);
  if (params.employeeId) q.append('employeeId', params.employeeId);

  try {
    const res = await authFetch(`/api/attendance/percentage-report?${q.toString()}`);
    if (res.ok) {
      return await res.json();
    }
    const errBody = await res.json().catch(() => ({}));
    console.warn('[AttendanceService] /percentage-report unavailable, computing client fallback:', res.status, errBody?.message);
  } catch (err) {
    console.warn('[AttendanceService] /percentage-report network error, computing client fallback:', err);
  }

  // Fallback computation when hitting an older backend server without /api/attendance/percentage-report
  const todayIso = new Date().toISOString().split('T')[0];
  const effectiveEnd = params.endDate && params.endDate <= todayIso ? params.endDate : todayIso;

  let employeesList: any[] = [];
  for (const statusParam of ['all_including_deleted', 'all']) {
    try {
      const empRes = await authFetch(`/api/employees?page=0&size=1000&status=${statusParam}`);
      if (empRes.ok) {
        const data = await empRes.json();
        const content = data?.content || [];
        if (content.length > 0) {
          employeesList = content;
          break;
        }
      }
    } catch {
      // try next
    }
  }

  const allRecords = await exportAllAttendanceRecords({
    datePreset: 'Custom Range',
    startDate: params.joiningToDate ? '2020-01-01' : params.startDate,
    endDate: effectiveEnd,
    department: params.department && params.department !== 'All' ? params.department : undefined,
    employeeId: params.employeeId,
  });

  const accFilter = (params.accountStatus || 'Active').trim().toLowerCase();
  const deptFilter = params.department && params.department !== 'All' ? params.department.trim().toLowerCase() : null;

  const filteredEmployees = employeesList
    .filter((e) => e && e.name && e.email)
    .filter((e) => !params.employeeId || String(e.id) === String(params.employeeId))
    .filter((e) => !deptFilter || (e.department || '').trim().toLowerCase() === deptFilter)
    .filter((e) => {
      if (accFilter === 'all') return true;
      const st = (e.status || 'Active').trim().toLowerCase();
      if (accFilter === 'inactive' || accFilter === 'deactivated') return st === 'inactive' || st === 'deactivated';
      if (accFilter === 'suspended') return st === 'suspended';
      if (accFilter === 'completed') return st === 'completed';
      return st === 'active' || st === 'on leave' || st === 'leave';
    })
    .sort((a, b) => String(a.name).localeCompare(String(b.name)));

  const priority = (st: string) => {
    const s = st.toLowerCase();
    if (s === 'present' || s === 'early') return 6;
    if (s === 'half day') return 5;
    if (s === 'late') return 4;
    if (s === 'leave' || s === 'on leave') return 3;
    if (s === 'holiday') return 2;
    return 1;
  };
  const round1 = (n: number) => Math.round(n * 10) / 10;

  const rows: AttendancePercentageRecord[] = [];
  for (const emp of filteredEmployees) {
    const empRecs = allRecords.filter((r) => String(r.employeeId) === String(emp.id));
    const earliestRec = empRecs.reduce<string | null>((min, r) => (!min || r.date < min ? r.date : min), null);
    const joinDate: string | null = emp.joiningDate || earliestRec || null;
    const baseStart = params.startDate || `${todayIso.slice(0, 8)}01`;

    if (!params.joiningToDate && joinDate && joinDate > effectiveEnd && empRecs.filter((r) => r.date >= baseStart && r.date <= effectiveEnd).length === 0) {
      continue;
    }

    let evalStart = params.joiningToDate
      ? (joinDate || earliestRec || effectiveEnd)
      : (joinDate && joinDate > baseStart ? joinDate : baseStart);
    if (evalStart > effectiveEnd) evalStart = effectiveEnd;

    const byDate = new Map<string, string>();
    empRecs
      .filter((r) => r.date >= evalStart && r.date <= effectiveEnd)
      .forEach((r) => {
        const st = (r.status || 'Present').trim();
        const prev = byDate.get(r.date);
        if (!prev || priority(st) > priority(prev)) byDate.set(r.date, st);
      });

    let presentDays = 0, halfDayDays = 0, lateDays = 0, leaveDays = 0, absentDays = 0, holidayDays = 0;
    byDate.forEach((st) => {
      const s = st.toLowerCase();
      if (s === 'holiday') holidayDays++;
      else if (s === 'present' || s === 'early') presentDays++;
      else if (s === 'half day') halfDayDays++;
      else if (s === 'late') lateDays++;
      else if (s === 'leave' || s === 'on leave') leaveDays++;
      else if (s === 'absent') absentDays++;
    });

    const workingDays = presentDays + halfDayDays + lateDays + leaveDays + absentDays;
    const effPresent = presentDays + 0.5 * halfDayDays;
    rows.push({
      employeeId: String(emp.id),
      employeeCode: emp.employeeCode || `TK-${emp.id}`,
      employeeName: emp.name,
      department: emp.department || 'General',
      role: emp.role || 'Employee',
      employeeStatus: emp.status || 'Active',
      joiningDate: joinDate,
      evaluationStartDate: evalStart,
      evaluationEndDate: effectiveEnd,
      calendarWorkingDays: workingDays,
      workingDays,
      presentDays,
      halfDayDays,
      lateDays,
      leaveDays,
      absentDays,
      holidayDays,
      presentOnlyPercentage: workingDays > 0 ? round1((effPresent / workingDays) * 100) : 0,
      presentPlusLeavePercentage: workingDays > 0 ? round1(((effPresent + leaveDays) / workingDays) * 100) : 0,
      presentPlusLeavePlusLatePercentage: workingDays > 0 ? round1(((effPresent + leaveDays + lateDays) / workingDays) * 100) : 0,
    });
  }
  return rows;
}

/**
 * Fetch real-time attendance telemetry summary for dashboard cards
 */
export async function fetchAttendanceSummary(
  params: { department?: string; status?: string; accountStatus?: string; datePreset?: string; startDate?: string; endDate?: string } = {}
): Promise<AttendanceSummaryData> {
  const query = new URLSearchParams();
  if (params.department && params.department !== 'All') query.append('department', params.department);
  if (params.status && params.status !== 'All') query.append('status', params.status);
  query.append('accountStatus', params.accountStatus?.trim() || 'Active');
  if (params.datePreset) query.append('datePreset', params.datePreset);
  if (params.startDate) query.append('startDate', params.startDate);
  if (params.endDate) query.append('endDate', params.endDate);

  const res = await authFetch(`/api/attendance/summary?${query.toString()}`);
  if (!res.ok) {
    throw new Error(`Failed to fetch attendance summary: HTTP ${res.status}`);
  }
  return res.json();
}

/**
 * Record check-in timestamp
 */
export async function checkInAttendance(
  employeeId?: string,
  notes?: string
): Promise<DailyAttendanceRecord> {
  const res = await authFetch('/api/attendance/check-in', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ employeeId: employeeId ? Number(employeeId) : undefined, notes }),
  });
  if (!res.ok) {
    throw new Error(`Check-in failed: HTTP ${res.status}`);
  }
  return res.json();
}

/**
 * Record check-out timestamp
 */
export async function checkOutAttendance(
  employeeId?: string,
  notes?: string
): Promise<DailyAttendanceRecord> {
  const res = await authFetch('/api/attendance/check-out', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ employeeId: employeeId ? Number(employeeId) : undefined, notes }),
  });
  if (!res.ok) {
    throw new Error(`Check-out failed: HTTP ${res.status}`);
  }
  return res.json();
}

/**
 * Admin/Manager update of attendance record
 */
export async function updateAttendanceRecord(
  id: string,
  data: { status?: string; workStatus?: string; currentActivity?: string; notes?: string }
): Promise<DailyAttendanceRecord> {
  const res = await authFetch(`/api/attendance/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    throw new Error(`Update attendance failed: HTTP ${res.status}`);
  }
  return res.json();
}

/**
 * Fetch attendance alert & disciplinary email settings
 */
export async function fetchAttendanceAlertSettings(): Promise<AttendanceAlertSettings> {
  const res = await authFetch('/api/attendance/alert-settings');
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody.message || `Failed to fetch alert settings: HTTP ${res.status}`);
  }
  return res.json();
}

/**
 * Update attendance alert & disciplinary email settings
 */
export async function updateAttendanceAlertSettings(
  data: Partial<AttendanceAlertSettings>
): Promise<AttendanceAlertSettings> {
  const res = await authFetch('/api/attendance/alert-settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody.message || `Failed to update alert settings: HTTP ${res.status}`);
  }
  return res.json();
}

/**
 * Dispatch a test late alert email to verify SMTP configuration
 */
export async function sendTestAlertEmail(email?: string): Promise<{ success: boolean; message: string }> {
  const query = email ? `?email=${encodeURIComponent(email)}` : '';
  const res = await authFetch(`/api/attendance/alert-settings/test-email${query}`, {
    method: 'POST',
  });
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody.message || `Failed to send test email: HTTP ${res.status}`);
  }
  return res.json();
}
