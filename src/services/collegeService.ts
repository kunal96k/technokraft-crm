import { authFetch } from './apiClient';
import {
  CollegeDTO,
  CollegeOptionDTO,
  CollegeSummaryDTO,
  CollegeRequestPayload,
  CollegeUserDTO,
  CollegeUserRequestPayload,
  CollegeInternDTO,
  CollegeDashboardDTO,
  CollegeKanbanBoardDTO,
  CollegeReportRowDTO,
  PaginatedResponse,
} from '../types/college';

const API_BASE = (import.meta.env?.VITE_API_BASE_URL as string)?.replace(/\/leads$/, '') || '';
const COLLEGES_URL = `${API_BASE}/api/colleges`;
const PORTAL_URL = `${API_BASE}/api/college-portal`;

async function handleJson<T>(res: Response, fallbackMsg: string): Promise<T> {
  if (!res.ok) {
    let msg = fallbackMsg;
    try {
      const err = await res.json();
      msg = err?.message || err?.error || fallbackMsg;
    } catch {
      // ignore non-json
    }
    throw new Error(msg);
  }
  return res.json();
}

function buildQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '' && String(v) !== 'ALL') {
      qs.set(k, String(v));
    }
  });
  const str = qs.toString();
  return str ? `?${str}` : '';
}

export function normalizePageResponse<T>(raw: any, fallbackSize = 25): PaginatedResponse<T> {
  if (Array.isArray(raw)) {
    return {
      content: raw,
      totalElements: raw.length,
      totalPages: raw.length > 0 ? Math.max(1, Math.ceil(raw.length / fallbackSize)) : 1,
      size: fallbackSize,
      number: 0,
      first: true,
      last: true,
    };
  }
  const content: T[] = Array.isArray(raw?.content) ? raw.content : [];
  const size = raw?.page?.size ?? raw?.size ?? fallbackSize;
  const number = raw?.page?.number ?? raw?.number ?? 0;
  const totalElements = raw?.page?.totalElements ?? raw?.totalElements ?? content.length;
  const totalPages = Math.max(
    1,
    raw?.page?.totalPages ?? raw?.totalPages ?? Math.ceil(totalElements / Math.max(1, size))
  );
  return {
    content,
    totalElements,
    totalPages,
    size,
    number,
    first: typeof raw?.first === 'boolean' ? raw.first : number <= 0,
    last: typeof raw?.last === 'boolean' ? raw.last : number >= totalPages - 1,
  };
}

// ==================== SYSTEM ADMIN: COLLEGES MANAGEMENT ====================

export async function fetchCollegeSummary(): Promise<CollegeSummaryDTO> {
  const res = await authFetch(`${COLLEGES_URL}/summary`);
  return handleJson<CollegeSummaryDTO>(res, 'Failed to fetch college summary');
}

