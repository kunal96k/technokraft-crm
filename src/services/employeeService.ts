import {
  Employee,
  EmployeeFiltersState,
  DailyAttendanceRecord,
  EmployeeFilterOptions,
  DisciplinaryWarningPayload,
  EmployeeTerminationPayload,
} from '../types/employees';
import { authFetch } from './apiClient';
import { getAllDepartments } from '../utils/customEmployeeFields';
import { fetchRoleOptions } from './roleMasterService';

const API_BASE_URL = (import.meta.env?.VITE_API_BASE_URL as string)?.replace(/\/leads$/, '') || '';
const EMPLOYEES_API_URL = `${API_BASE_URL}/api/employees`;

export interface EmployeeQueryParams {
  search?: string;
  department?: string;
  role?: string;
  accessRole?: string;
  status?: string;
  workStatus?: string;
  crmAccess?: string;
  employmentType?: string;
  manager?: string;
  studentType?: string;
  collegeId?: number;
  page?: number;
  size?: number;
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
}

export interface EmployeesPageResponse {
  content: Employee[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  isBackendConnected: boolean;
}

export interface EmployeeSummaryData {
  total: number;
  active: number;
  presentToday: number;
  currentlyWorking: number;
  onLeave?: number;
  completed?: number;
  inactive: number;
  suspended?: number;
  departmentCounts?: Record<string, number>;
  roleCounts?: Record<string, number>;
  isBackendConnected: boolean;
}

/**
 * Fetch dynamic filter options from backend
 */
export async function fetchEmployeeFilterOptions(): Promise<EmployeeFilterOptions> {
  try {
    const res = await authFetch(`${EMPLOYEES_API_URL}/filter-options`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    }

    const data: EmployeeFilterOptions = await res.json();
    return {
      departments: getAllDepartments(data.departments || []),
      roles: data.roles || [],
      accessRoles: data.accessRoles?.length ? data.accessRoles : ['Super Admin', 'Admin', 'Manager', 'Sales Executive', 'Business Analyst', 'Employee'],
      statuses: data.statuses?.length ? data.statuses : ['Active', 'On Leave', 'Completed', 'Inactive', 'Suspended'],
      workStatuses: data.workStatuses?.length ? data.workStatuses : ['Working', 'Break', 'Logged Out', 'Offline', 'On Leave'],
      employmentTypes: data.employmentTypes?.length ? data.employmentTypes : ['Full Time', 'Part Time', 'Contract', 'Intern'],
      managers: data.managers || [],
      crmAccessOptions: data.crmAccessOptions?.length ? data.crmAccessOptions : ['Enabled', 'Disabled'],
    };
  } catch (error) {
    console.warn('[EmployeeService] Failed to fetch dynamic filter options from backend, using fallbacks:', error);
    return {
      departments: getAllDepartments(),
      roles: [],
      accessRoles: ['Super Admin', 'Admin', 'Manager', 'Sales Executive', 'Business Analyst', 'Employee'],
      statuses: ['Active', 'On Leave', 'Completed', 'Inactive', 'Suspended'],
      workStatuses: ['Working', 'Break', 'Logged Out', 'Offline', 'On Leave'],
      employmentTypes: ['Full Time', 'Part Time', 'Contract', 'Intern'],
      managers: [],
      crmAccessOptions: ['Enabled', 'Disabled'],
    };
  }
}

/**
 * Fetch distinct employee roles/designations dynamically from Role Master database
 */
export async function fetchEmployeeRoles(): Promise<string[]> {
  try {
    const roleOptions = await fetchRoleOptions({ includeInactive: false, limit: 200 });
    if (Array.isArray(roleOptions) && roleOptions.length > 0) {
      return roleOptions.map((r) => r.roleName).filter(Boolean);
    }
  } catch (err) {
    console.warn('[EmployeeService] Failed to fetch /api/roles/options, falling back to /api/employees/roles:', err);
  }

  try {
    const res = await authFetch(`${EMPLOYEES_API_URL}/roles`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data: string[] = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        return data.filter(Boolean);
      }
    }
  } catch (err) {
    console.warn('[EmployeeService] Failed to fetch /roles from server, falling back:', err);
  }

