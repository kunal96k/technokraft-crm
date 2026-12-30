import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  User,
  Building,
  ShieldCheck,
  Target,
  Upload,
  CheckCircle2,
  KeyRound,
  Eye,
  EyeOff,
  Sparkles,
  Lock,
  Unlock,
  Loader2,
  AlertCircle,
  Clock,
} from 'lucide-react';
import {
  toInputTime,
  toDisplayTime,
  DEFAULT_SHIFT_START_INPUT,
  DEFAULT_SHIFT_END_INPUT,
  DEFAULT_SHIFT_START,
  DEFAULT_SHIFT_END,
} from '../../utils/shiftUtils';
import {
  Employee,
  DepartmentType,
  EmployeeRole,
  EmploymentType,
  EmployeeStatus,
  CrmAccessRole,
  DEPARTMENTS,
  EMPLOYEE_ROLES,
} from '../../types/employees';
import {
  ACADEMIC_YEAR_OPTIONS,
  WORK_MODE_OPTIONS,
  CollegeOptionDTO,
  StudentAffiliationType,
} from '../../types/college';
import { fetchCollegeOptions } from '../../services/collegeService';
import {
  getAllDepartments,
  getAllRoles,
  saveCustomDepartment,
  saveCustomRole,
  getCustomAccessRoles,
  saveCustomAccessRole,
} from '../../utils/customEmployeeFields';
import { EmployeeSelect } from '../common/EmployeeSelect';
import { CollegeSearchSelect } from '../common/CollegeSearchSelect';
import { isSuperAdminRecord, isSuperiorSuperAdmin, isSystemAdministrator } from '../../utils/securityUtils';
import { useAuth } from '../../context/AuthContext';

export const SIDEBAR_MODULE_OPTIONS = [
  { id: 'dashboard', label: 'CRM Dashboard', desc: 'KPI metrics, live team workload & conversion charts', defaultFor: ['Admin', 'Manager', 'Sales Manager', 'Sales Executive', 'Business Analyst', 'Software Developer', 'DevOps / AWS Cloud Engineer', 'QA / Test Automation Engineer', 'UI/UX Designer', 'Technical Intern', 'Project Manager', 'Tech Lead / Solutions Architect', 'Employee'] },
  { id: 'projects', label: 'Delivery & Projects', desc: 'Project boards, Kanban work item tracking & technical delivery', defaultFor: ['Admin', 'Manager', 'Project Manager', 'Tech Lead / Solutions Architect', 'Software Developer', 'DevOps / AWS Cloud Engineer', 'QA / Test Automation Engineer', 'UI/UX Designer', 'Technical Intern', 'Business Analyst'] },
  { id: 'follow-ups', label: 'Activity & Follow-ups', desc: 'Outbound follow-up schedule, task tracker & client meetings', defaultFor: ['Admin', 'Manager', 'Sales Manager', 'Sales Executive', 'Business Analyst', 'Software Developer', 'DevOps / AWS Cloud Engineer', 'QA / Test Automation Engineer', 'UI/UX Designer', 'Technical Intern', 'Project Manager', 'Tech Lead / Solutions Architect', 'Employee'] },
  { id: 'leads', label: 'Leads Management', desc: 'Full leads directory, lead qualification, manual lead & bulk CSV import', defaultFor: ['Admin', 'Manager', 'Sales Manager', 'Sales Executive', 'Business Analyst'] },
  { id: 'opportunities', label: 'Sales Opportunities', desc: 'Deal pipeline stages, revenue forecasting & commercial proposal quotes', defaultFor: ['Admin', 'Manager', 'Sales Manager', 'Sales Executive', 'Business Analyst', 'Project Manager', 'Tech Lead / Solutions Architect'] },
  { id: 'communication', label: 'Communication Hub', desc: 'Corporate email dispatch, WhatsApp messaging & call logging', defaultFor: ['Admin', 'Manager', 'Sales Manager', 'Sales Executive', 'Project Manager'] },
  { id: 'reports', label: 'Performance & Reports', desc: 'Executive KPI reporting & conversion funnel analytics', defaultFor: ['Admin', 'Manager', 'Sales Manager', 'Project Manager'] },
  { id: 'employees', label: 'Attendance & Company Calendar', desc: 'Attendance logs & holiday calendar (Employee List & Audit Logs require System Administrator role)', defaultFor: ['Admin', 'Manager', 'Sales Manager'] },
  { id: 'colleges', label: 'Colleges & Authorities (System Admin Only)', desc: 'Restricted exclusively to the System Administrator role (manage colleges & college logins)', defaultFor: ['System Administrator'] },
  { id: 'settings', label: 'System Settings (System Admin Only)', desc: 'Restricted exclusively to the System Administrator role (not available to Super Admin)', defaultFor: ['System Administrator'] },
  { id: 'project-budget', label: 'All Projects Amount / Budget', desc: 'Confidential: show ₹ budget badge & contract value in All Projects (Super Admin always has access)', defaultFor: [] },
];

export const getDefaultModulesForRole = (role: string): string[] => {
  const normRole = (role || '').trim().toLowerCase();
  if (
    normRole === 'system administrator' ||
    normRole === 'system admin' ||
    normRole === 'systemadministrator'
  ) {
    return ['dashboard', 'leads', 'communication', 'follow-ups', 'opportunities', 'projects', 'reports', 'employees', 'colleges', 'settings'];
  }
  if (normRole.includes('admin') || normRole.includes('super admin')) {
    return ['dashboard', 'leads', 'communication', 'follow-ups', 'opportunities', 'projects', 'reports', 'employees'];
  }
  if (normRole.includes('project manager')) {
    return ['dashboard', 'projects', 'follow-ups', 'opportunities', 'communication', 'reports'];
  }
  if (normRole.includes('manager') || normRole.includes('sales manager')) {
    return ['dashboard', 'leads', 'communication', 'follow-ups', 'opportunities', 'projects', 'reports', 'employees'];
  }
  if (normRole.includes('analyst')) {
    return ['dashboard', 'leads', 'opportunities', 'projects', 'follow-ups'];
  }
  if (
    normRole.includes('dev') ||
    normRole.includes('developer') ||
    normRole.includes('aws') ||
    normRole.includes('cloud') ||
    normRole.includes('qa') ||
    normRole.includes('tester') ||
    normRole.includes('testing') ||
    normRole.includes('designer') ||
    normRole.includes('ui') ||
    normRole.includes('ux') ||
    normRole.includes('intern') ||
    normRole.includes('architect') ||
    normRole.includes('tech lead')
  ) {
    return ['dashboard', 'projects', 'follow-ups'];
  }
  if (normRole.includes('sales') || normRole.includes('executive')) {
    return ['dashboard', 'leads', 'communication', 'follow-ups', 'opportunities'];
  }
  return ['dashboard', 'projects', 'follow-ups'];
};

