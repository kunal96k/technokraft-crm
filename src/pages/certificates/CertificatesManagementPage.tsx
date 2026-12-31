import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  Award,
  Search,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  Mail,
  Eye,
  Edit2,
  Trash2,
  ShieldAlert,
  RotateCcw,
  Plus,
  X,
  Loader2,
  MoreVertical,
  GraduationCap,
  Users,
  Send,
  AlertCircle,
  QrCode,
  Sparkles,
  ExternalLink,
  Calendar,
} from 'lucide-react';
import {
  CertificateCandidate,
  CertificateRecord,
  CertificateSummary,
} from '../../types/certificates';
import {
  fetchCertificateSummary,
  fetchCertificateCandidates,
  fetchCertificatesPage,
  fetchCertificateById,
  issueCertificate,
  updateCertificate,
  revokeCertificate,
  restoreCertificate,
  deleteCertificate,
  sendCertificateEmail,
} from '../../services/certificateService';
import {
  renderCertificateToCanvas,
  canvasToBlob,
  buildPdfBlobFromCanvas,
} from '../../utils/certificateCanvasRenderer';
import { RoleSearchSelect } from '../../components/common/RoleSearchSelect';
import { RoleLogoBadge } from '../../components/common/RoleLogoBadge';
import { ServerPaginationBar } from '../../components/common/ServerPaginationBar';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { CertificatePreviewModal } from '../../components/certificates/CertificatePreviewModal';
import { useAuth } from '../../context/AuthContext';
import { isSystemAdministrator } from '../../utils/securityUtils';

type SubTab = 'candidates' | 'issued';

function useDebouncedValue<T>(value: T, delayMs = 250): [T, boolean] {
  const [debounced, setDebounced] = useState<T>(value);
  const [isDebouncing, setIsDebouncing] = useState(false);

  useEffect(() => {
    if (value === debounced) {
      setIsDebouncing(false);
      return;
    }
    setIsDebouncing(true);
    const t = setTimeout(() => {
      setDebounced(value);
      setIsDebouncing(false);
    }, delayMs);
    return () => clearTimeout(t);
  }, [value, debounced, delayMs]);

  return [debounced, isDebouncing];
}

