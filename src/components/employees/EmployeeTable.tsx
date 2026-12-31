import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  MoreVertical,
  Eye,
  Edit2,
  TrendingUp,
  Calendar,
  UserX,
  UserCheck,
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  KeyRound,
  Trash2,
  ShieldCheck,
  AlertTriangle,
  UserMinus,
} from 'lucide-react';
import { Employee } from '../../types/employees';
import {
  EmployeeStatusBadge,
  AttendanceStatusBadge,
  WorkStatusBadge,
} from './EmployeeStatusBadge';
import { RoleLogoBadge } from '../common/RoleLogoBadge';
import { buildSafeApiUrl } from '../../utils/urlUtils';
import { useAuth } from '../../context/AuthContext';
import { isSuperAdminRecord, isSuperiorSuperAdmin, shouldMaskForSecurity } from '../../utils/securityUtils';

export type SortField = 'name' | 'employeeCode' | 'department' | 'role' | 'joiningDate' | 'status';
export type SortOrder = 'asc' | 'desc';

interface EmployeeTableProps {
  employees: Employee[];
  onView?: (employee: Employee) => void;
  onEdit?: (employee: Employee) => void;
  onViewPerformance?: (employee: Employee) => void;
  onViewAttendance?: (employee: Employee) => void;
  onDeactivate?: (employee: Employee) => void;
  onActivate?: (employee: Employee) => void;
  onSuspend?: (employee: Employee) => void;
  onResetPassword?: (employee: Employee) => void;
  onDelete?: (employee: Employee) => void;
  onSelectEmployee?: (employee: Employee) => void;
  onEditEmployee?: (employee: Employee) => void;
  onDeactivateEmployee?: (employee: Employee) => void;
  onActivateEmployee?: (employee: Employee) => void;
  onSendWarning?: (employee: Employee) => void;
  onTerminate?: (employee: Employee) => void;
  sortField?: SortField;
  sortOrder?: SortOrder;
  onSort?: (field: SortField) => void;
}

