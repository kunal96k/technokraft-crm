export type StudentAffiliationType = 'INTERNAL' | 'EXTERNAL';

export type AcademicYearOption =
  | '1st Year'
  | '2nd Year'
  | '3rd Year'
  | '4th Year'
  | 'Passout/Completed';

export type WorkModeOption = 'Onsite' | 'Hybrid' | 'Remote';

export type CollegeType =
  | 'INTERNAL'
  | 'ENGINEERING'
  | 'POLYTECHNIC'
  | 'DEGREE'
  | 'UNIVERSITY'
  | 'OTHER';

export const ACADEMIC_YEAR_OPTIONS: AcademicYearOption[] = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  'Passout/Completed',
];

export const WORK_MODE_OPTIONS: WorkModeOption[] = ['Onsite', 'Hybrid', 'Remote'];

export const COLLEGE_TYPE_OPTIONS: { value: CollegeType; label: string }[] = [
  { value: 'ENGINEERING', label: 'Engineering College' },
  { value: 'POLYTECHNIC', label: 'Polytechnic Institute' },
  { value: 'DEGREE', label: 'Degree / Science / Commerce College' },
  { value: 'UNIVERSITY', label: 'University' },
  { value: 'OTHER', label: 'Other Institute' },
  { value: 'INTERNAL', label: 'Internal (TechnoKraft)' },
];

export const COLLEGE_USER_DESIGNATIONS = [
  'Principal',
  'HOD',
  'Training & Placement Coordinator',
  'Faculty Head',
  'CR',
  'Monitor',
  'Other',
] as const;

export const COLLEGE_SIDEBAR_MODULE_OPTIONS = [
  {
    id: 'college-dashboard',
    label: 'College Dashboard',
    desc: 'Overview cards, summary charts & intern progress',
  },
  {
    id: 'college-interns',
    label: 'Interns',
    desc: 'Intern list, academic details & full intern profiles',
  },
  {
    id: 'college-kanban',
    label: 'Kanban Board',
    desc: 'Project task board & intern task details',
  },
  {
    id: 'college-daily-updates',
    label: 'Daily Task Updates',
    desc: 'Daily work logs, update status & PDF report export',
  },
  {
    id: 'college-attendance',
    label: 'Attendance & Calendar',
    desc: 'Daily attendance logs, percentages & holiday calendar',
  },
  {
    id: 'college-reports',
    label: 'Intern Reports',
    desc: 'Download Excel, PDF & CSV intern reports',
  },
] as const;

export function getDefaultCollegeModulesForDesignation(designation?: string): string[] {
  const d = (designation || '').trim().toLowerCase();
  if (d === 'cr' || d === 'monitor') {
    return ['college-dashboard', 'college-interns', 'college-daily-updates', 'college-attendance'];
  }
  return COLLEGE_SIDEBAR_MODULE_OPTIONS.map((m) => m.id);
}