  return [];
}

/**
 * Fetch paginated, filtered, sorted employees from Spring Boot backend
 */
export async function fetchEmployees(params: EmployeeQueryParams = {}): Promise<EmployeesPageResponse> {
  const query = new URLSearchParams();
  if (params.search?.trim()) query.append('search', params.search.trim());
  if (params.department && params.department !== 'all') query.append('department', params.department);
  if (params.role && params.role !== 'all') query.append('role', params.role);
  if (params.accessRole && params.accessRole !== 'all') query.append('accessRole', params.accessRole);
  if (params.status && params.status !== 'all') query.append('status', params.status);
  if (params.workStatus && params.workStatus !== 'all') query.append('workStatus', params.workStatus);
  if (params.crmAccess && params.crmAccess !== 'all') query.append('crmAccess', params.crmAccess);
  if (params.employmentType && params.employmentType !== 'all') query.append('employmentType', params.employmentType);
  if (params.manager && params.manager !== 'all') query.append('manager', params.manager);
  if (params.studentType && params.studentType !== 'all') query.append('studentType', params.studentType);
  if (params.collegeId) query.append('collegeId', String(params.collegeId));
  query.append('page', String(params.page ?? 0));
  query.append('size', String(params.size ?? 25));
  if (params.sortBy) query.append('sortBy', params.sortBy);
  if (params.sortDirection) query.append('sortDirection', params.sortDirection);

  try {
    const res = await authFetch(`${EMPLOYEES_API_URL}?${query.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    }

    const data = await res.json();
    const pageMeta = data.page || data;
    const content: Employee[] = data.content || [];

    return {
      content,
      totalElements: typeof pageMeta.totalElements === 'number' ? pageMeta.totalElements : content.length,
      totalPages: typeof pageMeta.totalPages === 'number' ? pageMeta.totalPages : 1,
      number: typeof pageMeta.number === 'number' ? pageMeta.number : (params.page ?? 0),
      size: typeof pageMeta.size === 'number' ? pageMeta.size : (params.size ?? 25),
      isBackendConnected: true,
    };
  } catch (error) {
    console.error('[EmployeeService] Failed to fetch employees:', error);
    return {
      content: [],
      totalElements: 0,
      totalPages: 1,
      number: params.page ?? 0,
      size: params.size ?? 25,
      isBackendConnected: false,
    };
  }
}

/**
 * Fetch employee summary statistics for summary metric cards
 */
export async function fetchEmployeeSummary(): Promise<EmployeeSummaryData> {
  try {
    const res = await authFetch(`${EMPLOYEES_API_URL}/summary`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    return {
      total: data.total || 0,
      active: data.active || 0,
      presentToday: data.presentToday || 0,
      currentlyWorking: data.currentlyWorking || 0,
      onLeave: data.onLeave || 0,
      completed: data.completed || 0,
      inactive: data.inactive || 0,
      suspended: data.suspended || 0,
      departmentCounts: data.departmentCounts || {},
      roleCounts: data.roleCounts || {},
      isBackendConnected: true,
    };
  } catch (error) {
    console.error('[EmployeeService] Failed to fetch summary:', error);
    return {
      total: 0,
      active: 0,
      presentToday: 0,
      currentlyWorking: 0,
      onLeave: 0,
      completed: 0,
      inactive: 0,
      suspended: 0,
      departmentCounts: {},
      roleCounts: {},
      isBackendConnected: false,
    };
  }
}

/**
 * Fetch single employee by ID
 */
export async function fetchEmployeeById(id: string | number): Promise<Employee | null> {
  const cleanId = String(id).replace(/^emp-/, '');
  try {
    const res = await authFetch(`${EMPLOYEES_API_URL}/${cleanId}`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (error) {
    console.error(`[EmployeeService] Failed to fetch employee ${id}:`, error);
    return null;
  }
}

async function extractErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const text = await res.text();
    try {
      const json = JSON.parse(text);
      if (json.message) return json.message;
      if (json.error) return json.error;
      if (json.detail) return json.detail;
    } catch {
      if (text && text.trim().length > 0 && text.length < 150 && !text.includes('<!DOCTYPE') && !text.includes('<html')) {
        return text.trim();
      }
    }
  } catch {
    // Ignore text reading error
  }

  if (res.status === 401) {
    return 'Authentication required. Please log in again to continue.';
  }
  if (res.status === 403) {
    return 'Permission denied. You do not have administrative access to manage employees.';
  }
  if (res.status === 404) {
    return 'Requested employee record was not found.';
  }
  if (res.status === 409) {
    return 'An employee with this email address or employee code already exists in the system.';
  }
  if (res.status === 400) {
    return 'Invalid employee information. Please check all required fields and try again.';
  }
  if (res.status >= 500) {
    return 'The backend server is currently unavailable or restarting. Please try again in a few moments.';
  }
  return fallback;
}

/**
 * Create a new employee
 */
export async function createEmployee(payload: Partial<Employee>): Promise<Employee | null> {
  try {
    const res = await authFetch(EMPLOYEES_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errMsg = await extractErrorMessage(res, `Failed to create employee (HTTP ${res.status})`);
      throw new Error(errMsg);
    }
    return await res.json();
  } catch (error) {
    console.error('[EmployeeService] Failed to create employee:', error);
    throw error;
  }
}

/**
 * Update an existing employee
 */
export async function updateEmployee(id: string | number, payload: Partial<Employee>): Promise<Employee | null> {
  const cleanId = String(id).replace(/^emp-/, '');
  try {
    const res = await authFetch(`${EMPLOYEES_API_URL}/${cleanId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errMsg = await extractErrorMessage(res, `Failed to update employee (HTTP ${res.status})`);
      throw new Error(errMsg);
    }
    return await res.json();
  } catch (error) {
    console.error(`[EmployeeService] Failed to update employee ${id}:`, error);
    throw error;
  }
}

/**
 * Update employee status (Active, Inactive, On Leave, Suspended)
 */
export async function updateEmployeeStatus(id: string | number, status: string): Promise<Employee | null> {
  const cleanId = String(id).replace(/^emp-/, '');
  try {
    const res = await authFetch(`${EMPLOYEES_API_URL}/${cleanId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ status }),
    });

    if (!res.ok) {
      const errMsg = await extractErrorMessage(res, `Failed to update employee status (HTTP ${res.status})`);
      throw new Error(errMsg);
    }
    return await res.json();
  } catch (error) {
    console.error(`[EmployeeService] Failed to update employee status ${id}:`, error);
    throw error;
  }
}

/**
 * Reset employee login password
 */
export async function resetEmployeePassword(
  id: string | number,
  newPassword: string,
  forcePasswordReset: boolean = true
): Promise<Employee | null> {
  const cleanId = String(id).replace(/^emp-/, '');
  try {
    const res = await authFetch(`${EMPLOYEES_API_URL}/${cleanId}/reset-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ newPassword, forcePasswordReset }),
    });

    if (!res.ok) {
      const errMsg = await extractErrorMessage(res, `Failed to reset password (HTTP ${res.status})`);
      throw new Error(errMsg);
    }
    return await res.json();
  } catch (error) {
    console.error(`[EmployeeService] Failed to reset password for employee ${id}:`, error);
    throw error;
  }
}