export async function fetchCollegeOptions(params: {
  search?: string;
  includeInternal?: boolean;
  selectedId?: number | string;
  limit?: number;
} = {}): Promise<CollegeOptionDTO[]> {
  try {
    const qs = buildQuery({
      search: params.search?.trim() || undefined,
      includeInternal: params.includeInternal,
      selectedId: params.selectedId !== undefined && params.selectedId !== '' ? Number(params.selectedId) : undefined,
      limit: params.limit ?? 30,
    });
    const res = await authFetch(`${COLLEGES_URL}/options${qs}`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function fetchAllColleges(params: {
  search?: string;
  collegeType?: string;
  status?: string;
  page?: number;
  size?: number;
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
} = {}): Promise<PaginatedResponse<CollegeDTO>> {
  const qs = buildQuery({
    search: params.search,
    collegeType: params.collegeType,
    status: params.status,
    page: params.page ?? 0,
    size: params.size ?? 25,
    sortBy: params.sortBy,
    sortDirection: params.sortDirection,
  });
  const res = await authFetch(`${COLLEGES_URL}${qs}`);
  const data = await handleJson<any>(res, 'Failed to load colleges');
  return normalizePageResponse<CollegeDTO>(data, params.size ?? 25);
}

export async function fetchCollegeById(id: number): Promise<CollegeDTO> {
  const res = await authFetch(`${COLLEGES_URL}/${id}`);
  return handleJson<CollegeDTO>(res, 'Failed to load college details');
}

export async function createCollege(payload: CollegeRequestPayload): Promise<CollegeDTO> {
  const res = await authFetch(COLLEGES_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson<CollegeDTO>(res, 'Failed to create college');
}

export async function updateCollege(id: number, payload: CollegeRequestPayload): Promise<CollegeDTO> {
  const res = await authFetch(`${COLLEGES_URL}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson<CollegeDTO>(res, 'Failed to update college');
}

export async function updateCollegeStatus(id: number, status: 'Active' | 'Inactive'): Promise<CollegeDTO> {
  const res = await authFetch(`${COLLEGES_URL}/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  return handleJson<CollegeDTO>(res, 'Failed to update college status');
}

export async function deleteCollege(id: number): Promise<void> {
  const res = await authFetch(`${COLLEGES_URL}/${id}`, { method: 'DELETE' });
  await handleJson<any>(res, 'Failed to delete college');
}

export async function fetchMappedInternsForAdmin(
  collegeId: number,
  params: { search?: string; page?: number; size?: number } = {}
): Promise<PaginatedResponse<CollegeInternDTO>> {
  const qs = buildQuery({
    search: params.search,
    page: params.page ?? 0,
    size: params.size ?? 25,
  });
  const res = await authFetch(`${COLLEGES_URL}/${collegeId}/interns${qs}`);
  const data = await handleJson<any>(res, 'Failed to load college interns');
  return normalizePageResponse<CollegeInternDTO>(data, params.size ?? 25);
}

// ==================== SYSTEM ADMIN: COLLEGE USERS ====================

export async function fetchAllCollegeUsers(params: {
  collegeId?: number;
  search?: string;
  status?: string;
  workStatus?: string;
  designation?: string;
  page?: number;
  size?: number;
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
} = {}): Promise<PaginatedResponse<CollegeUserDTO>> {
  const qs = buildQuery({
    collegeId: params.collegeId,
    search: params.search,
    status: params.status,
    workStatus: params.workStatus,
    designation: params.designation,
    page: params.page ?? 0,
    size: params.size ?? 25,
    sortBy: params.sortBy,
    sortDirection: params.sortDirection,
  });
  const res = await authFetch(`${COLLEGES_URL}/users${qs}`);
  const data = await handleJson<any>(res, 'Failed to fetch college authority accounts');
  return normalizePageResponse<CollegeUserDTO>(data, params.size ?? 25);
}

export async function createCollegeUser(collegeId: number, payload: CollegeUserRequestPayload): Promise<CollegeUserDTO> {
  const res = await authFetch(`${COLLEGES_URL}/${collegeId}/users`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson<CollegeUserDTO>(res, 'Failed to create college user');
}

export async function updateCollegeUser(userId: number, payload: Partial<CollegeUserRequestPayload>): Promise<CollegeUserDTO> {
  const res = await authFetch(`${COLLEGES_URL}/users/${userId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson<CollegeUserDTO>(res, 'Failed to update college user');
}

export async function updateCollegeUsername(userId: number, username: string): Promise<CollegeUserDTO> {
  const res = await authFetch(`${COLLEGES_URL}/users/${userId}/username`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username }),
  });
  return handleJson<CollegeUserDTO>(res, 'Failed to update username');
}

export async function resetCollegeUserPassword(
  userId: number,
  newPassword: string,
  forcePasswordReset: boolean = true
): Promise<CollegeUserDTO> {
  const res = await authFetch(`${COLLEGES_URL}/users/${userId}/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ newPassword, forcePasswordReset }),
  });
  return handleJson<CollegeUserDTO>(res, 'Failed to reset college user password');
}

export async function toggleCollegeUserLock(userId: number, locked: boolean): Promise<CollegeUserDTO> {
  const res = await authFetch(`${COLLEGES_URL}/users/${userId}/lock`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ locked }),
  });
  return handleJson<CollegeUserDTO>(res, 'Failed to update account lock');
}

