import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Search,
  RefreshCw,
  Eye,
  X,
  GraduationCap,
  Clock,
  Mail,
  Phone,
  Calendar,
  Briefcase,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { CollegeInternDTO, ACADEMIC_YEAR_OPTIONS } from '../../types/college';
import { fetchPortalInterns } from '../../services/collegeService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export const CollegeInternsPage: React.FC = () => {
  const { user } = useAuth();
  const { toast } = useToast();

  const [interns, setInterns] = useState<CollegeInternDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('ALL');
  const [academicYear, setAcademicYear] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [selectedIntern, setSelectedIntern] = useState<CollegeInternDTO | null>(null);

  const loadInterns = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetchPortalInterns({
        search: search.trim() || undefined,
        department: department !== 'ALL' ? department : undefined,
        academicYear: academicYear !== 'ALL' ? academicYear : undefined,
        status: status !== 'ALL' ? status : undefined,
      });
      setInterns(res);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load mapped college interns', 'Load Error');
    } finally {
      setIsLoading(false);
    }
  }, [search, department, academicYear, status, toast]);

  useEffect(() => {
    loadInterns();
  }, [loadInterns]);

  const departments = Array.from(new Set(interns.map((i) => i.department).filter(Boolean))) as string[];

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Mapped Intern Directory
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Read-only roster of students from <strong>{user?.collegeName}</strong> undergoing internship at TechnoKraft Services.
          </p>
        </div>
        <button
          type="button"
          onClick={loadInterns}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search intern name, code, role, email..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-700 dark:text-slate-200 outline-none"
          >
            <option value="ALL">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          <select
            value={academicYear}
            onChange={(e) => setAcademicYear(e.target.value)}
            className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-700 dark:text-slate-200 outline-none"
          >
            <option value="ALL">All Years</option>
            {ACADEMIC_YEAR_OPTIONS.map((yr) => (
              <option key={yr} value={yr}>{yr}</option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-700 dark:text-slate-200 outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="Active">Active</option>
            <option value="On Leave">On Leave</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>
      </div>

      {/* Desktop Table */}
      <div className="hidden lg:block overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
        <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
          <thead className="bg-slate-50/80 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
            <tr>
              <th className="py-3 px-4">Intern Name &amp; ID</th>
              <th className="py-3 px-3">Department &amp; Year</th>
              <th className="py-3 px-3">Mode &amp; Duration</th>
              <th className="py-3 px-3">Today Attendance</th>
              <th className="py-3 px-3">Overall Attendance %</th>
              <th className="py-3 px-3">Task Progress</th>
              <th className="py-3 px-4 text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-400">
                  <Loader2 className="w-5 h-5 animate-spin inline mr-2" />
                  Loading college interns...
                </td>
              </tr>
            ) : interns.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-400">
                  No mapped interns found for your college matching the selected filters.
                </td>
              </tr>
            ) : (
              interns.map((intern) => (
                <tr
                  key={intern.id}
                  onClick={() => setSelectedIntern(intern)}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 cursor-pointer"
                >
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-purple-100 dark:bg-purple-950 text-[#5B4DB7] dark:text-purple-300 font-bold text-xs flex items-center justify-center shrink-0">
                        {intern.avatar || intern.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">{intern.name}</div>
                        <div className="text-[11px] font-mono text-slate-500">{intern.employeeCode} • {intern.role}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-3">
                    <div className="font-medium text-slate-800 dark:text-slate-200">{intern.department}</div>
                    <div className="text-[11px] text-[#5B4DB7] dark:text-purple-400">{intern.academicYear || '—'}</div>
                  </td>
                  <td className="py-3.5 px-3">
                    <div className="font-medium">{intern.workMode || 'Onsite'}</div>
                    <div className="text-[10px] text-slate-500 font-mono">
                      {intern.joiningDate || '—'} {intern.internshipEndDate ? `→ ${intern.internshipEndDate}` : ''}
                    </div>
                    {typeof intern.remainingDays === 'number' && (
                      <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                        {intern.remainingDays} days remaining
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-3">
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                      {intern.todayAttendanceStatus || '—'}
                    </span>
                    <div className="text-[10px] text-slate-400 mt-0.5">{intern.workStatus}</div>
                  </td>
                  <td className="py-3.5 px-3 text-[11px] space-y-0.5">
                    <div>Present: <strong>{intern.presentOnlyPercentage ?? 0}%</strong></div>
                    <div>+Leave+Late: <strong>{intern.presentPlusLeavePlusLatePercentage ?? 0}%</strong></div>
                  </td>
                  <td className="py-3.5 px-3 min-w-[140px]">
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span>{intern.completedTasks}/{intern.totalTasks} tasks</span>
                      <span className="font-bold text-[#5B4DB7]">{intern.progressPercentage}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#5B4DB7] rounded-full"
                        style={{ width: `${Math.min(100, intern.progressPercentage || 0)}%` }}
                      />
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedIntern(intern);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-purple-50 dark:bg-purple-950/60 text-[#5B4DB7] dark:text-purple-300 text-xs font-semibold cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 lg:hidden">
        {interns.map((intern) => (
          <div
            key={intern.id}
            onClick={() => setSelectedIntern(intern)}
            className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5 cursor-pointer"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{intern.name}</h3>
                <p className="text-[11px] text-slate-500 font-mono">
                  {intern.employeeCode} • {intern.department} {intern.academicYear ? `• ${intern.academicYear}` : ''}
                </p>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-100 text-[#5B4DB7] dark:bg-purple-950 dark:text-purple-300">
                {intern.todayAttendanceStatus || intern.status}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
              <div>Attendance: <strong>{intern.presentPlusLeavePlusLatePercentage ?? 0}%</strong></div>
              <div>Tasks: <strong>{intern.completedTasks}/{intern.totalTasks} ({intern.progressPercentage}%)</strong></div>
            </div>
          </div>
        ))}
      </div>

      {/* FULL-SCREEN READ-ONLY INTERN DETAILS MODAL */}
      {selectedIntern && createPortal(
        <div className="fixed inset-0 z-[9999] bg-white dark:bg-slate-900 flex flex-col overflow-hidden">
          <div className="px-4 sm:px-8 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-950/60 shrink-0">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  {selectedIntern.name}
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                  Read-Only View
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                {selectedIntern.employeeCode} • {selectedIntern.role} • {selectedIntern.collegeName}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedIntern(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Close</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6">
            <div className="max-w-5xl mx-auto space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <InfoTile label="Full Name" value={selectedIntern.name} />
                <InfoTile label="Intern ID" value={selectedIntern.employeeCode} mono />
                <InfoTile label="College / Institute" value={selectedIntern.collegeName || '—'} />
                <InfoTile label="Department / Branch" value={selectedIntern.department || '—'} />
                <InfoTile label="Academic Year" value={selectedIntern.academicYear || '—'} />
                <InfoTile label="Internship Role" value={selectedIntern.role || 'Intern'} />
                <InfoTile label="Work Mode" value={selectedIntern.workMode || 'Onsite'} />
                <InfoTile label="Reporting Manager / Mentor" value={selectedIntern.reportingManager || '—'} />
                <InfoTile label="Account Status" value={selectedIntern.status} />
                <InfoTile label="Official Email" value={selectedIntern.email || '—'} />
                <InfoTile label="Contact Phone" value={selectedIntern.phone || '—'} />
                <InfoTile
                  label="Internship Tenure"
                  value={`${selectedIntern.joiningDate || '—'}${selectedIntern.internshipEndDate ? ` → ${selectedIntern.internshipEndDate}` : ''}`}
                />
                <InfoTile label="Today Attendance" value={`${selectedIntern.todayAttendanceStatus || '—'} (${selectedIntern.workStatus || ''})`} />
                <InfoTile label="Working / Break Today" value={`${selectedIntern.todayWorkingTime || '0h 00m'} (Break: ${selectedIntern.todayBreakTime || '0m'})`} />
                <InfoTile label="Task Completion" value={`${selectedIntern.completedTasks} / ${selectedIntern.totalTasks} (${selectedIntern.progressPercentage}%)`} />
              </div>

              <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Attendance Percentage Breakdown (Joining Date &rarr; Today)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    <span className="text-[11px] text-slate-500 block">Present Only</span>
                    <span className="text-xl font-bold text-emerald-600">{selectedIntern.presentOnlyPercentage ?? 0}%</span>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    <span className="text-[11px] text-slate-500 block">Present + Leave</span>
                    <span className="text-xl font-bold text-indigo-600">{selectedIntern.presentPlusLeavePercentage ?? 0}%</span>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    <span className="text-[11px] text-slate-500 block">Present + Leave + Late</span>
                    <span className="text-xl font-bold text-[#5B4DB7]">{selectedIntern.presentPlusLeavePlusLatePercentage ?? 0}%</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="px-4 sm:px-8 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex justify-end shrink-0">
            <button
              type="button"
              onClick={() => setSelectedIntern(null)}
              className="px-5 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

const InfoTile: React.FC<{ label: string; value: string; mono?: boolean }> = ({ label, value, mono }) => (
  <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
    <span className="text-[11px] text-slate-400 block mb-0.5">{label}</span>
    <span className={`text-xs font-semibold text-slate-900 dark:text-white ${mono ? 'font-mono' : ''}`}>{value}</span>
  </div>
);