/**
 * Toggle account locked status
 */
export async function toggleAccountLock(id: string | number, locked: boolean): Promise<Employee | null> {
  const cleanId = String(id).replace(/^emp-/, '');
  try {
    const res = await authFetch(`${EMPLOYEES_API_URL}/${cleanId}/lock`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ locked }),
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.message || `HTTP ${res.status}`);
    }
    return await res.json();
  } catch (error) {
    console.error(`[EmployeeService] Failed to toggle lock for employee ${id}:`, error);
    throw error;
  }
}

/**
 * Soft-delete an employee
 */
export async function deleteEmployee(id: string | number): Promise<boolean> {
  const cleanId = String(id).replace(/^emp-/, '');
  try {
    const res = await authFetch(`${EMPLOYEES_API_URL}/${cleanId}`, {
      method: 'DELETE',
    });
    return res.ok;
  } catch (error) {
    console.error(`[EmployeeService] Failed to delete employee ${id}:`, error);
    return false;
  }
}

let cachedActiveEmployees: Employee[] = [];

export function getCachedActiveEmployees(): Employee[] {
  return cachedActiveEmployees;
}

export function findCachedEmployee(nameOrEmail?: string | null): Employee | undefined {
  if (!nameOrEmail || !nameOrEmail.trim()) return undefined;
  const q = nameOrEmail.trim().toLowerCase();
  return cachedActiveEmployees.find(
    (e) =>
      (e.name && e.name.toLowerCase() === q) ||
      (e.email && e.email.toLowerCase() === q) ||
      (e.username && e.username.toLowerCase() === q) ||
      (e.firstName && e.lastName && `${e.firstName} ${e.lastName}`.toLowerCase() === q)
  );
}