export async function updateCollegeUserStatus(
  userId: number,
  status?: string,
  loginEnabled?: boolean
): Promise<CollegeUserDTO> {
  const res = await authFetch(`${COLLEGES_URL}/users/${userId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, loginEnabled }),
  });
  return handleJson<CollegeUserDTO>(res, 'Failed to update user status');
}

export async function forceLogoutCollegeUser(userId: number): Promise<CollegeUserDTO> {
  const res = await authFetch(`${COLLEGES_URL}/users/${userId}/force-logout`, {
    method: 'POST',
  });
  return handleJson<CollegeUserDTO>(res, 'Failed to terminate college session');
}

export async function deleteCollegeUser(userId: number): Promise<void> {
  const res = await authFetch(`${COLLEGES_URL}/users/${userId}`, { method: 'DELETE' });
  await handleJson<any>(res, 'Failed to delete college user');
}

export async function fetchCollegeAuditLogs(params: {
  search?: string;
  module?: string;
  action?: string;
  page?: number;
  size?: number;
} = {}): Promise<any> {
  const qs = buildQuery(params);
  const res = await authFetch(`${COLLEGES_URL}/audit-logs${qs}`);
  return handleJson<any>(res, 'Failed to fetch college audit logs');
}

// ==================== COLLEGE AUTHORITY: READ-ONLY PORTAL ====================

export async function fetchPortalDashboard(params: {
  status?: string;
  department?: string;
  academicYear?: string;
  workMode?: string;
  search?: string;
} = {}): Promise<CollegeDashboardDTO> {
  const qs = new URLSearchParams();
  qs.set('status', params.status?.trim() || 'Active');
  if (params.department && params.department !== 'ALL') qs.set('department', params.department);
  if (params.academicYear && params.academicYear !== 'ALL') qs.set('academicYear', params.academicYear);
  if (params.workMode && params.workMode !== 'ALL') qs.set('workMode', params.workMode);
  if (params.search && params.search.trim()) qs.set('search', params.search.trim());
  const res = await authFetch(`${PORTAL_URL}/dashboard?${qs.toString()}`);
  return handleJson<CollegeDashboardDTO>(res, 'Failed to load college portal dashboard');
}

export async function fetchPortalInterns(params: {
  search?: string;
  department?: string;
  academicYear?: string;
  status?: string;
} = {}): Promise<CollegeInternDTO[]> {
  const qs = new URLSearchParams();
  qs.set('status', params.status?.trim() || 'Active');
  if (params.search && params.search.trim()) qs.set('search', params.search.trim());
  if (params.department && params.department !== 'ALL') qs.set('department', params.department);
  if (params.academicYear && params.academicYear !== 'ALL') qs.set('academicYear', params.academicYear);
  const res = await authFetch(`${PORTAL_URL}/interns?${qs.toString()}`);
  return handleJson<CollegeInternDTO[]>(res, 'Failed to load college interns');
}

export async function fetchPortalInternById(id: number | string): Promise<CollegeInternDTO> {
  const res = await authFetch(`${PORTAL_URL}/interns/${id}`);
  return handleJson<CollegeInternDTO>(res, 'Failed to load intern details');
}

export async function fetchPortalKanban(params: {
  projectId?: number | string;
  internId?: number | string;
  status?: string;
  accountStatus?: string;
  search?: string;
} = {}): Promise<CollegeKanbanBoardDTO> {
  const qs = new URLSearchParams();
  qs.set('accountStatus', params.accountStatus?.trim() || 'Active');
  if (params.projectId !== undefined && params.projectId !== '' && params.projectId !== 'ALL') {
    qs.set('projectId', String(params.projectId));
  }
  if (params.internId !== undefined && params.internId !== '' && params.internId !== 'ALL') {
    qs.set('internId', String(params.internId));
  }
  if (params.status && params.status !== 'ALL') qs.set('status', params.status);
  if (params.search && params.search.trim()) qs.set('search', params.search.trim());
  const res = await authFetch(`${PORTAL_URL}/kanban?${qs.toString()}`);
  return handleJson<CollegeKanbanBoardDTO>(res, 'Failed to load intern Kanban board');
}

export async function fetchPortalTaskDetails(taskId: number | string): Promise<any> {
  const res = await authFetch(`${PORTAL_URL}/kanban/tasks/${taskId}`);
  return handleJson<any>(res, 'Failed to load task details');
}

export async function fetchPortalDailyUpdates(params: {
  datePreset?: string;
  dateFrom?: string;
  dateTo?: string;
  internId?: number | string;
  projectId?: number | string;
  department?: string;
  updateType?: string;
  taskStatus?: string;
  complianceFilter?: string;
  accountStatus?: string;
  search?: string;
} = {}): Promise<any> {
  const qs = new URLSearchParams();
  qs.set('accountStatus', params.accountStatus?.trim() || 'Active');
  if (params.datePreset) qs.set('datePreset', params.datePreset);
  if (params.dateFrom) qs.set('dateFrom', params.dateFrom);
  if (params.dateTo) qs.set('dateTo', params.dateTo);
  if (params.internId !== undefined && params.internId !== '' && params.internId !== 'ALL') {
    qs.set('internId', String(params.internId));
  }
  if (params.projectId !== undefined && params.projectId !== '' && params.projectId !== 'ALL') {
    qs.set('projectId', String(params.projectId));
  }
  if (params.department && params.department !== 'ALL') qs.set('department', params.department);
  if (params.updateType && params.updateType !== 'ALL') qs.set('updateType', params.updateType);
  if (params.taskStatus && params.taskStatus !== 'ALL') qs.set('taskStatus', params.taskStatus);
  if (params.complianceFilter && params.complianceFilter !== 'ALL') {
    qs.set('complianceFilter', params.complianceFilter);
  }
  if (params.search && params.search.trim()) qs.set('search', params.search.trim());
  const res = await authFetch(`${PORTAL_URL}/daily-updates?${qs.toString()}`);
  return handleJson<any>(res, 'Failed to load intern daily task updates');
}

export async function fetchPortalAttendance(params: {
  datePreset?: string;
  startDate?: string;
  endDate?: string;
  internId?: number | string;
  department?: string;
  status?: string;
  accountStatus?: string;
  search?: string;
} = {}): Promise<any[]> {
  const qs = new URLSearchParams();
  qs.set('accountStatus', params.accountStatus?.trim() || 'Active');
  if (params.datePreset) qs.set('datePreset', params.datePreset);
  if (params.startDate) qs.set('startDate', params.startDate);
  if (params.endDate) qs.set('endDate', params.endDate);
  if (params.internId !== undefined && params.internId !== '' && params.internId !== 'ALL') {
    qs.set('internId', String(params.internId));
  }
  if (params.department && params.department !== 'ALL') qs.set('department', params.department);
  if (params.status && params.status !== 'ALL') qs.set('status', params.status);
  if (params.search && params.search.trim()) qs.set('search', params.search.trim());
  const res = await authFetch(`${PORTAL_URL}/attendance?${qs.toString()}`);
  return handleJson<any[]>(res, 'Failed to load intern attendance records');
}

export async function fetchPortalAttendancePercentages(params: {
  startDate?: string;
  endDate?: string;
  joiningToDate?: boolean;
  department?: string;
  internId?: number | string;
  accountStatus?: string;
} = {}): Promise<any[]> {
  const qs = new URLSearchParams();
  qs.set('accountStatus', params.accountStatus?.trim() || 'Active');
  if (params.startDate) qs.set('startDate', params.startDate);
  if (params.endDate) qs.set('endDate', params.endDate);
  if (params.joiningToDate !== undefined) qs.set('joiningToDate', String(params.joiningToDate));
  if (params.department && params.department !== 'ALL') qs.set('department', params.department);
  if (params.internId !== undefined && params.internId !== '' && params.internId !== 'ALL') {
    qs.set('internId', String(params.internId));
  }
  const res = await authFetch(`${PORTAL_URL}/attendance/percentages?${qs.toString()}`);
  return handleJson<any[]>(res, 'Failed to load intern attendance percentages');
}

export async function fetchPortalCalendarMonth(year: number, month: number, department?: string): Promise<any> {
  const qs = buildQuery({ year, month, department });
  const res = await authFetch(`${PORTAL_URL}/calendar/month${qs}`);
  return handleJson<any>(res, 'Failed to load company holiday calendar');
}

export async function fetchPortalReports(params: {
  startDate?: string;
  endDate?: string;
  joiningToDate?: boolean;
  department?: string;
  accountStatus?: string;
} = {}): Promise<CollegeReportRowDTO[]> {
  const qs = new URLSearchParams();
  qs.set('accountStatus', params.accountStatus?.trim() || 'Active');
  if (params.startDate) qs.set('startDate', params.startDate);
  if (params.endDate) qs.set('endDate', params.endDate);
  if (params.joiningToDate !== undefined) qs.set('joiningToDate', String(params.joiningToDate));
  if (params.department && params.department !== 'ALL') qs.set('department', params.department);
  const res = await authFetch(`${PORTAL_URL}/reports?${qs.toString()}`);
  return handleJson<CollegeReportRowDTO[]>(res, 'Failed to load college reports');
}