const COLLEGE_CODE_STOP_WORDS = new Set([
  'OF',
  'THE',
  'AND',
  'FOR',
  'IN',
  'AT',
  'TO',
  'BY',
  'ON',
  'A',
  'AN',
]);
const SAFE_COLLEGE_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function buildCollegeCodePrefix(collegeName: string): string {
  const trimmed = (collegeName || '').trim().toUpperCase();
  if (!trimmed) return 'CLG';
  const words = trimmed
    .replace(/[^A-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const initials = words
    .filter((w) => !COLLEGE_CODE_STOP_WORDS.has(w))
    .map((w) => w.charAt(0))
    .join('');
  if (initials.length >= 3) {
    return initials.slice(0, 5);
  }
  const compact = trimmed.replace(/[^A-Z0-9]/g, '');
  if (compact.length >= 4) {
    return compact.slice(0, 4);
  }
  return compact || 'CLG';
}

function randomSafeCollegeSuffix(length: number): string {
  const cryptoObj = typeof globalThis !== 'undefined' ? (globalThis as { crypto?: Crypto }).crypto : undefined;
  let result = '';
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const arr = new Uint32Array(length);
    cryptoObj.getRandomValues(arr);
    for (let i = 0; i < length; i++) {
      result += SAFE_COLLEGE_CODE_CHARS.charAt(arr[i] % SAFE_COLLEGE_CODE_CHARS.length);
    }
    return result;
  }
  for (let i = 0; i < length; i++) {
    result += SAFE_COLLEGE_CODE_CHARS.charAt(Math.floor(Math.random() * SAFE_COLLEGE_CODE_CHARS.length));
  }
  return result;
}

/**
 * Auto-generates a unique Short College Code independent of backend database IDs,
 * checking against any already known college codes to avoid duplicate collisions.
 */
export function generateAutoCollegeCode(collegeName: string, existingCodes: string[] = []): string {
  const prefix = buildCollegeCodePrefix(collegeName);
  const used = new Set(existingCodes.map((c) => (c || '').trim().toUpperCase()).filter(Boolean));
  for (let attempt = 0; attempt < 200; attempt++) {
    const candidate = `${prefix}-${randomSafeCollegeSuffix(4)}`;
    if (!used.has(candidate)) {
      return candidate;
    }
  }
  let candidate = `${prefix}-${randomSafeCollegeSuffix(6)}`;
  while (used.has(candidate)) {
    candidate = `${prefix}-${randomSafeCollegeSuffix(6)}`;
  }
  return candidate;
}

export interface CollegeDTO {
  id: number;
  collegeCodeId: string;
  collegeCode: string;
  collegeName: string;
  collegeType: CollegeType | string;
  city?: string;
  state?: string;
  address?: string;
  website?: string;
  establishedYear?: number;
  primaryContactName?: string;
  primaryContactDesignation?: string;
  contactEmail?: string;
  contactPhone?: string;
  isInternalDefault?: boolean;
  status: 'Active' | 'Inactive' | string;
  usersCount?: number;
  onlineUsersCount?: number;
  mappedInternsCount?: number;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CollegeOptionDTO {
  id: number;
  collegeCodeId: string;
  collegeCode: string;
  collegeName: string;
  collegeType: string;
  city?: string;
  isInternalDefault?: boolean;
}

export interface CollegeSummaryDTO {
  totalColleges: number;
  activeColleges: number;
  inactiveColleges: number;
  totalCollegeUsers: number;
  onlineCollegeUsers: number;
  lockedCollegeUsers: number;
  mappedExternalInterns: number;
  internalInterns: number;
}

export interface PaginatedResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
  first: boolean;
  last: boolean;
}

export interface CollegeRequestPayload {
  collegeName: string;
  collegeCode: string;
  autoGenerateCode?: boolean;
  collegeType?: string;
  city?: string;
  state?: string;
  address?: string;
  website?: string;
  establishedYear?: number | null;
  primaryContactName?: string;
  primaryContactDesignation?: string;
  contactEmail?: string;
  contactPhone?: string;
  status?: string;
}

export interface CollegeUserDTO {
  id: number;
  userCode: string;
  collegeId: number;
  collegeName: string;
  collegeCode: string;
  collegeStatus: string;
  fullName: string;
  email: string;
  phone?: string;
  designation: string;
  departmentScope?: string;
  username: string;
  isPasswordSet: boolean;
  forcePasswordReset: boolean;
  loginEnabled: boolean;
  isAccountLocked: boolean;
  status: string;
  workStatus: 'Online' | 'Logged Out' | string;
  lastLoginAt?: string;
  lastLogoutAt?: string;
  lastActivityAt?: string;
  lastLoginIp?: string;
  allowedModules?: string[];
  createdBy?: string;
  createdAt?: string;
}

export interface CollegeUserRequestPayload {
  fullName: string;
  email: string;
  phone?: string;
  designation: string;
  departmentScope?: string;
  username: string;
  password?: string;
  forcePasswordReset?: boolean;
  loginEnabled?: boolean;
  isAccountLocked?: boolean;
  status?: string;
  allowedModules?: string[];
}

export interface CollegeInternDTO {
  id: number;
  employeeCode: string;
  name: string;
  email?: string;
  phone?: string;
  avatar?: string;
  department?: string;
  academicYear?: string;
  role?: string;
  employmentType?: string;
  studentType?: string;
  workMode?: string;
  collegeId?: number;
  collegeName?: string;
  collegeCode?: string;
  reportingManager?: string;
  status: string;
  workStatus?: string;
  joiningDate?: string;
  internshipEndDate?: string;
  shiftStartTime?: string;
  shiftEndTime?: string;
  todayAttendanceStatus?: string;
  todayWorkingTime?: string;
  todayBreakTime?: string;
  presentOnlyPercentage?: number;
  presentPlusLeavePercentage?: number;
  presentPlusLeavePlusLatePercentage?: number;
  totalTasks: number;
  completedTasks: number;
  progressPercentage: number;
  remainingDays?: number | null;
}

export interface CollegeDashboardDTO {
  collegeId: number;
  collegeName: string;
  collegeCode: string;
  collegeType: string;
  city?: string;
  state?: string;
  totalInterns: number;
  activeInterns: number;
  presentToday: number;
  workingNow: number;
  updatedTodayCount: number;
  totalTasks: number;
  completedTasks: number;
  averageAttendancePercentage: number;
  internsByDepartment: Record<string, number>;
  internsByYear: Record<string, number>;
  internsByWorkMode: Record<string, number>;
  internsByStatus: Record<string, number>;
  availableDepartments?: string[];
  availableYears?: string[];
  availableWorkModes?: string[];
  allCollegeInternsCount?: number;
  appliedStatus?: string;
  recentUpdates: any[];
  topInterns: CollegeInternDTO[];
}

export interface CollegeKanbanProjectDTO {
  id: number;
  projectCode: string;
  name: string;
  status: string;
  serviceType?: string;
  startDate?: string;
  targetDate?: string;
  totalInternTasks: number;
  completedInternTasks: number;
}

export interface CollegeKanbanBoardDTO {
  projects: CollegeKanbanProjectDTO[];
  tasks: any[];
  interns: CollegeInternDTO[];
}

export interface CollegeReportRowDTO {
  internId: number;
  employeeCode: string;
  name: string;
  email?: string;
  phone?: string;
  department?: string;
  academicYear?: string;
  role?: string;
  workMode?: string;
  joiningDate?: string;
  internshipEndDate?: string;
  status: string;
  workingDays: number;
  presentDays: number;
  halfDayDays: number;
  lateDays: number;
  leaveDays: number;
  absentDays: number;
  presentOnlyPercentage: number;
  presentPlusLeavePercentage: number;
  presentPlusLeavePlusLatePercentage: number;
  totalTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  dailyUpdatesCount: number;
  totalHoursLogged: number;
}