/**
 * Fetch all active employees from backend master employee list
 */
export async function fetchActiveEmployees(): Promise<Employee[]> {
  try {
    const res = await fetchEmployees({ status: 'Active', size: 1000, sortBy: 'name', sortDirection: 'asc' });
    const list = res.content || [];
    const active = list.filter((e) => e.status === 'Active' && !e.isDeleted);
    cachedActiveEmployees = active;
    return active;
  } catch (error) {
    console.error('[EmployeeService] Failed to fetch active employees:', error);
    return [];
  }
}

/**
 * Generate daily attendance records from real database employees
 */
export const getTodayAttendanceRecords = (sourceEmployees: Employee[] = []): DailyAttendanceRecord[] => {
  return sourceEmployees.map((emp) => {
    let logoutTime = emp.logoutTime || '—';
    let workingMinutes = 0;
    let breakTime = emp.todayBreakTime && emp.todayBreakTime.trim() !== '' ? emp.todayBreakTime : '0m';
    let breakMinutes = 0;
    let session = emp.todayWorkingTime || '0h 00m';

    if (emp.workStatus === 'Working') {
      logoutTime = 'Active (Working)';
    } else if (emp.logoutTime) {
      logoutTime = emp.logoutTime;
    }

    if (emp.todayAttendanceStatus === 'Present' || emp.todayAttendanceStatus === 'Late' || emp.todayAttendanceStatus === 'Early') {
      workingMinutes = emp.todayAttendanceStatus === 'Late' ? 330 : 360;
    } else if (emp.todayAttendanceStatus === 'Half Day') {
      workingMinutes = 180;
    } else {
      workingMinutes = 0;
      session = emp.todayWorkingTime || '0h 00m';
    }

    return {
      id: `att-${emp.id}`,
      employeeId: emp.id,
      employeeCode: emp.employeeCode,
      employeeName: emp.name,
      employeeRole: emp.role,
      department: emp.department,
      avatar: emp.avatar,
      date: new Date().toISOString().split('T')[0],
      loginTime: emp.loginTime || '—',
      logoutTime,
      workingHours: emp.todayWorkingTime || '—',
      workingMinutes,
      breakTime,
      breakMinutes,
      sessionDuration: session,
      status: emp.todayAttendanceStatus || 'Absent',
      currentActivity: emp.currentActivity || '—',
      workStatus: emp.workStatus || 'Offline',
      shiftStartTime: emp.shiftStartTime,
      shiftEndTime: emp.shiftEndTime,
    };
  });
};

/**
 * Send disciplinary warning email (Template 2) to employee & CC list
 */
export async function sendDisciplinaryWarning(
  employeeId: string | number,
  payload?: DisciplinaryWarningPayload
): Promise<{ success: boolean; message: string; monthlyLates: number }> {
  const res = await authFetch(`${EMPLOYEES_API_URL}/${employeeId}/send-warning`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload || {}),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Failed to send warning email: HTTP ${res.status}`);
  }
  return res.json();
}

/**
 * Terminate employee with reason & send official termination notice (Template 3)
 */
export async function terminateEmployee(
  employeeId: string | number,
  payload: EmployeeTerminationPayload
): Promise<{ success: boolean; message: string; id: number; status: string }> {
  const res = await authFetch(`${EMPLOYEES_API_URL}/${employeeId}/terminate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Failed to terminate employee: HTTP ${res.status}`);
  }
  return res.json();
}