export const EmployeeTable: React.FC<EmployeeTableProps> = ({
  employees,
  onView,
  onEdit,
  onViewPerformance,
  onViewAttendance,
  onDeactivate,
  onActivate,
  onSuspend,
  onResetPassword,
  onDelete,
  onSelectEmployee,
  onEditEmployee,
  onDeactivateEmployee,
  onActivateEmployee,
  onSendWarning,
  onTerminate,
  sortField = 'name',
  sortOrder = 'asc',
  onSort,
}) => {
  const { user } = useAuth();
  const [openActionEmployee, setOpenActionEmployee] = useState<Employee | null>(null);
  const [menuPosition, setMenuPosition] = useState<{ top: number; right: number } | null>(null);

  const handleSort = (field: SortField) => {
    if (typeof onSort === 'function') {
      onSort(field);
    }
  };

  const handleView = (emp: Employee) => {
    (onView || onSelectEmployee)?.(emp);
  };

  const handleEdit = (emp: Employee) => {
    (onEdit || onEditEmployee)?.(emp);
  };

  const handleDeactivate = (emp: Employee) => {
    (onDeactivate || onDeactivateEmployee)?.(emp);
  };

  const handleActivate = (emp: Employee) => {
    (onActivate || onActivateEmployee)?.(emp);
  };

  const toggleActionMenu = (emp: Employee, e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (openActionEmployee?.id === emp.id) {
      setOpenActionEmployee(null);
      setMenuPosition(null);
    } else {
      const rect = e.currentTarget.getBoundingClientRect();
      const menuHeight = 320;
      const spaceBelow = window.innerHeight - rect.bottom;

      let top: number;
      if (spaceBelow < menuHeight && rect.top > menuHeight) {
        // Open upwards if not enough room below
        top = rect.top - menuHeight - 4;
      } else {
        // Open downwards
        top = rect.bottom + 4;
      }

      const right = Math.max(16, window.innerWidth - rect.right);
      setOpenActionEmployee(emp);
      setMenuPosition({ top, right });
    }
  };

  // Close popup when clicking elsewhere, scrolling or resizing
  useEffect(() => {
    if (!openActionEmployee) return;

    const handleClose = () => {
      setOpenActionEmployee(null);
      setMenuPosition(null);
    };

    window.addEventListener('click', handleClose);
    window.addEventListener('scroll', handleClose, true);
    window.addEventListener('resize', handleClose);

    return () => {
      window.removeEventListener('click', handleClose);
      window.removeEventListener('scroll', handleClose, true);
      window.removeEventListener('resize', handleClose);
    };
  }, [openActionEmployee]);

  const renderSortIndicator = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3 h-3 text-slate-400 opacity-60" />;
    }
    return sortOrder === 'asc' ? (
      <ChevronUp className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
    ) : (
      <ChevronDown className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
    );
  };

  const validEmployees = (employees || []).filter(
    (emp) => emp && ((emp.name && emp.name.trim().length > 0) || (emp.email && emp.email.trim().length > 0))
  );

  if (validEmployees.length === 0) {
    return (
      <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
        <div className="w-12 h-12 mx-auto rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mb-3">
          <UserX className="w-6 h-6" />
        </div>
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
          No employees found
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
          No employee records match the selected search query or filters.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
      <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
        <thead className="bg-slate-50/80 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400 select-none">
          <tr>
            <th
              scope="col"
              className="py-3 px-4 cursor-pointer hover:bg-slate-100/60 dark:hover:bg-slate-800/60 transition-colors"
              onClick={() => handleSort('name')}
            >
              <div className="flex items-center gap-1.5">
                <span>Employee</span>
                {renderSortIndicator('name')}
              </div>
            </th>
            <th
              scope="col"
              className="py-3 px-3 cursor-pointer hover:bg-slate-100/60 dark:hover:bg-slate-800/60 transition-colors"
              onClick={() => handleSort('employeeCode')}
            >
              <div className="flex items-center gap-1.5">
                <span>Employee ID</span>
                {renderSortIndicator('employeeCode')}
              </div>
            </th>
            <th
              scope="col"
              className="py-3 px-3 cursor-pointer hover:bg-slate-100/60 dark:hover:bg-slate-800/60 transition-colors"
              onClick={() => handleSort('department')}
            >
              <div className="flex items-center gap-1.5">
                <span>Department</span>
                {renderSortIndicator('department')}
              </div>
            </th>
            <th
              scope="col"
              className="py-3 px-3 cursor-pointer hover:bg-slate-100/60 dark:hover:bg-slate-800/60 transition-colors"
              onClick={() => handleSort('role')}
            >
              <div className="flex items-center gap-1.5">
                <span>Role</span>
                {renderSortIndicator('role')}
              </div>
            </th>
            <th scope="col" className="py-3 px-3">
              Reporting Manager
            </th>
            <th
              scope="col"
              className="py-3 px-3 cursor-pointer hover:bg-slate-100/60 dark:hover:bg-slate-800/60 transition-colors"
              onClick={() => handleSort('status')}
            >
              <div className="flex items-center gap-1.5">
                <span>Status</span>
                {renderSortIndicator('status')}
              </div>
            </th>
            <th scope="col" className="py-3 px-3">
              Today's Attendance
            </th>
            <th scope="col" className="py-3 px-3">
              Current Activity
            </th>
            <th
              scope="col"
              className="py-3 px-3 cursor-pointer hover:bg-slate-100/60 dark:hover:bg-slate-800/60 transition-colors"
              onClick={() => handleSort('joiningDate')}
            >
              <div className="flex items-center gap-1.5">
                <span>Joined Date</span>
                {renderSortIndicator('joiningDate')}
              </div>
            </th>
            <th scope="col" className="py-3 px-3 text-right">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
          {validEmployees.map((emp) => {
            const isMenuOpen = openActionEmployee?.id === emp.id;
            const isMasked = shouldMaskForSecurity(emp, user);

            return (
              <tr
                key={emp.id}
                onClick={() => handleView(emp)}
                className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 cursor-pointer transition-colors group ${
                  isMenuOpen ? 'bg-purple-50/30 dark:bg-purple-950/20' : ''
                }`}
              >
                {/* Employee Name & Contact */}
                <td className="py-3.5 px-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 font-semibold text-xs flex items-center justify-center shrink-0 border border-purple-200 dark:border-purple-800/60 overflow-hidden">
                      {isMasked ? (
                        <ShieldCheck className="w-4 h-4 text-[#5B4DB7] dark:text-purple-300" />
                      ) : emp.profilePhoto ? (
                        <img
                          src={buildSafeApiUrl(emp.profilePhoto)}
                          alt={emp.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        emp.avatar
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors">
                        {isMasked ? (
                          <>
                            <span className="blur-[3px] select-none">{emp.name}</span>
                            <span className="px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300 border border-purple-200 dark:border-purple-800/60">
                              Protected
                            </span>
                          </>
                        ) : (
                          emp.name
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {isMasked ? (
                          <span className="blur-[3px] select-none">{emp.email}</span>
                        ) : (
                          emp.email
                        )}
                      </div>
                    </div>
                  </div>
                </td>

                {/* Employee ID */}
                <td className="py-3.5 px-3 whitespace-nowrap font-mono font-medium text-slate-700 dark:text-slate-300 text-xs">
                  {emp.employeeCode}
                </td>

                {/* Department */}
                <td className="py-3.5 px-3 whitespace-nowrap font-medium text-slate-800 dark:text-slate-200">
                  <div>{emp.department}</div>
                  {emp.employmentType === 'Intern' && (emp.collegeName || emp.academicYear) && (
                    <div className="text-[10px] font-normal text-purple-600 dark:text-purple-400 truncate max-w-[165px]">
                      {emp.studentType === 'EXTERNAL' ? emp.collegeName : 'Internal'}
                      {emp.academicYear ? ` • ${emp.academicYear}` : ''}
                    </div>
                  )}
                </td>

                {/* Role */}
                <td className="py-3.5 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-1.5">
                    {emp.roleLogo && (
                      <RoleLogoBadge roleName={emp.role} roleLogo={emp.roleLogo} size="xs" />
                    )}
                    <span>{emp.role}</span>
                  </div>
                </td>

                {/* Reporting Manager */}
                <td className="py-3.5 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                  {emp.reportingManager || '—'}
                </td>

                {/* Status */}
                <td className="py-3.5 px-3 whitespace-nowrap">
                  <div className="w-fit">
                    <EmployeeStatusBadge status={emp.status} />
                  </div>
                </td>

                {/* Today's Attendance */}
                <td className="py-3.5 px-3 whitespace-nowrap">
                  <div className="flex flex-col items-start gap-0.5 w-fit">
                    <AttendanceStatusBadge status={emp.todayAttendanceStatus} />
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                      {emp.shiftStartTime || '10:00 AM'} - {emp.shiftEndTime || '04:00 PM'}
                    </span>
                  </div>
                </td>

                {/* Current Activity */}
                <td className="py-3.5 px-3 whitespace-nowrap">
                  <div className="w-fit">
                    <WorkStatusBadge status={emp.workStatus} />
                  </div>
                </td>

                {/* Joined Date */}
                <td className="py-3.5 px-3 whitespace-nowrap text-[11px] text-slate-500 dark:text-slate-400">
                  {emp.joiningDate}
                </td>

                {/* Actions */}
                <td
                  className="py-3.5 px-3 text-right whitespace-nowrap"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={(e) => toggleActionMenu(emp, e)}
                    aria-label={`Actions for ${emp.name}`}
                    className={`p-1.5 rounded-lg transition-colors focus:outline-none cursor-pointer ${
                      isMenuOpen
                        ? 'bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300'
                        : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Floating Portal Action Menu (Never stretches or expands table container height) */}
      {openActionEmployee && menuPosition && createPortal(
        <div
          style={{
            position: 'fixed',
            top: menuPosition.top,
            right: menuPosition.right,
            zIndex: 9999,
          }}
          onClick={(e) => e.stopPropagation()}
          className="w-56 rounded-xl shadow-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 py-1.5 text-left animate-in fade-in zoom-in-95 duration-100"
        >
          {(() => {
            const isActionSuperAdmin = isSuperAdminRecord(openActionEmployee);
            const isActionSuperior = isSuperiorSuperAdmin(openActionEmployee);
            const isCallerSuperior = isSuperiorSuperAdmin(user);
            const isActionMasked = shouldMaskForSecurity(openActionEmployee, user);
            const isOwnProfile = !!user && (String(user.id) === String(openActionEmployee.id) || (!!user.employeeCode && user.employeeCode === openActionEmployee.employeeCode));
            const canModify = isCallerSuperior || !isActionSuperAdmin || isOwnProfile;
            const canDeactivate = isCallerSuperior ? !isActionSuperior : (!isActionSuperAdmin);
            const canDelete = isCallerSuperior ? !isActionSuperior : (!isActionSuperAdmin);

            if (isActionMasked) {
              return (
                <button
                  type="button"
                  onClick={() => {
                    const emp = openActionEmployee;
                    setOpenActionEmployee(null);
                    setMenuPosition(null);
                    handleView(emp);
                  }}
                  className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-slate-400" />
                  <span>View Details (Protected)</span>
                </button>
              );
            }

            return (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const emp = openActionEmployee;
                    setOpenActionEmployee(null);
                    setMenuPosition(null);
                    handleView(emp);
                  }}
                  className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-slate-400" />
                  <span>View Details</span>
                </button>

                {canModify && (
                  <button
                    type="button"
                    onClick={() => {
                      const emp = openActionEmployee;
                      setOpenActionEmployee(null);
                      setMenuPosition(null);
                      handleEdit(emp);
                    }}
                    className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5 text-slate-400" />
                    <span>Edit Employee</span>
                  </button>
                )}

                {canModify && onResetPassword && (
                  <button
                    type="button"
                    onClick={() => {
                      const emp = openActionEmployee;
                      setOpenActionEmployee(null);
                      setMenuPosition(null);
                      onResetPassword?.(emp);
                    }}
                    className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-indigo-500" />
                    <span>Reset Password</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const emp = openActionEmployee;
                    setOpenActionEmployee(null);
                    setMenuPosition(null);
                    (onViewPerformance || handleView)(emp);
                  }}
                  className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 cursor-pointer"
                >
                  <TrendingUp className="w-3.5 h-3.5 text-purple-500" />
                  <span>View Performance</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const emp = openActionEmployee;
                    setOpenActionEmployee(null);
                    setMenuPosition(null);
                    (onViewAttendance || handleView)(emp);
                  }}
                  className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 cursor-pointer"
                >
                  <Calendar className="w-3.5 h-3.5 text-blue-500" />
                  <span>View Attendance</span>
                </button>

                {/* Superior Super Admin can deactivate anyone except themselves; non-superior cannot deactivate any Super Admin */}
                {canDeactivate && (
                  <>
                    <div className="my-1 border-t border-slate-100 dark:border-slate-700/80" />
                    {openActionEmployee.status === 'Active' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            const emp = openActionEmployee;
                            setOpenActionEmployee(null);
                            setMenuPosition(null);
                            handleDeactivate(emp);
                          }}
                          className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                        >
                          <UserX className="w-3.5 h-3.5" />
                          <span>Deactivate</span>
                        </button>
                        {onSuspend && (
                          <button
                            type="button"
                            onClick={() => {
                              const emp = openActionEmployee;
                              setOpenActionEmployee(null);
                              setMenuPosition(null);
                              onSuspend(emp);
                            }}
                            className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>Suspend Account</span>
                          </button>
                        )}
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          const emp = openActionEmployee;
                          setOpenActionEmployee(null);
                          setMenuPosition(null);
                          handleActivate(emp);
                        }}
                        className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 cursor-pointer"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Activate / Restore</span>
                      </button>
                    )}
                  </>
                )}

                {/* Disciplinary Notice & Termination Actions */}
                {canDeactivate && (
                  <>
                    <div className="my-1 border-t border-slate-100 dark:border-slate-700/80" />
                    {onSendWarning && (
                      <button
                        type="button"
                        onClick={() => {
                          const emp = openActionEmployee;
                          setOpenActionEmployee(null);
                          setMenuPosition(null);
                          onSendWarning(emp);
                        }}
                        className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                        <span>Send Termination Warning</span>
                      </button>
                    )}
                    {onTerminate && (
                      <button
                        type="button"
                        onClick={() => {
                          const emp = openActionEmployee;
                          setOpenActionEmployee(null);
                          setMenuPosition(null);
                          onTerminate(emp);
                        }}
                        className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer font-medium"
                      >
                        <UserMinus className="w-3.5 h-3.5 text-rose-500" />
                        <span>Terminate with Reason</span>
                      </button>
                    )}
                  </>
                )}

                {/* Superior Super Admin can delete anyone except themselves; non-superior cannot delete Super Admins */}
                {onDelete && canDelete && (
                  <>
                    <div className="my-1 border-t border-slate-100 dark:border-slate-700/80" />
                    <button
                      type="button"
                      onClick={() => {
                        const emp = openActionEmployee;
                        setOpenActionEmployee(null);
                        setMenuPosition(null);
                        onDelete(emp);
                      }}
                      className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Employee</span>
                    </button>
                  </>
                )}
              </>
            );
          })()}
        </div>,
        document.body
      )}
    </div>
  );
};