interface AddEmployeeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (employee: Partial<Employee>) => void | Promise<void>;
  initialEmployee?: Employee | null;
}

const cleanDateForInput = (d?: string | null): string => {
  if (!d) return '';
  const match = String(d).match(/^\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : '';
};

const getInitialFormValues = (emp?: Employee | null) => {
  if (!emp) {
    return {
      firstName: '',
      lastName: '',
      phone: '+91 ',
      personalEmail: '',
      gender: 'Male' as const,
      dob: '',
      employeeCode: `EMP-00${Math.floor(Math.random() * 80 + 30)}`,
      companyEmail: '',
      department: 'Sales',
      role: 'Sales Executive',
      reportingManager: '',
      employmentType: 'Intern' as EmploymentType,
      studentType: 'INTERNAL' as StudentAffiliationType,
      collegeId: undefined as number | undefined,
      collegeName: 'TechnoKraft Services / Training',
      academicYear: '',
      workMode: 'Onsite',
      joiningDate: new Date().toISOString().split('T')[0],
      internshipEndDate: '',
      status: 'Active' as EmployeeStatus,
      crmAccess: true,
      accessRole: 'Sales Executive' as CrmAccessRole,
      allowedModules: getDefaultModulesForRole('Sales Executive'),
      username: '',
      forcePasswordReset: true,
      isAccountLocked: false,
      monthlyRevenue: 0,
      monthlyLeads: 0,
      monthlyCalls: 0,
      monthlyFollowUps: 0,
      monthlyProposals: 0,
      monthlyWonDeals: 0,
      shiftStartTime: DEFAULT_SHIFT_START_INPUT,
      shiftEndTime: DEFAULT_SHIFT_END_INPUT,
    };
  }

  // Name splitting fallback if firstName/lastName were not stored individually
  let fName = emp.firstName || '';
  let lName = emp.lastName || '';
  if (!fName && !lName && emp.name) {
    const parts = emp.name.trim().split(/\s+/);
    fName = parts[0] || '';
    lName = parts.slice(1).join(' ') || '';
  }

  const cleanDob = cleanDateForInput(emp.dateOfBirth);
  const cleanJoinDate = cleanDateForInput(emp.joiningDate) || new Date().toISOString().split('T')[0];
  const isSuper = isSuperAdminRecord(emp);
  const empAccessRole = isSuper ? ('Super Admin' as CrmAccessRole) : ((emp.accessRole || (emp.role as any) || 'Employee') as CrmAccessRole);

  return {
    firstName: fName,
    lastName: lName,
    phone: emp.phone || '+91 ',
    personalEmail: emp.personalEmail || '',
    gender: (emp.gender || 'Male') as 'Male' | 'Female' | 'Other',
    dob: cleanDob,
    employeeCode: emp.employeeCode || '',
    companyEmail: emp.email || '',
    department: emp.department || (isSuper ? 'Executive Management' : 'Sales'),
    role: emp.role || (isSuper ? 'System Administrator' : 'Sales Executive'),
    reportingManager: emp.reportingManager || '',
    employmentType: (emp.employmentType || 'Intern') as EmploymentType,
    studentType: ((emp.studentType || 'INTERNAL').toUpperCase() === 'EXTERNAL' ? 'EXTERNAL' : 'INTERNAL') as StudentAffiliationType,
    collegeId: emp.collegeId,
    collegeName: emp.collegeName || 'TechnoKraft Services / Training',
    academicYear: emp.academicYear || '',
    workMode: emp.workMode || 'Onsite',
    joiningDate: cleanJoinDate,
    internshipEndDate: cleanDateForInput(emp.internshipEndDate),
    status: (isSuper ? 'Active' : (emp.status || 'Active')) as EmployeeStatus,
    crmAccess: isSuper ? true : (emp.crmAccess ?? true),
    accessRole: empAccessRole,
    allowedModules:
      emp.allowedModules !== undefined && emp.allowedModules !== null && Array.isArray(emp.allowedModules)
        ? emp.allowedModules
        : getDefaultModulesForRole(empAccessRole),
    username: emp.username || (emp.email ? emp.email.split('@')[0] : ''),
    forcePasswordReset: emp.forcePasswordReset ?? false,
    isAccountLocked: emp.isAccountLocked ?? false,
    monthlyRevenue: emp.targets?.monthlyRevenueTarget ?? 0,
    monthlyLeads: emp.targets?.monthlyLeadTarget ?? 0,
    monthlyCalls: emp.targets?.monthlyCallTarget ?? 0,
    monthlyFollowUps: emp.targets?.monthlyFollowUpTarget ?? 0,
    monthlyProposals: emp.targets?.monthlyProposalTarget ?? 0,
    monthlyWonDeals: emp.targets?.monthlyWonDealTarget ?? 0,
    shiftStartTime: toInputTime(emp.shiftStartTime, DEFAULT_SHIFT_START_INPUT),
    shiftEndTime: toInputTime(emp.shiftEndTime, DEFAULT_SHIFT_END_INPUT),
  };
};

export const AddEmployeeModal: React.FC<AddEmployeeModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialEmployee,
}) => {
  const { user } = useAuth();
  const isEditing = !!initialEmployee;
  const isSuperiorCaller = isSuperiorSuperAdmin(user);
  const isSysAdminCaller = isSystemAdministrator(user);
  const isSuperiorTarget = isSuperiorSuperAdmin(initialEmployee);
  const initialValues = useMemo(() => getInitialFormValues(initialEmployee), [initialEmployee]);

  // Form State
  const [firstName, setFirstName] = useState(initialValues.firstName);
  const [lastName, setLastName] = useState(initialValues.lastName);
  const [phone, setPhone] = useState(initialValues.phone);
  const [personalEmail, setPersonalEmail] = useState(initialValues.personalEmail);
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>(initialValues.gender);
  const [dob, setDob] = useState(initialValues.dob);

  // Company Info
  const [employeeCode, setEmployeeCode] = useState(initialValues.employeeCode);
  const [companyEmail, setCompanyEmail] = useState(initialValues.companyEmail);
  const [department, setDepartment] = useState<DepartmentType | string>(initialValues.department);
  const [role, setRole] = useState<EmployeeRole | string>(initialValues.role);
  const [reportingManager, setReportingManager] = useState(initialValues.reportingManager);
  const [employmentType, setEmploymentType] = useState<EmploymentType>(initialValues.employmentType);
  const [studentType, setStudentType] = useState<StudentAffiliationType>(initialValues.studentType);
  const [collegeId, setCollegeId] = useState<number | undefined>(initialValues.collegeId);
  const [collegeName, setCollegeName] = useState<string>(initialValues.collegeName);
  const [academicYear, setAcademicYear] = useState<string>(initialValues.academicYear);
  const [workMode, setWorkMode] = useState<string>(initialValues.workMode);
  const [joiningDate, setJoiningDate] = useState(initialValues.joiningDate);
  const [internshipEndDate, setInternshipEndDate] = useState(initialValues.internshipEndDate);
  const [collegeOptions, setCollegeOptions] = useState<CollegeOptionDTO[]>([]);
  const [status, setStatus] = useState<EmployeeStatus>(initialValues.status);
  const [shiftStartTime, setShiftStartTime] = useState(initialValues.shiftStartTime);
  const [shiftEndTime, setShiftEndTime] = useState(initialValues.shiftEndTime);

  // CRM Access & Credentials
  const [crmAccess, setCrmAccess] = useState(initialValues.crmAccess);
  const [accessRole, setAccessRole] = useState<CrmAccessRole>(initialValues.accessRole);
  const [allowedModules, setAllowedModules] = useState<string[]>(initialValues.allowedModules);
  const [username, setUsername] = useState(initialValues.username);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [forcePasswordReset, setForcePasswordReset] = useState(initialValues.forcePasswordReset);
  const [isAccountLocked, setIsAccountLocked] = useState(initialValues.isAccountLocked);

  // Manual 'Other' input state for Department, Role/Designation, and CRM Access Role
  const [isOtherDepartment, setIsOtherDepartment] = useState(false);
  const [customDepartment, setCustomDepartment] = useState('');
  const [isOtherRole, setIsOtherRole] = useState(false);
  const [customRole, setCustomRole] = useState('');
  const [isOtherAccessRole, setIsOtherAccessRole] = useState(false);
  const [customAccessRole, setCustomAccessRole] = useState('');

  // Target Settings
  const [monthlyRevenue, setMonthlyRevenue] = useState(initialValues.monthlyRevenue);
  const [monthlyLeads, setMonthlyLeads] = useState(initialValues.monthlyLeads);
  const [monthlyCalls, setMonthlyCalls] = useState(initialValues.monthlyCalls);
  const [monthlyFollowUps, setMonthlyFollowUps] = useState(initialValues.monthlyFollowUps);
  const [monthlyProposals, setMonthlyProposals] = useState(initialValues.monthlyProposals);
  const [monthlyWonDeals, setMonthlyWonDeals] = useState(initialValues.monthlyWonDeals);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');
  const [isCompanyEmailManuallyEdited, setIsCompanyEmailManuallyEdited] = useState(false);

  // Synchronize state every time initialEmployee changes or modal is opened
  useEffect(() => {
    if (!isOpen) return;
    const values = getInitialFormValues(initialEmployee);
    setFirstName(values.firstName);
    setLastName(values.lastName);
    setPhone(values.phone);
    setPersonalEmail(values.personalEmail);
    setGender(values.gender);
    setDob(values.dob);
    setEmployeeCode(values.employeeCode);
    setCompanyEmail(values.companyEmail);
    setDepartment(values.department);
    setRole(values.role);
    setReportingManager(values.reportingManager);
    setEmploymentType(values.employmentType);
    setJoiningDate(values.joiningDate);
    setStatus(values.status);
    setShiftStartTime(values.shiftStartTime);
    setShiftEndTime(values.shiftEndTime);
    setCrmAccess(values.crmAccess);
    setAccessRole(values.accessRole);
    setAllowedModules(values.allowedModules);
    setUsername(values.username);
    setPassword('');
    setShowPassword(false);
    setForcePasswordReset(values.forcePasswordReset);
    setIsAccountLocked(values.isAccountLocked);
    setMonthlyRevenue(values.monthlyRevenue);
    setMonthlyLeads(values.monthlyLeads);
    setMonthlyCalls(values.monthlyCalls);
    setMonthlyFollowUps(values.monthlyFollowUps);
    setMonthlyProposals(values.monthlyProposals);
    setMonthlyWonDeals(values.monthlyWonDeals);
    setStudentType(values.studentType);
    setCollegeId(values.collegeId);
    setCollegeName(values.collegeName);
    setAcademicYear(values.academicYear);
    setWorkMode(values.workMode);
    setInternshipEndDate(values.internshipEndDate);
    setIsOtherDepartment(false);
    setCustomDepartment('');
    setIsOtherRole(false);
    setCustomRole('');
    setIsOtherAccessRole(false);
    setCustomAccessRole('');
    setIsCompanyEmailManuallyEdited(false);
    setIsSubmitting(false);
    setServerError('');
  }, [initialEmployee, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    fetchCollegeOptions({ includeInternal: true, limit: 50 }).then((opts) => {
      setCollegeOptions(opts);
      const defaultInternal = opts.find((c) => c.isInternalDefault);
      if (employmentType === 'Intern' && studentType === 'INTERNAL' && !collegeId && defaultInternal) {
        setCollegeId(defaultInternal.id);
        setCollegeName(defaultInternal.collegeName);
      }
    });
  }, [isOpen, employmentType]);

  // Dynamic dropdown options combining defaults + previously saved custom entries + initial employee
  const departmentOptions = useMemo(() => {
    return getAllDepartments([
      department,
      initialEmployee?.department,
    ]);
  }, [department, initialEmployee?.department, isOtherDepartment]);

  const roleOptions = useMemo(() => {
    return getAllRoles([
      role,
      initialEmployee?.role,
    ]);
  }, [role, initialEmployee?.role, isOtherRole]);

  const customAccessRoles = useMemo(() => {
    const list = getCustomAccessRoles();
    if (initialEmployee?.accessRole && !list.includes(initialEmployee.accessRole)) {
      list.push(initialEmployee.accessRole);
    }
    return list;
  }, [initialEmployee?.accessRole, isOtherAccessRole]);

  // Prefill Company Work Email as-is with Personal Email by default
  const handlePersonalEmailChange = (val: string) => {
    setPersonalEmail(val);
    if (!isEditing) {
      const isAutoGeneratedCompanyEmail = companyEmail.endsWith('@technokraftservices.com');
      const isSameAsPrevPersonal = companyEmail === personalEmail;
      if (!isCompanyEmailManuallyEdited || !companyEmail.trim() || isAutoGeneratedCompanyEmail || isSameAsPrevPersonal) {
        setCompanyEmail(val);
      }
    }
  };

  // Auto-generate company email & username if first & last name typed
  const handleNameBlur = () => {
    if (isEditing) return; // Do not overwrite existing employee credentials on blur
    const cleanFirst = firstName.trim().toLowerCase();
    const cleanLast = lastName.trim().toLowerCase();
    if (cleanFirst && cleanLast) {
      // Only default to @technokraftservices.com if no personal email was provided and user hasn't typed a custom email
      if (!companyEmail.trim() && !personalEmail.trim() && !isCompanyEmailManuallyEdited) {
        setCompanyEmail(`${cleanFirst}.${cleanLast}@technokraftservices.com`);
      }
      if (!username) {
        setUsername(`${cleanFirst}.${cleanLast}`);
      }
    }
  };

  const generateRandomPassword = () => {
    const uppercase = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lowercase = 'abcdefghjkmnpqrstuvwxyz';
    const numbers = '23456789';
    const special = '@#$%&*!';
    const all = uppercase + lowercase + numbers + special;

    let pwd = '';
    pwd += uppercase[Math.floor(Math.random() * uppercase.length)];
    pwd += lowercase[Math.floor(Math.random() * lowercase.length)];
    pwd += numbers[Math.floor(Math.random() * numbers.length)];
    pwd += special[Math.floor(Math.random() * special.length)];

    for (let i = 4; i < 10; i++) {
      pwd += all[Math.floor(Math.random() * all.length)];
    }
    const shuffled = pwd.split('').sort(() => 0.5 - Math.random()).join('');
    setPassword(shuffled);
    setShowPassword(true);
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    // Resolve final Department (manual 'Other' or selected)
    let finalDepartment = (department || '').trim();
    if (isOtherDepartment) {
      const cleanCustomDept = customDepartment.trim();
      if (!cleanCustomDept) {
        setServerError('Please enter a custom department name or choose an existing department.');
        return;
      }
      finalDepartment = cleanCustomDept;
      saveCustomDepartment(cleanCustomDept);
    } else if (finalDepartment) {
      saveCustomDepartment(finalDepartment);
    }

    // Resolve final Designation / Role (manual 'Other' or selected)
    let finalRole = (role || '').trim();
    if (isOtherRole) {
      const cleanCustomRole = customRole.trim();
      if (!cleanCustomRole) {
        setServerError('Please enter a custom designation / role name or choose an existing role.');
        return;
      }
      finalRole = cleanCustomRole;
      saveCustomRole(cleanCustomRole);
    } else if (finalRole) {
      saveCustomRole(finalRole);
    }

    // Resolve final Assigned CRM Access Role (manual 'Other' or selected)
    let finalAccessRole = (accessRole || '').trim();
    if (isOtherAccessRole) {
      const cleanCustomAccessRole = customAccessRole.trim();
      if (!cleanCustomAccessRole) {
        setServerError('Please enter a custom CRM access role or choose an existing role.');
        return;
      }
      finalAccessRole = cleanCustomAccessRole;
      saveCustomAccessRole(cleanCustomAccessRole);
    } else if (finalAccessRole) {
      saveCustomAccessRole(finalAccessRole);
    }

    const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
    const initials = `${firstName[0] || ''}${lastName[0] || ''}`.toUpperCase();
    const sysAdminTarget =
      isSuperiorSuperAdmin(initialEmployee) ||
      isSystemAdministrator({ role: finalRole, accessRole: finalAccessRole });
    const sanitizedAllowedModules = sysAdminTarget
      ? allowedModules
      : allowedModules.filter((m) => m !== 'settings' && m !== 'colleges');

    const isIntern = employmentType === 'Intern';

    if (!joiningDate || !joiningDate.trim()) {
      setServerError('Joining Date is mandatory.');
      return;
    }

    const externalColleges = collegeOptions.filter((c) => !c.isInternalDefault);
    if (isIntern && studentType === 'EXTERNAL' && !collegeId && externalColleges.length > 0) {
      setServerError('Please select the external partner college / institute.');
      return;
    }

    const resolvedCollegeId = isIntern
      ? (studentType === 'EXTERNAL'
          ? collegeId
          : (collegeOptions.find((c) => c.isInternalDefault)?.id ?? collegeId))
      : undefined;
    const resolvedCollegeName = isIntern
      ? (studentType === 'EXTERNAL'
          ? (collegeOptions.find((c) => c.id === collegeId)?.collegeName || collegeName)
          : (collegeOptions.find((c) => c.isInternalDefault)?.collegeName || 'TechnoKraft Services / Training'))
      : undefined;

    const employeeData: Partial<Employee> = {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      name: fullName || initialEmployee?.name || 'Employee',
      avatar: initials || initialEmployee?.avatar || 'EM',
      email: companyEmail.trim().toLowerCase(),
      personalEmail: personalEmail.trim(),
      phone: phone.trim(),
      gender,
      dateOfBirth: dob || undefined,
      employeeCode: employeeCode.trim(),
      department: finalDepartment,
      role: finalRole,
      reportingManager: typeof reportingManager === 'string' ? reportingManager : (reportingManager as any)?.target?.value || '',
      employmentType,
      studentType: isIntern ? studentType : undefined,
      collegeId: resolvedCollegeId,
      collegeName: resolvedCollegeName,
      academicYear: isIntern ? (academicYear.trim() || undefined) : undefined,
      workMode: workMode.trim() || undefined,
      joiningDate,
      internshipEndDate: isIntern ? (internshipEndDate || undefined) : undefined,
      status,
      crmAccess,
      accessRole: finalAccessRole as CrmAccessRole,
      allowedModules: sanitizedAllowedModules,
      username: username.trim() || undefined,
      password: password.trim() || undefined,
      forcePasswordReset,
      isAccountLocked,
      shiftStartTime: toDisplayTime(shiftStartTime, DEFAULT_SHIFT_START),
      shiftEndTime: toDisplayTime(shiftEndTime, DEFAULT_SHIFT_END),
      targets: {
        period: 'Monthly',
        monthlyRevenueTarget: Number(monthlyRevenue) || 0,
        monthlyLeadTarget: Number(monthlyLeads) || 0,
        monthlyCallTarget: Number(monthlyCalls) || 0,
        monthlyFollowUpTarget: Number(monthlyFollowUps) || 0,
        monthlyProposalTarget: Number(monthlyProposals) || 0,
        monthlyWonDealTarget: Number(monthlyWonDeals) || 0,
        achievedRevenue: initialEmployee?.targets?.achievedRevenue || 0,
        achievedLeads: initialEmployee?.targets?.achievedLeads || 0,
        achievedCalls: initialEmployee?.targets?.achievedCalls || 0,
        achievedFollowUps: initialEmployee?.targets?.achievedFollowUps || 0,
        achievedProposals: initialEmployee?.targets?.achievedProposals || 0,
        achievedWonDeals: initialEmployee?.targets?.achievedWonDeals || 0,
        revenueAchievementRate: initialEmployee?.targets?.revenueAchievementRate || 0,
        overallStatus: initialEmployee?.targets?.overallStatus || 'On Track',
      },
    };

    if (isSuperiorSuperAdmin(initialEmployee)) {
      employeeData.accessRole = 'Super Admin' as CrmAccessRole;
      if (!employeeData.role) {
        employeeData.role = initialEmployee?.role || 'System Administrator';
      }
    }

    try {
      setIsSubmitting(true);
      setServerError('');
      await onSave(employeeData);
    } catch (err: any) {
      console.error('[AddEmployeeModal] Submit error:', err);
      setServerError(err?.message || 'Failed to save employee profile. Please verify your details.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const effectiveTargetRole = isOtherRole ? customRole : role;
  const effectiveTargetAccessRole = isOtherAccessRole ? customAccessRole : accessRole;
  const isTargetSystemAdministrator =
    isSuperiorTarget ||
    isSystemAdministrator({
      role: effectiveTargetRole,
      accessRole: effectiveTargetAccessRole,
    });

  return (
    <div
      className="fixed inset-0 z-[70] w-screen h-screen bg-white dark:bg-slate-900 flex flex-col overflow-hidden animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'Edit Employee Profile' : 'Add New Employee'}
    >
      <div className="relative w-full h-full bg-white dark:bg-slate-900 flex flex-col overflow-hidden">
        {/* Full-Screen Modal Header */}
        <div className="px-4 sm:px-8 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/90 shrink-0">
          <div className="max-w-7xl mx-auto w-full flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                {isEditing ? 'Edit Employee Profile' : 'Add New Employee'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isEditing
                  ? `Update company information, CRM permissions and monthly targets for ${initialEmployee?.name || (firstName ? `${firstName} ${lastName}`.trim() : 'employee')}`
                  : 'Onboard a new employee to TechnoKraft CRM system and configure initial quotas'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              title="Close"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700 shadow-2xs cursor-pointer transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
              <span>Close</span>
            </button>
          </div>
        </div>

        {/* Modal Body Form */}
        <form id="add-employee-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-4 sm:px-8 py-6">
          <div className="max-w-7xl mx-auto w-full space-y-6">
          {serverError && (
            <div className="p-3.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 rounded-xl flex items-start gap-3 text-rose-700 dark:text-rose-300 text-xs animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 mt-0.5 shrink-0" />
              <div className="flex-1">
                <p className="font-semibold">{isEditing ? 'Profile Update Notice' : 'Registration Notice'}</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-rose-600 dark:text-rose-400">{serverError}</p>
              </div>
              <button
                type="button"
                onClick={() => setServerError('')}
                className="text-rose-400 hover:text-rose-700 dark:hover:text-rose-200 cursor-pointer"
                aria-label="Dismiss error"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Section 1: Personal Information */}
          <div>
            <div className="flex items-center gap-2 pb-2 mb-3 border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              <User className="w-4 h-4 text-purple-600 dark:text-purple-400" />
              <span>1. Personal Information</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  First Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  onBlur={handleNameBlur}
                  placeholder="Enter employee first name"
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Last Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  onBlur={handleNameBlur}
                  placeholder="Enter employee last name"
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Contact Phone <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Enter phone number"
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Personal Email (Optional)
                </label>
                <input
                  type="email"
                  value={personalEmail}
                  onChange={(e) => handlePersonalEmailChange(e.target.value)}
                  onBlur={() => {
                    if (!isEditing && !isCompanyEmailManuallyEdited && personalEmail.trim()) {
                      setCompanyEmail(personalEmail.trim());
                    }
                  }}
                  placeholder="Enter personal email address"
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none"
                />
                <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                  Prefills automatically as Company Work Email
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Date of Birth
                </label>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Gender
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as any)}
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 2: Company Information */}
          <div>
            <div className="flex items-center gap-2 pb-2 mb-3 border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              <Building className="w-4 h-4 text-purple-600 dark:text-purple-400" />
              <span>2. Company & Organizational Data</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Employee ID Code <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={employeeCode}
                  onChange={(e) => setEmployeeCode(e.target.value)}
                  placeholder="Enter employee code"
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Company Work Email <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={companyEmail}
                  onChange={(e) => {
                    setIsCompanyEmailManuallyEdited(true);
                    setCompanyEmail(e.target.value);
                  }}
                  placeholder="Enter company email"
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Department <span className="text-rose-500">*</span>
                </label>
                <select
                  value={isOtherDepartment ? '__OTHER__' : department}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__OTHER__') {
                      setIsOtherDepartment(true);
                    } else {
                      setIsOtherDepartment(false);
                      setDepartment(val);
                    }
                  }}
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none"
                >
                  {departmentOptions.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                  <option value="__OTHER__">+ Other (Enter manually)...</option>
                </select>

                {isOtherDepartment && (
                  <div className="mt-2 animate-in fade-in duration-150">
                    <input
                      type="text"
                      required
                      value={customDepartment}
                      onChange={(e) => setCustomDepartment(e.target.value)}
                      placeholder="Enter custom department name..."
                      className="w-full text-xs rounded-xl border border-purple-300 dark:border-purple-600 bg-purple-50/20 dark:bg-slate-800/80 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none font-medium"
                      autoFocus
                    />
                    <div className="flex items-center justify-between mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>Saved for future selection</span>
                      <button
                        type="button"
                        onClick={() => {
                          setIsOtherDepartment(false);
                          setCustomDepartment('');
                        }}
                        className="text-purple-600 dark:text-purple-400 hover:underline cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Designation / Role <span className="text-rose-500">*</span>
                </label>
                <select
                  value={isOtherRole ? '__OTHER__' : role}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__OTHER__') {
                      setIsOtherRole(true);
                    } else {
                      setIsOtherRole(false);
                      setRole(val);
                    }
                  }}
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none"
                >
                  {roleOptions.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                  <option value="__OTHER__">+ Other (Enter manually)...</option>
                </select>

                {isOtherRole && (
                  <div className="mt-2 animate-in fade-in duration-150">
                    <input
                      type="text"
                      required
                      value={customRole}
                      onChange={(e) => setCustomRole(e.target.value)}
                      placeholder="Enter custom designation / role name..."
                      className="w-full text-xs rounded-xl border border-purple-300 dark:border-purple-600 bg-purple-50/20 dark:bg-slate-800/80 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none font-medium"
                      autoFocus
                    />
                    <div className="flex items-center justify-between mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>Saved for future selection</span>
                      <button
                        type="button"
                        onClick={() => {
                          setIsOtherRole(false);
                          setCustomRole('');
                        }}
                        className="text-purple-600 dark:text-purple-400 hover:underline cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Reporting Manager
                </label>
                <EmployeeSelect
                  value={reportingManager}
                  onChange={(e: any) => setReportingManager(typeof e === 'string' ? e : e?.target?.value || '')}
                  valueField="name"
                  placeholder="Select Reporting Manager"
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Employment Type
                </label>
                <select
                  value={employmentType}
                  onChange={(e) => {
                    const nextType = e.target.value as EmploymentType;
                    setEmploymentType(nextType);
                    if (nextType !== 'Intern') {
                      setAcademicYear('');
                      setInternshipEndDate('');
                    }
                  }}
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none"
                >
                  <option value="Intern">Intern</option>
                  <option value="Full Time">Full Time</option>
                  <option value="Part Time">Part Time</option>
                  <option value="Contract">Contract</option>
                </select>
              </div>

              {employmentType === 'Intern' && (
                <>
                  {/* Affiliation: Internal vs External */}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Affiliation Category <span className="text-rose-500">*</span>
                    </label>
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                      <button
                        type="button"
                        onClick={() => {
                          setStudentType('INTERNAL');
                          const internalOpt = collegeOptions.find((c) => c.isInternalDefault);
                          setCollegeId(internalOpt?.id);
                          setCollegeName(internalOpt?.collegeName || 'TechnoKraft Services / Training');
                        }}
                        className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                          studentType === 'INTERNAL'
                            ? 'bg-white dark:bg-slate-900 text-[#5B4DB7] dark:text-purple-300 shadow-2xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        Internal
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setStudentType('EXTERNAL');
                          if (collegeId && collegeOptions.find((c) => c.id === collegeId)?.isInternalDefault) {
                            setCollegeId(undefined);
                            setCollegeName('');
                          }
                        }}
                        className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                          studentType === 'EXTERNAL'
                            ? 'bg-white dark:bg-slate-900 text-[#5B4DB7] dark:text-purple-300 shadow-2xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        External
                      </button>
                    </div>
                  </div>

                  {/* Institute / College Selector */}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      {studentType === 'EXTERNAL' ? 'Partner College / Institute' : 'Training Institute'}{' '}
                      <span className="text-rose-500">*</span>
                    </label>
                    {studentType === 'INTERNAL' ? (
                      <input
                        type="text"
                        readOnly
                        value={collegeOptions.find((c) => c.isInternalDefault)?.collegeName || collegeName || 'TechnoKraft Services / Training'}
                        className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-slate-700 dark:text-slate-200 font-medium cursor-not-allowed"
                      />
                    ) : (
                      <CollegeSearchSelect
                        value={collegeId ?? ''}
                        includeInternal={false}
                        required
                        allowClear={false}
                        initialLabel={collegeName}
                        placeholder="Search partner college by name, code, or city..."
                        onChange={(pickedId, opt) => {
                          setCollegeId(pickedId);
                          setCollegeName(opt?.collegeName || '');
                        }}
                      />
                    )}
                  </div>

                  {/* Academic Year (Optional) */}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Year <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <select
                      value={academicYear}
                      onChange={(e) => setAcademicYear(e.target.value)}
                      className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none"
                    >
                      <option value="">Select Year (Optional)</option>
                      {ACADEMIC_YEAR_OPTIONS.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              {/* Work Mode */}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Work Mode
                </label>
                <select
                  value={workMode}
                  onChange={(e) => setWorkMode(e.target.value)}
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none"
                >
                  {WORK_MODE_OPTIONS.map((wm) => (
                    <option key={wm} value={wm}>
                      {wm}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Joining Date <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={joiningDate}
                  onChange={(e) => setJoiningDate(e.target.value)}
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none"
                />
              </div>

              {employmentType === 'Intern' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Internship End Date <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="date"
                    value={internshipEndDate}
                    onChange={(e) => setInternshipEndDate(e.target.value)}
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Account Status
                </label>
                <select
                  value={status}
                  onChange={(e) => {
                    const newStatus = e.target.value as EmployeeStatus;
                    setStatus(newStatus);
                    if (newStatus === 'Inactive' || newStatus === 'Suspended' || newStatus === 'Completed') {
                      setCrmAccess(false);
                    } else if (newStatus === 'Active') {
                      setCrmAccess(true);
                    }
                  }}
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none"
                >
                  <option value="Active">Active</option>
                  <option value="On Leave">On Leave</option>
                  <option value="Completed">Completed</option>
                  <option value="Inactive">Inactive</option>
                  <option value="Suspended">Suspended</option>
                </select>
              </div>

              {/* Work Shift Schedule (Default: 10:00 AM – 04:00 PM) */}
              <div className="col-span-full pt-3 mt-1 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between mb-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                    <Clock className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                    <span>Work Shift Schedule & Attendance Rules</span>
                  </div>
                  <span className="text-[11px] font-medium text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 px-2 py-0.5 rounded-md border border-purple-200/60 dark:border-purple-800/60">
                    Default: 10:00 AM – 04:00 PM (15m Grace)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Shift Start Time <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="time"
                      required
                      value={shiftStartTime}
                      onChange={(e) => setShiftStartTime(e.target.value)}
                      className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none font-mono"
                    />
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                      Punch-in after +15 min grace period will be marked <strong className="text-amber-600 dark:text-amber-400">Late</strong>. Before shift is marked <strong className="text-teal-600 dark:text-teal-400">Early</strong>.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Shift End Time <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="time"
                      required
                      value={shiftEndTime}
                      onChange={(e) => setShiftEndTime(e.target.value)}
                      className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none font-mono"
                    />
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                      Working less than full shift duration will be calculated as <strong className="text-indigo-600 dark:text-indigo-400">Half Day</strong> or <strong className="text-rose-600 dark:text-rose-400">Absent</strong>.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: CRM Access & Login Credentials */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4 text-purple-600 dark:text-purple-400" />
              <span>3. CRM Access & Login Credentials</span>
            </div>

            {/* CRM Access Toggle & Role */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-semibold text-slate-900 dark:text-white block">
                  Enable TechnoKraft CRM System Access
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Allow employee to log in, handle leads, execute follow-ups and register calls.
                </span>
              </div>

              <div className="flex items-center gap-3">
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={crmAccess}
                    onChange={(e) => setCrmAccess(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
                </label>
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {crmAccess ? 'Access Enabled' : 'Disabled'}
                </span>
              </div>
            </div>

            {crmAccess && (
              <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Assigned CRM Access Role <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={isOtherAccessRole ? '__OTHER__' : accessRole}
                    disabled={isSuperiorTarget}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '__OTHER__') {
                        setIsOtherAccessRole(true);
                      } else {
                        setIsOtherAccessRole(false);
                        const newRole = val as CrmAccessRole;
                        setAccessRole(newRole);
                        // Only auto-apply default modules for new employees.
                        // When editing, keep existing custom selections — user can
                        // click "Role Default" to reset to the new role's defaults.
                        if (!isEditing) {
                          setAllowedModules(getDefaultModulesForRole(newRole));
                        }
                      }
                    }}
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {isSuperiorTarget ? (
                      <option value="Super Admin">Super Admin (Primary Superior Role)</option>
                    ) : (
                      <>
                        <optgroup label="Management & Administration">
                          {(isSuperiorCaller || isSysAdminCaller) && (
                            <option value="System Administrator">System Administrator (Employee List, Audit Logs &amp; Settings)</option>
                          )}
                          {isSuperiorCaller && (
                            <option value="Super Admin">Super Admin</option>
                          )}
                          <option value="Admin">Admin (Management Access)</option>
                          <option value="Manager">Manager (General / Operations)</option>
                          <option value="Sales Manager">Sales Manager</option>
                          <option value="Project Manager">Project Manager / Delivery Lead</option>
                        </optgroup>
                        <optgroup label="Software Engineering & Cloud">
                          <option value="Software Developer">Software Developer (Full Stack / Frontend / Backend)</option>
                          <option value="DevOps / AWS Cloud Engineer">DevOps / AWS Cloud Engineer</option>
                          <option value="Tech Lead / Solutions Architect">Tech Lead / Solutions Architect</option>
                          <option value="QA / Test Automation Engineer">QA / Test Automation Engineer</option>
                          <option value="UI/UX Designer">UI/UX Designer</option>
                          <option value="Technical Intern">Technical Intern (Developer / QA / DevOps)</option>
                        </optgroup>
                        <optgroup label="Sales & Business Analysis">
                          <option value="Sales Executive">Sales Executive</option>
                          <option value="Business Analyst">Business Analyst</option>
                          <option value="Employee">Employee (Standard Access)</option>
                        </optgroup>
                        {customAccessRoles.filter(
                          (cr) =>
                            ![
                              'System Administrator', 'Super Admin', 'Admin', 'Manager', 'Sales Manager', 'Project Manager',
                              'Software Developer', 'DevOps / AWS Cloud Engineer', 'Tech Lead / Solutions Architect',
                              'QA / Test Automation Engineer', 'UI/UX Designer', 'Technical Intern',
                              'Sales Executive', 'Business Analyst', 'Employee'
                            ].includes(cr)
                        ).length > 0 && (
                            <optgroup label="Custom Access Roles">
                              {customAccessRoles
                                .filter(
                                  (cr) =>
                                    ![
                                      'System Administrator', 'Super Admin', 'Admin', 'Manager', 'Sales Manager', 'Project Manager',
                                      'Software Developer', 'DevOps / AWS Cloud Engineer', 'Tech Lead / Solutions Architect',
                                      'QA / Test Automation Engineer', 'UI/UX Designer', 'Technical Intern',
                                      'Sales Executive', 'Business Analyst', 'Employee'
                                    ].includes(cr)
                                )
                                .map((cr) => (
                                  <option key={cr} value={cr}>
                                    {cr}
                                  </option>
                                ))}
                            </optgroup>
                          )}
                        <option value="__OTHER__">+ Other (Enter manually)...</option>
                      </>
                    )}
                  </select>

                  {isOtherAccessRole && !isSuperiorTarget && (
                    <div className="mt-2 animate-in fade-in duration-150">
                      <input
                        type="text"
                        required
                        value={customAccessRole}
                        onChange={(e) => setCustomAccessRole(e.target.value)}
                        placeholder="Enter custom CRM access role..."
                        className="w-full text-xs rounded-xl border border-purple-300 dark:border-purple-600 bg-purple-50/20 dark:bg-slate-800/80 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none font-medium"
                        autoFocus
                      />
                      <div className="flex items-center justify-between mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>Saved for future selection</span>
                        <button
                          type="button"
                          onClick={() => {
                            setIsOtherAccessRole(false);
                            setCustomAccessRole('');
                          }}
                          className="text-purple-600 dark:text-purple-400 hover:underline cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Login Username
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter login username"
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none font-mono"
                  />
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5 block">
                    Auto-generated from name if left empty
                  </span>
                </div>

                {/* Password field */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      {isEditing ? 'Change Login Password (Optional)' : 'Initial Password (Optional)'}
                    </label>
                    <button
                      type="button"
                      onClick={generateRandomPassword}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-purple-600 dark:text-purple-400 hover:underline"
                    >
                      <Sparkles className="w-3 h-3" />
                      Generate Random
                    </button>
                  </div>

                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={isEditing ? 'Leave blank to retain existing password, or enter new password' : 'Enter initial password or click Generate Random...'}
                      className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-3 pr-10 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                {/* Sidebar Navigation Link Access Configuration */}
                <div className="sm:col-span-2 lg:col-span-3 pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <label className="text-xs font-semibold text-slate-900 dark:text-white">
                          Sidebar Navigation Link Access
                        </label>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300">
                          {allowedModules.length} of {SIDEBAR_MODULE_OPTIONS.length} Enabled
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Choose exactly which sidebar navigation links and modules this employee has access to
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 self-start sm:self-auto">
                      <button
                        type="button"
                        onClick={() =>
                          setAllowedModules(
                            SIDEBAR_MODULE_OPTIONS.filter(
                              (m) => m.id !== 'project-budget' && ((m.id !== 'settings' && m.id !== 'colleges') || isTargetSystemAdministrator)
                            ).map((m) => m.id)
                          )
                        }
                        className="px-2 py-1 text-[10.5px] font-medium rounded-md bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 hover:bg-purple-100 transition-colors cursor-pointer"
                      >
                        All Links
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setAllowedModules(
                            getDefaultModulesForRole(
                              isTargetSystemAdministrator ? 'System Administrator' : effectiveTargetAccessRole
                            )
                          )
                        }
                        className="px-2 py-1 text-[10.5px] font-medium rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 transition-colors cursor-pointer"
                      >
                        Role Default
                      </button>
                      <button
                        type="button"
                        onClick={() => setAllowedModules([])}
                        className="px-2 py-1 text-[10.5px] font-medium rounded-md bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 transition-colors cursor-pointer"
                      >
                        Revoke All
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
                    {SIDEBAR_MODULE_OPTIONS.map((mod) => {
                      const isLockedSystemAdminOnly = (mod.id === 'settings' || mod.id === 'colleges') && !isTargetSystemAdministrator;
                      const isChecked = !isLockedSystemAdminOnly && allowedModules.includes(mod.id);
                      return (
                        <div
                          key={mod.id}
                          onClick={() => {
                            if (isLockedSystemAdminOnly) return;
                            setAllowedModules((prev) =>
                              prev.includes(mod.id) ? prev.filter((id) => id !== mod.id) : [...prev, mod.id]
                            );
                          }}
                          title={isLockedSystemAdminOnly ? `${mod.label} is strictly restricted to System Administrator role only` : undefined}
                          className={`p-2.5 rounded-xl border transition-all flex items-start gap-2.5 select-none ${isLockedSystemAdminOnly
                              ? 'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 opacity-55 cursor-not-allowed'
                              : isChecked
                                ? 'bg-purple-50/60 dark:bg-purple-950/30 border-purple-300 dark:border-purple-800 cursor-pointer'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 opacity-65 hover:opacity-100 cursor-pointer'
                            }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            disabled={isLockedSystemAdminOnly}
                            onChange={() => { }}
                            className="mt-0.5 rounded border-slate-300 dark:border-slate-600 text-purple-600 focus:ring-purple-500 cursor-pointer pointer-events-none"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                                {mod.label}
                              </span>
                              <span
                                className={`text-[10px] font-semibold px-1.5 py-0.2 rounded shrink-0 ${isLockedSystemAdminOnly
                                    ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300'
                                    : isChecked
                                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                                  }`}
                              >
                                {isLockedSystemAdminOnly ? 'SysAdmin Only' : isChecked ? 'Has Access' : 'No Access'}
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                              {mod.desc}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Additional Access Flags */}
                <div className="sm:col-span-2 lg:col-span-3 pt-2 border-t border-slate-200/60 dark:border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={forcePasswordReset}
                      onChange={(e) => setForcePasswordReset(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 dark:border-slate-600 text-purple-600 focus:ring-purple-500"
                    />
                    <div>
                      <span className="text-xs font-medium text-slate-800 dark:text-slate-200 block">
                        Require password reset on next login
                      </span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400">
                        Employee will set their permanent password on first sign in
                      </span>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isAccountLocked}
                      onChange={(e) => setIsAccountLocked(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 dark:border-slate-600 text-rose-600 focus:ring-rose-500"
                    />
                    <div>
                      <span className="text-xs font-medium text-slate-800 dark:text-slate-200 block">
                        Lock user account
                      </span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400">
                        Temporarily prevents login without deleting the profile
                      </span>
                    </div>
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* Section 4: Configurable Monthly Targets */}
          <div>
            <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                <Target className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                <span>4. Monthly Target Benchmarks</span>
              </div>
              <span className="text-[11px] text-purple-600 dark:text-purple-400">
                Period: Monthly Quotas
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Monthly Revenue Quota (₹)
                </label>
                <input
                  type="number"
                  value={monthlyRevenue}
                  onChange={(e) => setMonthlyRevenue(Number(e.target.value))}
                  placeholder="0.00"
                  step="500"
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Leads Target (Count)
                </label>
                <input
                  type="number"
                  value={monthlyLeads}
                  onChange={(e) => setMonthlyLeads(Number(e.target.value))}
                  placeholder="Enter lead target count (e.g. 40)"
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Outbound Calls Target
                </label>
                <input
                  type="number"
                  value={monthlyCalls}
                  onChange={(e) => setMonthlyCalls(Number(e.target.value))}
                  placeholder="Enter call target count (e.g. 80)"
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Follow-ups Target
                </label>
                <input
                  type="number"
                  value={monthlyFollowUps}
                  onChange={(e) => setMonthlyFollowUps(Number(e.target.value))}
                  placeholder="Enter follow-up target count (e.g. 35)"
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Proposals Target
                </label>
                <input
                  type="number"
                  value={monthlyProposals}
                  onChange={(e) => setMonthlyProposals(Number(e.target.value))}
                  placeholder="Enter proposal target count (e.g. 6)"
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Won Deals Target
                </label>
                <input
                  type="number"
                  value={monthlyWonDeals}
                  onChange={(e) => setMonthlyWonDeals(Number(e.target.value))}
                  placeholder="Enter won deals target count (e.g. 3)"
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none font-mono"
                />
              </div>
            </div>
          </div>
          </div>
        </form>

        {/* Fixed Pinned Bottom Actions */}
        <div className="px-4 sm:px-8 py-3.5 border-t border-slate-200 dark:border-slate-800 shrink-0 bg-slate-50/90 dark:bg-slate-900/95 backdrop-blur-xs">
          <div className="max-w-7xl mx-auto w-full flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-h-[42px] cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="submit"
            form="add-employee-form"
            disabled={isSubmitting}
            className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold shadow-sm hover:shadow transition-all min-h-[42px] flex items-center gap-1.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>{isEditing ? 'Save Employee Changes' : 'Create Employee Profile'}</span>
              </>
            )}
          </button>
          </div>
        </div>
      </div>
    </div>
  );
};