export const CertificatesManagementPage: React.FC = () => {
  const { user: authUser } = useAuth();
  const isSysAdmin = isSystemAdministrator(authUser);

  const [activeTab, setActiveTab] = useState<SubTab>('candidates');
  const [summary, setSummary] = useState<CertificateSummary | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Tab 1: Candidate Roster (Interns & Staff)
  const [candidates, setCandidates] = useState<CertificateCandidate[]>([]);
  const [isCandidatesLoading, setIsCandidatesLoading] = useState(true);
  const [candSearchInput, setCandSearchInput] = useState('');
  const [debouncedCandSearch, isCandDebouncing] = useDebouncedValue(candSearchInput, 250);
  const [candCertFilter, setCandCertFilter] = useState('ALL');
  const [candTypeFilter, setCandTypeFilter] = useState('Intern');
  const [candStatusFilter, setCandStatusFilter] = useState('ALL');
  const [candPage, setCandPage] = useState(0);
  const [candPageSize, setCandPageSize] = useState(25);
  const [candTotalElements, setCandTotalElements] = useState(0);
  const [candTotalPages, setCandTotalPages] = useState(1);

  // Tab 2: Issued Certificates Ledger
  const [issuedList, setIssuedList] = useState<CertificateRecord[]>([]);
  const [isIssuedLoading, setIsIssuedLoading] = useState(false);
  const [issuedSearchInput, setIssuedSearchInput] = useState('');
  const [debouncedIssuedSearch, isIssuedDebouncing] = useDebouncedValue(issuedSearchInput, 250);
  const [issuedStatusFilter, setIssuedStatusFilter] = useState('ALL');
  const [issuedPage, setIssuedPage] = useState(0);
  const [issuedPageSize, setIssuedPageSize] = useState(25);
  const [issuedTotalElements, setIssuedTotalElements] = useState(0);
  const [issuedTotalPages, setIssuedTotalPages] = useState(1);

  // Preview Modal
  const [previewCert, setPreviewCert] = useState<CertificateRecord | null>(null);

  // Issue / Edit Modal
  const [issueModalState, setIssueModalState] = useState<{
    mode: 'issue' | 'edit';
    employeeId: number;
    employeeCode?: string;
    certificateId?: number;
    certificateNo?: string;
  } | null>(null);
  const [formRecipientName, setFormRecipientName] = useState('');
  const [formRoleName, setFormRoleName] = useState('');
  const [formRoleLogo, setFormRoleLogo] = useState<string | undefined>(undefined);
  const [formStartDate, setFormStartDate] = useState('');
  const [formEndDate, setFormEndDate] = useState('');
  const [formIssueDate, setFormIssueDate] = useState('');
  const [formError, setFormError] = useState('');
  const [isFormSaving, setIsFormSaving] = useState(false);

  // Email Modal
  const [emailCert, setEmailCert] = useState<CertificateRecord | null>(null);
  const [emailAddress, setEmailAddress] = useState('');
  const [emailCustomMessage, setEmailCustomMessage] = useState('');
  const [emailFormat, setEmailFormat] = useState<'pdf' | 'jpg'>('pdf');
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailError, setEmailError] = useState('');

  // Revoke / Delete Confirmation
  const [revokingCert, setRevokingCert] = useState<CertificateRecord | null>(null);
  const [revokeReasonInput, setRevokeReasonInput] = useState('');
  const [deletingCert, setDeletingCert] = useState<CertificateRecord | null>(null);

  // Floating row action menu
  const [floatingMenu, setFloatingMenu] = useState<{
    candidate?: CertificateCandidate;
    cert?: CertificateRecord;
    top: number;
    right: number;
  } | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const loadSummary = useCallback(async () => {
    try {
      const data = await fetchCertificateSummary();
      setSummary(data);
    } catch (err) {
      console.error('[CertificatesPage] Failed to load summary:', err);
    }
  }, []);

  const loadCandidates = useCallback(async () => {
    setIsCandidatesLoading(true);
    try {
      const res = await fetchCertificateCandidates({
        search: debouncedCandSearch || undefined,
        certFilter: candCertFilter,
        employmentType: candTypeFilter,
        employeeStatus: candStatusFilter,
        page: candPage,
        size: candPageSize,
      });
      setCandidates(res.content);
      setCandTotalElements(res.totalElements);
      setCandTotalPages(res.totalPages);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load certificate candidates');
    } finally {
      setIsCandidatesLoading(false);
    }
  }, [debouncedCandSearch, candCertFilter, candTypeFilter, candStatusFilter, candPage, candPageSize]);

  const loadIssuedList = useCallback(async () => {
    setIsIssuedLoading(true);
    try {
      const res = await fetchCertificatesPage({
        search: debouncedIssuedSearch || undefined,
        status: issuedStatusFilter,
        page: issuedPage,
        size: issuedPageSize,
      });
      setIssuedList(res.content);
      setIssuedTotalElements(res.totalElements);
      setIssuedTotalPages(res.totalPages);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load issued certificates');
    } finally {
      setIsIssuedLoading(false);
    }
  }, [debouncedIssuedSearch, issuedStatusFilter, issuedPage, issuedPageSize]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    if (activeTab === 'candidates') {
      loadCandidates();
    } else {
      loadIssuedList();
    }
  }, [activeTab, loadCandidates, loadIssuedList]);

  useEffect(() => {
    if (!floatingMenu) return;
    const handleClose = () => setFloatingMenu(null);
    window.addEventListener('click', handleClose);
    window.addEventListener('scroll', handleClose, true);
    window.addEventListener('resize', handleClose);
    return () => {
      window.removeEventListener('click', handleClose);
      window.removeEventListener('scroll', handleClose, true);
      window.removeEventListener('resize', handleClose);
    };
  }, [floatingMenu]);

  const refreshAll = async () => {
    await Promise.all([
      loadSummary(),
      activeTab === 'candidates' ? loadCandidates() : loadIssuedList(),
    ]);
  };

  const openIssueModalFromCandidate = (cand: CertificateCandidate) => {
    const todayIso = new Date().toISOString().split('T')[0];
    if (cand.certificateId && cand.certificateStatus !== 'NOT_ISSUED') {
      setIssueModalState({
        mode: 'edit',
        employeeId: cand.employeeId,
        employeeCode: cand.employeeCode,
        certificateId: cand.certificateId,
        certificateNo: cand.certificateNo,
      });
      setFormRecipientName(cand.recipientName || cand.name || '');
      setFormRoleName(cand.courseOrRoleName || cand.role || '');
      setFormRoleLogo(cand.certRoleLogo || cand.roleLogo);
      setFormStartDate(cand.startDate || cand.joiningDate || '');
      setFormEndDate(cand.endDate || cand.internshipEndDate || todayIso);
      setFormIssueDate(cand.issueDate || todayIso);
    } else {
      setIssueModalState({
        mode: 'issue',
        employeeId: cand.employeeId,
        employeeCode: cand.employeeCode,
      });
      setFormRecipientName(cand.name || '');
      setFormRoleName(cand.role || '');
      setFormRoleLogo(cand.roleLogo);
      setFormStartDate(cand.joiningDate || '');
      setFormEndDate(cand.internshipEndDate || todayIso);
      setFormIssueDate(todayIso);
    }
    setFormError('');
    setIsFormSaving(false);
  };

  const openEditModalFromRecord = (cert: CertificateRecord) => {
    setIssueModalState({
      mode: 'edit',
      employeeId: cert.employeeId,
      employeeCode: cert.employeeCode,
      certificateId: cert.id,
      certificateNo: cert.certificateNo,
    });
    setFormRecipientName(cert.recipientName || '');
    setFormRoleName(cert.courseOrRoleName || '');
    setFormRoleLogo(cert.roleLogo);
    setFormStartDate(cert.startDate || '');
    setFormEndDate(cert.endDate || '');
    setFormIssueDate(cert.issueDate || '');
    setFormError('');
    setIsFormSaving(false);
  };

  const handleSaveCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueModalState) return;
    if (!formRecipientName.trim()) {
      setFormError('Recipient Full Name is required.');
      return;
    }
    if (!formRoleName.trim()) {
      setFormError('Please select a Designation / Role from Role Master.');
      return;
    }
    if (formStartDate && formEndDate && formEndDate < formStartDate) {
      setFormError('Completion End Date cannot be earlier than Start Date.');
      return;
    }

    setIsFormSaving(true);
    setFormError('');
    try {
      let saved: CertificateRecord;
      if (issueModalState.mode === 'issue') {
        saved = await issueCertificate({
          employeeId: issueModalState.employeeId,
          recipientName: formRecipientName.trim(),
          courseOrRoleName: formRoleName.trim(),
          startDate: formStartDate || undefined,
          endDate: formEndDate || undefined,
          issueDate: formIssueDate || undefined,
        });
        showToast(`Issued certificate ${saved.certificateNo} for ${saved.recipientName}`);
      } else if (issueModalState.certificateId) {
        saved = await updateCertificate(issueModalState.certificateId, {
          recipientName: formRecipientName.trim(),
          courseOrRoleName: formRoleName.trim(),
          startDate: formStartDate || undefined,
          endDate: formEndDate || undefined,
          issueDate: formIssueDate || undefined,
        });
        showToast(`Updated certificate ${saved.certificateNo}`);
      } else {
        return;
      }

      setIssueModalState(null);
      await refreshAll();
      setPreviewCert(saved);
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save certificate record.');
    } finally {
      setIsFormSaving(false);
    }
  };

  const openPreviewById = async (certId: number) => {
    try {
      const full = await fetchCertificateById(certId);
      setPreviewCert(full);
    } catch (err: any) {
      showToast(err?.message || 'Could not load certificate details');
    }
  };

  const openEmailModal = async (certOrId: CertificateRecord | number) => {
    try {
      const cert = typeof certOrId === 'number' ? await fetchCertificateById(certOrId) : certOrId;
      setEmailCert(cert);
      setEmailAddress(cert.employeeEmail || cert.emailedTo || '');
      setEmailCustomMessage('');
      setEmailFormat('pdf');
      setEmailError('');
    } catch (err: any) {
      showToast(err?.message || 'Could not prepare email modal');
    }
  };

  const handleConfirmSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailCert) return;
    if (!emailAddress.trim() || !emailAddress.includes('@')) {
      setEmailError('Please enter a valid recipient email address.');
      return;
    }

    setEmailBusy(true);
    setEmailError('');
    try {
      const canvas = await renderCertificateToCanvas(emailCert);
      const slug = `${emailCert.recipientName}-${emailCert.certificateNo}`.replace(/[^a-zA-Z0-9._-]+/g, '-');
      const fileBlob =
        emailFormat === 'pdf'
          ? buildPdfBlobFromCanvas(canvas)
          : await canvasToBlob(canvas, 'image/jpeg', 0.94);
      const fileName = `Certificate-${slug}.${emailFormat}`;

      const updated = await sendCertificateEmail({
        id: emailCert.id,
        fileBlob,
        fileName,
        email: emailAddress.trim(),
        message: emailCustomMessage.trim() || undefined,
      });

      setEmailCert(null);
      showToast(`Certificate ${updated.certificateNo} emailed to ${updated.emailedTo}`);
      await refreshAll();
    } catch (err: any) {
      setEmailError(err?.message || 'Failed to deliver certificate email.');
    } finally {
      setEmailBusy(false);
    }
  };

  const handleConfirmRevoke = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revokingCert) return;
    try {
      const res = await revokeCertificate(revokingCert.id, revokeReasonInput.trim() || undefined);
      setRevokingCert(null);
      setRevokeReasonInput('');
      showToast(`Revoked certificate ${res.certificateNo}`);
      await refreshAll();
    } catch (err: any) {
      showToast(err?.message || 'Failed to revoke certificate');
    }
  };

  const handleRestore = async (certId: number) => {
    try {
      const res = await restoreCertificate(certId);
      showToast(`Restored certificate ${res.certificateNo}`);
      await refreshAll();
    } catch (err: any) {
      showToast(err?.message || 'Failed to restore certificate');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingCert) return;
    try {
      await deleteCertificate(deletingCert.id);
      showToast(`Archived certificate ${deletingCert.certificateNo}`);
      setDeletingCert(null);
      await refreshAll();
    } catch (err: any) {
      showToast(err?.message || 'Failed to delete certificate');
      setDeletingCert(null);
    }
  };

  const openActionMenu = (
    e: React.MouseEvent<HTMLButtonElement>,
    payload: { candidate?: CertificateCandidate; cert?: CertificateRecord }
  ) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const menuHeight = 250;
    const spaceBelow = window.innerHeight - rect.bottom;
    const top = spaceBelow < menuHeight && rect.top > menuHeight ? rect.top - menuHeight - 4 : rect.bottom + 4;
    const right = Math.max(16, window.innerWidth - rect.right);
    setFloatingMenu({ ...payload, top, right });
  };

  return (
    <div id="crm-certificates-page" className="space-y-6 pb-12">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-medium shadow-2xl animate-in fade-in slide-in-from-bottom-3">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-emerald-600 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Certificates Management
            </h1>
            <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded-full bg-purple-100 text-[#5B4DB7] dark:bg-purple-950 dark:text-purple-300">
              {summary?.issuedCertificates ?? 0} Issued
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Issue completion certificates with Role Master designation logos, QR verification codes, PDF downloads, and direct email delivery.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isSysAdmin && (
            <Link
              to="/employees?tab=roles"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-purple-200 dark:border-purple-800 bg-purple-50 dark:bg-purple-950/50 text-[#5B4DB7] dark:text-purple-300 text-xs font-semibold hover:bg-purple-100 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Manage Role Logos</span>
            </Link>
          )}
          <button
            type="button"
            onClick={refreshAll}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isCandidatesLoading || isIssuedLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Eligible Roster</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
            {summary?.totalCandidates ?? 0}
          </p>
          <span className="text-[10.5px] text-slate-400">Active / completed interns</span>
        </div>

        <div className="p-3.5 rounded-xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/30 dark:bg-emerald-950/15">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300">Issued Active</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold font-mono text-emerald-700 dark:text-emerald-300">
            {summary?.issuedCertificates ?? 0}
          </p>
          <span className="text-[10.5px] text-emerald-600/80 dark:text-emerald-400/80">Valid verifiable records</span>
        </div>

        <div className="p-3.5 rounded-xl border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/30 dark:bg-amber-950/15">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-amber-700 dark:text-amber-300">Pending Issuance</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold font-mono text-amber-700 dark:text-amber-300">
            {summary?.pendingCandidates ?? 0}
          </p>
          <span className="text-[10.5px] text-amber-600/80 dark:text-amber-400/80">Awaiting certificate</span>
        </div>

        <div className="p-3.5 rounded-xl border border-rose-200/80 dark:border-rose-900/50 bg-rose-50/30 dark:bg-rose-950/15">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-rose-700 dark:text-rose-300">Revoked</span>
            <ShieldAlert className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-bold font-mono text-rose-700 dark:text-rose-300">
            {summary?.revokedCertificates ?? 0}
          </p>
          <span className="text-[10.5px] text-rose-600/80 dark:text-rose-400/80">Flagged on QR scan</span>
        </div>

        <div className="p-3.5 rounded-xl border border-indigo-200/80 dark:border-indigo-900/50 bg-indigo-50/30 dark:bg-indigo-950/15 col-span-2 md:col-span-1">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-indigo-700 dark:text-indigo-300">QR Verifications</span>
            <QrCode className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold font-mono text-indigo-700 dark:text-indigo-300">
            {summary?.totalVerifications ?? 0}
          </p>
          <span className="text-[10.5px] text-indigo-600/80 dark:text-indigo-400/80">
            {summary?.emailedCertificates ?? 0} emailed to recipients
          </span>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="inline-flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700/70">
        <button
          type="button"
          onClick={() => setActiveTab('candidates')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'candidates'
              ? 'bg-white dark:bg-slate-900 text-[#5B4DB7] dark:text-purple-300 shadow-xs ring-1 ring-slate-200 dark:ring-slate-700'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <GraduationCap className="w-3.5 h-3.5" />
          <span>Issue &amp; Manage Queue</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('issued')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'issued'
              ? 'bg-white dark:bg-slate-900 text-[#5B4DB7] dark:text-purple-300 shadow-xs ring-1 ring-slate-200 dark:ring-slate-700'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Award className="w-3.5 h-3.5" />
          <span>Issued Ledger (TTS/YYYY/...)</span>
        </button>
      </div>

      {/* TAB 1: CANDIDATE ISSUE & MANAGE QUEUE */}
      {activeTab === 'candidates' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs text-xs">
            <div className="relative">
              {isCandDebouncing ? (
                <Loader2 className="w-4 h-4 text-[#5B4DB7] absolute left-3 top-1/2 -translate-y-1/2 animate-spin pointer-events-none" />
              ) : (
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              )}
              <input
                type="text"
                value={candSearchInput}
                onChange={(e) => {
                  setCandSearchInput(e.target.value);
                  setCandPage(0);
                }}
                placeholder="Search name, ID, email, role, college..."
                className="w-full pl-9 pr-7 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#5B4DB7]/30"
              />
              {candSearchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setCandSearchInput('');
                    setCandPage(0);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              value={candCertFilter}
              onChange={(e) => {
                setCandCertFilter(e.target.value);
                setCandPage(0);
              }}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800 px-3 py-2 text-slate-800 dark:text-slate-200 font-medium cursor-pointer"
            >
              <option value="ALL">Certificate: All States</option>
              <option value="ISSUED">Issued Only</option>
              <option value="NOT_ISSUED">Not Issued Only</option>
              <option value="REVOKED">Revoked Only</option>
            </select>

            <select
              value={candTypeFilter}
              onChange={(e) => {
                setCandTypeFilter(e.target.value);
                setCandPage(0);
              }}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800 px-3 py-2 text-slate-800 dark:text-slate-200 font-medium cursor-pointer"
            >
              <option value="Intern">Interns Only (Default)</option>
              <option value="ALL">All Staff &amp; Interns</option>
              <option value="Full Time">Full Time</option>
              <option value="Part Time">Part Time</option>
              <option value="Contract">Contract</option>
            </select>

            <select
              value={candStatusFilter}
              onChange={(e) => {
                setCandStatusFilter(e.target.value);
                setCandPage(0);
              }}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800 px-3 py-2 text-slate-800 dark:text-slate-200 font-medium cursor-pointer"
            >
              <option value="ALL">Roster Status: All</option>
              <option value="Completed">Completed Only</option>
              <option value="Active">Active Only</option>
              <option value="Inactive">Inactive / Deactivated</option>
            </select>
          </div>

          {isCandidatesLoading ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-16 text-center text-xs text-slate-500">
              <Loader2 className="w-8 h-8 text-[#5B4DB7] animate-spin mx-auto mb-2" />
              Loading eligible candidates...
            </div>
          ) : candidates.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center text-xs text-slate-500">
              <Award className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="font-bold text-sm text-slate-800 dark:text-white">No Matching Candidates</p>
              <p className="mt-1">Try changing the employment type or status filter above.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
                <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
                  <thead className="bg-slate-50/80 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="py-3 px-4">Candidate</th>
                      <th className="py-3 px-3">Role / Designation</th>
                      <th className="py-3 px-3">Duration</th>
                      <th className="py-3 px-3">Roster Status</th>
                      <th className="py-3 px-3">Certificate ID</th>
                      <th className="py-3 px-3">Issued By</th>
                      <th className="py-3 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {candidates.map((cand) => {
                      const isIssued = cand.certificateStatus === 'ISSUED' && Boolean(cand.certificateId);
                      const isRevoked = cand.certificateStatus === 'REVOKED' && Boolean(cand.certificateId);
                      const roleDisplay = cand.courseOrRoleName || cand.role || 'Intern';
                      const logoDisplay = cand.certRoleLogo || cand.roleLogo;

                      return (
                        <tr
                          key={cand.employeeId}
                          onClick={() => {
                            if (cand.certificateId) openPreviewById(cand.certificateId);
                            else openIssueModalFromCandidate(cand);
                          }}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                        >
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900 dark:text-white">{cand.name}</div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              <span className="font-mono">{cand.employeeCode}</span> • {cand.email}
                            </div>
                            {cand.collegeName && (
                              <div className="text-[10px] text-[#5B4DB7] dark:text-purple-400 truncate max-w-[230px]">
                                {cand.collegeName}
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2">
                              <RoleLogoBadge roleName={roleDisplay} roleLogo={logoDisplay} size="xs" />
                              <span className="font-medium text-slate-800 dark:text-slate-200">{roleDisplay}</span>
                            </div>
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap text-[11px]">
                            <div>Start: <span className="font-mono">{cand.startDate || cand.joiningDate || '—'}</span></div>
                            <div>End: <span className="font-mono">{cand.endDate || cand.internshipEndDate || '—'}</span></div>
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                cand.employeeStatus === 'Completed'
                                  ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                                  : cand.employeeStatus === 'Active'
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                              }`}
                            >
                              {cand.employeeStatus}
                            </span>
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap">
                            {isIssued ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 font-mono text-[11px] font-bold">
                                <CheckCircle2 className="w-3 h-3" />
                                {cand.certificateNo}
                              </span>
                            ) : isRevoked ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 font-mono text-[11px] font-bold">
                                <XCircle className="w-3 h-3" />
                                {cand.certificateNo} (Revoked)
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 text-[11px] font-medium">
                                Not Issued
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap text-[11px] text-slate-500">
                            {cand.issuedBy || '—'}
                          </td>

                          <td className="py-3 px-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                            <div className="inline-flex items-center gap-1.5">
                              {cand.certificateId ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openPreviewById(cand.certificateId!)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-purple-50 dark:bg-purple-950/50 text-[#5B4DB7] dark:text-purple-300 font-semibold text-[11px] hover:bg-purple-100 cursor-pointer"
                                    title="View, Print & Download PDF"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>View / Print</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => openActionMenu(e, { candidate: cand })}
                                    aria-label={`More actions for ${cand.name}`}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                  >
                                    <MoreVertical className="w-4 h-4" />
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => openIssueModalFromCandidate(cand)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#5B4DB7] hover:bg-[#4d3fa5] text-white font-semibold text-[11px] cursor-pointer shadow-2xs"
                                >
                                  <Award className="w-3.5 h-3.5" />
                                  <span>Issue Certificate</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card View */}
              <div className="md:hidden grid grid-cols-1 sm:grid-cols-2 gap-3">
                {candidates.map((cand) => {
                  const isIssued = cand.certificateStatus === 'ISSUED' && Boolean(cand.certificateId);
                  return (
                    <div
                      key={cand.employeeId}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="font-bold text-sm text-slate-900 dark:text-white">{cand.name}</h4>
                          <p className="text-[11px] text-slate-500 font-mono">{cand.employeeCode}</p>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {cand.employeeStatus}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-xs">
                        <RoleLogoBadge
                          roleName={cand.courseOrRoleName || cand.role}
                          roleLogo={cand.certRoleLogo || cand.roleLogo}
                          size="xs"
                        />
                        <span className="font-medium text-slate-700 dark:text-slate-200">
                          {cand.courseOrRoleName || cand.role}
                        </span>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                        <span className="font-mono text-[11px] font-bold text-[#5B4DB7] dark:text-purple-300">
                          {cand.certificateNo || 'Not Issued'}
                        </span>
                        {isIssued || cand.certificateId ? (
                          <button
                            type="button"
                            onClick={() => openPreviewById(cand.certificateId!)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 text-[#5B4DB7] font-semibold text-xs cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View / Print</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openIssueModalFromCandidate(cand)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#5B4DB7] text-white font-semibold text-xs cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Issue</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <ServerPaginationBar
                page={candPage}
                pageSize={candPageSize}
                totalElements={candTotalElements}
                totalPages={candTotalPages}
                itemLabel="candidates"
                isLoading={isCandidatesLoading}
                onPageChange={setCandPage}
                onPageSizeChange={(next) => {
                  setCandPageSize(next);
                  setCandPage(0);
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ISSUED CERTIFICATES LEDGER */}
      {activeTab === 'issued' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2.5 p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs text-xs">
            <div className="relative flex-1 max-w-md">
              {isIssuedDebouncing ? (
                <Loader2 className="w-4 h-4 text-[#5B4DB7] absolute left-3 top-1/2 -translate-y-1/2 animate-spin pointer-events-none" />
              ) : (
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              )}
              <input
                type="text"
                value={issuedSearchInput}
                onChange={(e) => {
                  setIssuedSearchInput(e.target.value);
                  setIssuedPage(0);
                }}
                placeholder="Search TTS/2026/..., recipient name, role, college..."
                className="w-full pl-9 pr-7 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#5B4DB7]/30"
              />
              {issuedSearchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setIssuedSearchInput('');
                    setIssuedPage(0);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              value={issuedStatusFilter}
              onChange={(e) => {
                setIssuedStatusFilter(e.target.value);
                setIssuedPage(0);
              }}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800 px-3 py-2 text-slate-800 dark:text-slate-200 font-medium cursor-pointer"
            >
              <option value="ALL">All Certificate Statuses</option>
              <option value="ISSUED">Issued Active Only</option>
              <option value="REVOKED">Revoked Only</option>
            </select>
          </div>

          {isIssuedLoading ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-16 text-center text-xs text-slate-500">
              <Loader2 className="w-8 h-8 text-[#5B4DB7] animate-spin mx-auto mb-2" />
              Loading issued certificates...
            </div>
          ) : issuedList.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center text-xs text-slate-500">
              <Award className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              No certificates found in ledger matching your filters.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
                <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
                  <thead className="bg-slate-50/80 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="py-3 px-4">Certificate No</th>
                      <th className="py-3 px-3">Recipient</th>
                      <th className="py-3 px-3">Designation &amp; Logo</th>
                      <th className="py-3 px-3">Issue Date</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">Verifications / Email</th>
                      <th className="py-3 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {issuedList.map((cert) => {
                      const isRevoked = String(cert.status).toUpperCase() === 'REVOKED';
                      return (
                        <tr
                          key={cert.id}
                          onClick={() => setPreviewCert(cert)}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                        >
                          <td className="py-3 px-4 whitespace-nowrap font-mono font-bold text-[#5B4DB7] dark:text-purple-300">
                            {cert.certificateNo}
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-semibold text-slate-900 dark:text-white">{cert.recipientName}</div>
                            <div className="text-[11px] text-slate-500">
                              {cert.employeeCode} • {cert.employeeEmail}
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2">
                              <RoleLogoBadge roleName={cert.courseOrRoleName} roleLogo={cert.roleLogo} size="xs" />
                              <span className="font-medium text-slate-800 dark:text-slate-200">{cert.courseOrRoleName}</span>
                            </div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap font-mono text-[11px]">{cert.issueDate}</td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                isRevoked
                                  ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                  : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              }`}
                            >
                              {cert.status}
                            </span>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap text-[11px]">
                            <div>QR Scans: <strong className="font-mono">{cert.verificationCount ?? 0}</strong></div>
                            <div>Emailed: <strong className="font-mono">{cert.emailCount ?? 0}x</strong></div>
                          </td>
                          <td className="py-3 px-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setPreviewCert(cert)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-purple-50 dark:bg-purple-950/50 text-[#5B4DB7] dark:text-purple-300 font-semibold text-[11px] hover:bg-purple-100 cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>View / PDF</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => openActionMenu(e, { cert })}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <MoreVertical className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden grid grid-cols-1 gap-3">
                {issuedList.map((cert) => (
                  <div
                    key={cert.id}
                    onClick={() => setPreviewCert(cert)}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-xs text-[#5B4DB7]">{cert.certificateNo}</span>
                      <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800">
                        {cert.status}
                      </span>
                    </div>
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white">{cert.recipientName}</h4>
                    <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <RoleLogoBadge roleName={cert.courseOrRoleName} roleLogo={cert.roleLogo} size="xs" />
                      <span>{cert.courseOrRoleName}</span>
                    </div>
                  </div>
                ))}
              </div>

              <ServerPaginationBar
                page={issuedPage}
                pageSize={issuedPageSize}
                totalElements={issuedTotalElements}
                totalPages={issuedTotalPages}
                itemLabel="certificates"
                isLoading={isIssuedLoading}
                onPageChange={setIssuedPage}
                onPageSizeChange={(next) => {
                  setIssuedPageSize(next);
                  setIssuedPage(0);
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* Floating Portal Row Actions */}
      {floatingMenu &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              top: floatingMenu.top,
              right: floatingMenu.right,
              zIndex: 9999,
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-56 rounded-xl shadow-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 py-1.5 text-xs animate-in fade-in zoom-in-95 duration-100"
          >
            {(() => {
              const certId = floatingMenu.cert?.id ?? floatingMenu.candidate?.certificateId;
              const status = floatingMenu.cert?.status ?? floatingMenu.candidate?.certificateStatus;
              const isRevoked = String(status).toUpperCase() === 'REVOKED';
              const token = floatingMenu.cert?.verificationToken ?? floatingMenu.candidate?.verificationToken;

              return (
                <>
                  {certId && (
                    <button
                      type="button"
                      onClick={() => {
                        setFloatingMenu(null);
                        openPreviewById(certId);
                      }}
                      className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#5B4DB7]" />
                      <span>Preview, Print &amp; Download</span>
                    </button>
                  )}

                  {certId && !isRevoked && (
                    <button
                      type="button"
                      onClick={() => {
                        setFloatingMenu(null);
                        openEmailModal(certId);
                      }}
                      className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Send Certificate Email</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      const cand = floatingMenu.candidate;
                      const cert = floatingMenu.cert;
                      setFloatingMenu(null);
                      if (cand) openIssueModalFromCandidate(cand);
                      else if (cert) openEditModalFromRecord(cert);
                    }}
                    className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5 text-indigo-500" />
                    <span>Edit Certificate Details</span>
                  </button>

                  {token && (
                    <a
                      href={`/verify?token=${encodeURIComponent(token)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setFloatingMenu(null)}
                      className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
                      <span>Open Public Verify URL</span>
                    </a>
                  )}

                  {certId && !isRevoked && (
                    <button
                      type="button"
                      onClick={async () => {
                        setFloatingMenu(null);
                        const full = await fetchCertificateById(certId);
                        setRevokingCert(full);
                        setRevokeReasonInput('');
                      }}
                      className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>Revoke Certificate</span>
                    </button>
                  )}

                  {certId && isRevoked && (
                    <button
                      type="button"
                      onClick={() => {
                        setFloatingMenu(null);
                        handleRestore(certId);
                      }}
                      className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Restore Certificate</span>
                    </button>
                  )}

                  {certId && (
                    <button
                      type="button"
                      onClick={async () => {
                        setFloatingMenu(null);
                        const full = await fetchCertificateById(certId);
                        setDeletingCert(full);
                      }}
                      className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer border-t border-slate-100 dark:border-slate-700/60 mt-1 pt-2"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Archive Certificate</span>
                    </button>
                  )}
                </>
              );
            })()}
          </div>,
          document.body
        )}

      {/* ISSUE / EDIT CERTIFICATE MODAL */}
      {issueModalState &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto"
            onClick={(e) => {
              if (e.target === e.currentTarget && !isFormSaving) setIssueModalState(null);
            }}
            role="dialog"
            aria-modal="true"
            aria-label={issueModalState.mode === 'issue' ? 'Issue Certificate' : 'Edit Certificate'}
          >
            <div className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150">
              <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-[#5B4DB7] flex items-center justify-center">
                    <Award className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                      {issueModalState.mode === 'issue' ? 'Issue Completion Certificate' : 'Edit Certificate Details'}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {issueModalState.certificateNo
                        ? `Certificate ID: ${issueModalState.certificateNo}`
                        : `Auto-generates structured TTS/${new Date().getFullYear()}/XXXXX ID & QR Code`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIssueModalState(null)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Close</span>
                </button>
              </div>

              <form onSubmit={handleSaveCertificate} className="p-6 space-y-4 text-xs">
                {formError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-center gap-2 text-rose-700 dark:text-rose-300">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Recipient Name (Printed on Certificate) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formRecipientName}
                    onChange={(e) => setFormRecipientName(e.target.value)}
                    placeholder="Enter recipient full name..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#5B4DB7]/40"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Designation / Role (Role Master Database) <span className="text-rose-500">*</span>
                  </label>
                  <RoleSearchSelect
                    value={formRoleName}
                    required
                    placeholder="Search role / designation with logo..."
                    onChange={(val, opt) => {
                      setFormRoleName(val);
                      setFormRoleLogo(opt?.roleLogo);
                    }}
                  />
                  <div className="mt-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/70 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <RoleLogoBadge roleName={formRoleName} roleLogo={formRoleLogo} size="sm" />
                      <div className="min-w-0">
                        <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 block truncate">
                          {formRoleLogo ? 'Designation logo ready for certificate print' : 'No Role Logo uploaded in Role Master yet'}
                        </span>
                        <span className="text-[10px] text-slate-400 block">
                          Automatically prints in bottom-right emblem zone
                        </span>
                      </div>
                    </div>
                    {isSysAdmin && !formRoleLogo && (
                      <Link
                        to="/employees?tab=roles"
                        className="text-[10.5px] font-semibold text-[#5B4DB7] dark:text-purple-300 hover:underline shrink-0"
                      >
                        Upload Logo →
                      </Link>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={formStartDate}
                      onChange={(e) => setFormStartDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#5B4DB7]/40"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      End Date
                    </label>
                    <input
                      type="date"
                      value={formEndDate}
                      onChange={(e) => setFormEndDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#5B4DB7]/40"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Issue Date <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={formIssueDate}
                      onChange={(e) => setFormIssueDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#5B4DB7]/40"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIssueModalState(null)}
                    disabled={isFormSaving}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isFormSaving}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#5B4DB7] hover:bg-[#4d3fa5] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                  >
                    {isFormSaving ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <span>{issueModalState.mode === 'issue' ? 'Confirm & Issue Certificate' : 'Save Updates'}</span>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* EMAIL DELIVERY MODAL */}
      {emailCert &&
        createPortal(
          <div
            className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
            onClick={(e) => {
              if (e.target === e.currentTarget && !emailBusy) setEmailCert(null);
            }}
            role="dialog"
            aria-modal="true"
            aria-label="Send Certificate via Email"
          >
            <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
              <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#5B4DB7]" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Email Certificate {emailCert.certificateNo}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEmailCert(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleConfirmSendEmail} className="p-6 space-y-4 text-xs">
                {emailError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-rose-700 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{emailError}</span>
                  </div>
                )}

                <div className="p-3 rounded-xl bg-purple-50/60 dark:bg-purple-950/30 border border-purple-200/70 dark:border-purple-800/60">
                  <p className="font-semibold text-slate-900 dark:text-white">{emailCert.recipientName}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {emailCert.courseOrRoleName} • {emailCert.certificateNo}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Recipient Email Address <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={emailAddress}
                    onChange={(e) => setEmailAddress(e.target.value)}
                    placeholder="Enter recipient email address"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#5B4DB7]/40"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Attachment Format
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setEmailFormat('pdf')}
                      className={`py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                        emailFormat === 'pdf'
                          ? 'bg-purple-50 dark:bg-purple-950/60 border-[#5B4DB7] text-[#5B4DB7] dark:text-purple-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      A4 PDF Document (Recommended)
                    </button>
                    <button
                      type="button"
                      onClick={() => setEmailFormat('jpg')}
                      className={`py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                        emailFormat === 'jpg'
                          ? 'bg-purple-50 dark:bg-purple-950/60 border-[#5B4DB7] text-[#5B4DB7] dark:text-purple-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      High-Res JPG Image
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Custom Message (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={emailCustomMessage}
                    onChange={(e) => setEmailCustomMessage(e.target.value)}
                    placeholder="Optional congratulations note included in email body..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#5B4DB7]/40"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    disabled={emailBusy}
                    onClick={() => setEmailCert(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={emailBusy}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#5B4DB7] hover:bg-[#4d3fa5] disabled:opacity-60 text-white font-semibold cursor-pointer"
                  >
                    {emailBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    <span>{emailBusy ? 'Rendering & Sending...' : 'Send Email'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* REVOKE MODAL */}
      {revokingCert &&
        createPortal(
          <div
            className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
            onClick={(e) => {
              if (e.target === e.currentTarget) setRevokingCert(null);
            }}
            role="dialog"
            aria-modal="true"
            aria-label="Revoke Certificate"
          >
            <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2 text-amber-600">
                  <ShieldAlert className="w-5 h-5" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Revoke Certificate {revokingCert.certificateNo}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setRevokingCert(null)}
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleConfirmRevoke} className="p-6 space-y-4 text-xs">
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  Revoking keeps the audit history intact and flags QR scans or public lookups as <strong>REVOKED</strong>. You can restore it anytime or re-issue a new certificate afterward.
                </p>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Revocation Reason (Optional)
                  </label>
                  <input
                    type="text"
                    value={revokeReasonInput}
                    onChange={(e) => setRevokeReasonInput(e.target.value)}
                    placeholder="e.g. Incorrect completion dates, re-issuance required..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500/40"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setRevokingCert(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer"
                  >
                    Confirm Revoke
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* ARCHIVE / DELETE CONFIRMATION */}
      {deletingCert && (
        <ConfirmationModal
          isOpen={!!deletingCert}
          title="Archive Certificate"
          message={`Archive certificate ${deletingCert.certificateNo} for ${deletingCert.recipientName}? Archived certificates fail public QR verification checks.`}
          confirmLabel="Archive Certificate"
          cancelLabel="Cancel"
          variant="danger"
          iconType="trash"
          itemDetails={[
            { label: 'Certificate ID', value: deletingCert.certificateNo },
            { label: 'Recipient', value: deletingCert.recipientName },
            { label: 'Designation', value: deletingCert.courseOrRoleName },
          ]}
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeletingCert(null)}
        />
      )}

      {/* CERTIFICATE HIGH-DPI PREVIEW & PDF/PRINT MODAL */}
      <CertificatePreviewModal
        isOpen={!!previewCert}
        certificate={previewCert}
        onClose={() => setPreviewCert(null)}
        onRequestEmail={(cert) => openEmailModal(cert)}
      />
    </div>
  );
};
