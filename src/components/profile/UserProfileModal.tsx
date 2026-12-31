import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Camera,
  Mail,
  Phone,
  Briefcase,
  ShieldCheck,
  Calendar,
  Clock,
  LogIn,
  LogOut,
  User as UserIcon,
  CheckCircle2,
  AlertCircle,
  Loader2,
  KeyRound,
  Edit3,
  Save,
  RefreshCw,
  Sparkles,
  Laptop,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ChangePasswordModal } from './ChangePasswordModal';
import { ActiveSessionsPanel } from './ActiveSessionsPanel';
import { RoleLogoBadge } from '../common/RoleLogoBadge';
import { buildSafeApiUrl } from '../../utils/urlUtils';
import { useLiveWorkingTime } from '../../utils/workingHoursUtils';
import { AttendanceStatusBadge } from '../employees/EmployeeStatusBadge';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'profile' | 'sessions';
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'profile',
}) => {
  const { user, uploadProfilePhoto, updateProfile, refreshUser } = useAuth();
  const liveWorking = useLiveWorkingTime(user, 5000);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<'profile' | 'sessions'>(initialTab);
  const [activeSessionsCount, setActiveSessionsCount] = useState<number | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);

  const [notification, setNotification] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Editable Form State
  const [name, setName] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [personalEmail, setPersonalEmail] = useState('');
  const [gender, setGender] = useState('Male');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [imageLoadError, setImageLoadError] = useState(false);

  // Sync state whenever user changes or modal opens
  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      handleRefreshData();
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setFirstName(user.firstName || '');
      setLastName(user.lastName || '');
      setPhone(user.phone || '');
      setPersonalEmail(user.personalEmail || '');
      setGender(user.gender || 'Male');
      setDateOfBirth(user.dateOfBirth || '');
      setImageLoadError(false);
    }
  }, [user]);

  const handleRefreshData = async () => {
    setIsRefreshing(true);
    try {
      await refreshUser();
    } catch (e) {
      console.warn('Could not refresh profile live:', e);
    } finally {
      setIsRefreshing(false);
    }
  };

  if (!isOpen || !user) return null;

  const initials = user.name
    ? user.name
        .split(' ')
        .map((p) => p[0])
        .filter(Boolean)
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'TK';

  // Photo URL resolution
  const photoUrl = user.profilePhoto
    ? buildSafeApiUrl(user.profilePhoto)
    : user.avatar && (user.avatar.startsWith('http') || user.avatar.startsWith('/api'))
    ? buildSafeApiUrl(user.avatar)
    : null;

  // Handle Photo Upload
  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setNotification({
        type: 'error',
        message: 'Profile image size exceeds 5MB limit. Please choose a smaller image.',
      });
      return;
    }

    setIsUploadingPhoto(true);
    setNotification(null);
    setImageLoadError(false);

    try {
      await uploadProfilePhoto(file);
      setNotification({
        type: 'success',
        message: 'Profile image uploaded and saved to server storage successfully!',
      });
      setTimeout(() => setNotification(null), 4000);
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err?.message || 'Failed to upload profile photo to server.',
      });
    } finally {
      setIsUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Handle Saving Profile Info
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setNotification(null);

    try {
      await updateProfile({
        name,
        firstName,
        lastName,
        phone,
        personalEmail,
        gender,
        dateOfBirth,
      });

      setIsEditing(false);
      setNotification({
        type: 'success',
        message: 'Profile details updated successfully!',
      });
      setTimeout(() => setNotification(null), 4000);
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err?.message || 'Failed to update profile information.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget && !isSaving && !isUploadingPhoto) {
      onClose();
    }
  };

  // Live formatted timestamps
  const lastLoginFormatted = user.lastLoginAt || user.loginTime || 'Active In Session';
  const lastLogoutFormatted = user.lastLogoutAt || user.logoutTime || 'In Session / Live Active';

  const modalContent = (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200 overflow-y-auto"
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-label="User Profile Details"
    >
      <div className="relative w-[95vw] sm:w-[92vw] lg:max-w-5xl max-h-[92vh] flex flex-col bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700/80 overflow-hidden text-slate-900 dark:text-slate-100 my-auto animate-in zoom-in-95 duration-200">
          {/* Compact Top Header Bar (No unused banner space) */}
          <div className="bg-gradient-to-r from-[#5B4DB7] via-[#6d5dd3] to-[#8370e4] px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 text-white text-xs font-semibold">
              <Sparkles className="w-4 h-4 text-purple-200 shrink-0" />
              <span>User Profile Details</span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleRefreshData}
                disabled={isRefreshing}
                title="Refresh live profile timestamps"
                className="p-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-white backdrop-blur-xs transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                title="Close"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-white text-[11px] font-semibold backdrop-blur-xs transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Close</span>
              </button>
            </div>
          </div>

          {/* Compact Identity Overview Strip */}
          <div className="px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
            <div className="flex items-center gap-3.5 min-w-0">
              {/* Avatar with Camera Upload Overlay */}
              <div className="relative group shrink-0">
                <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl ring-2 ring-purple-100 dark:ring-slate-700 shadow-md overflow-hidden bg-[#5B4DB7] flex items-center justify-center text-white text-xl font-bold">
                  {photoUrl && !imageLoadError ? (
                    <img
                      src={photoUrl}
                      alt={user.name}
                      onError={() => setImageLoadError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{initials}</span>
                  )}

                  {isUploadingPhoto && (
                    <div className="absolute inset-0 bg-slate-900/70 flex items-center justify-center text-white">
                      <Loader2 className="w-5 h-5 animate-spin" />
                    </div>
                  )}
                </div>

                {/* Upload Button */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploadingPhoto}
                  title="Upload profile picture to server folder"
                  className="absolute -bottom-1 -right-1 p-1.5 bg-[#5B4DB7] hover:bg-[#4a3ea3] text-white rounded-lg shadow-md ring-2 ring-white dark:ring-[#1E293B] transition-transform active:scale-90 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png, image/jpeg, image/webp"
                  className="hidden"
                  onChange={handlePhotoSelect}
                />
              </div>

              {/* Name & Role */}
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                    {user.name}
                  </h1>
                  {/* Designation / Role Badge (Employee.role from Database) */}
                  <span
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-purple-50 dark:bg-purple-900/40 text-[#5B4DB7] dark:text-purple-300 border border-purple-200 dark:border-purple-700/50"
                    title="Designation / Role"
                  >
                    {user.roleLogo ? (
                      <RoleLogoBadge roleName={user.role} roleLogo={user.roleLogo} size="xs" />
                    ) : (
                      <Briefcase className="w-3 h-3 text-[#5B4DB7] dark:text-purple-400" />
                    )}
                    <span>{user.role || 'System Administrator'}</span>
                  </span>

                  {/* Secondary: Assigned CRM Access Role */}
                  {user.accessRole && (
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                      title="Assigned CRM Access Role"
                    >
                      <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                      <span>{user.accessRole}</span>
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-1 flex-wrap text-xs text-slate-500 dark:text-slate-400">
                  <span>@{user.username} • {user.department || 'Management'}</span>
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.2 rounded-md text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    {user.workStatus || 'Active & Working'} • <span className="font-mono">{liveWorking.formatted}</span>
                  </span>
                  <span className="text-[11px] text-slate-400">
                    ID: <span className="font-mono font-medium text-slate-600 dark:text-slate-300">{user.employeeCode || user.id}</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
              <button
                type="button"
                onClick={() => setIsPasswordModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5 text-amber-500" />
                Reset Password
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('profile');
                  setIsEditing(!isEditing);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl text-white transition-colors cursor-pointer ${
                  isEditing
                    ? 'bg-slate-600 hover:bg-slate-700'
                    : 'bg-[#5B4DB7] hover:bg-[#4d409d]'
                }`}
              >
                <Edit3 className="w-3.5 h-3.5" />
                {isEditing ? 'Cancel Edit' : 'Edit Profile'}
              </button>
            </div>
          </div>

          {/* Modal Navigation Tabs (Profile Details vs Active Sessions) */}
          <div className="px-4 sm:px-6 pt-1 bg-slate-50/70 dark:bg-slate-900/40 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                activeTab === 'profile'
                  ? 'border-[#5B4DB7] text-[#5B4DB7] dark:border-purple-400 dark:text-purple-300'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span>Profile Details</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sessions')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                activeTab === 'sessions'
                  ? 'border-[#5B4DB7] text-[#5B4DB7] dark:border-purple-400 dark:text-purple-300'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Laptop className="w-3.5 h-3.5" />
              <span>Active Sessions</span>
              {activeSessionsCount !== null && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold bg-purple-100 text-[#5B4DB7] dark:bg-purple-950/60 dark:text-purple-300">
                  {activeSessionsCount}/5
                </span>
              )}
            </button>
          </div>

          {/* Notifications */}
          {notification && (
            <div className="px-4 sm:px-6 pt-3 shrink-0">
              <div
                className={`p-2.5 rounded-xl border flex items-center gap-2 text-xs animate-in fade-in ${
                  notification.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                }`}
              >
                {notification.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                )}
                <span>{notification.message}</span>
              </div>
            </div>
          )}

          {/* MAIN BODY (Responsive 3-Column Auto Structure) */}
          <div className="p-4 sm:p-5 space-y-4 flex-1 min-h-0 overflow-y-auto">
            {activeTab === 'sessions' ? (
              <ActiveSessionsPanel
                onSessionCountChange={setActiveSessionsCount}
                onCurrentSessionSignedOut={onClose}
              />
            ) : (
              <>
            {/* LIVE RECORDED SESSIONS & ATTENDANCE TELEMETRY (3 Columns on Desktop, 2 on Tablet, 1 on Mobile) */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Live Recorded Sessions &amp; Telemetry
                </span>
                <span className="text-[10px] text-[#5B4DB7] dark:text-purple-400 font-medium">
                  Updated Live Every Session
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {/* Last Login Time */}
                <div className="p-2.5 sm:p-3 rounded-xl bg-gradient-to-br from-emerald-500/10 via-emerald-500/5 to-transparent border border-emerald-200 dark:border-emerald-900/50 flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400 shrink-0">
                    <LogIn className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10.5px] font-medium text-emerald-800 dark:text-emerald-300">
                      Last Login Time
                    </p>
                    <p className="text-xs font-bold text-slate-900 dark:text-white mt-0.5 truncate">
                      {lastLoginFormatted}
                    </p>
                  </div>
                </div>

                {/* Last Logout Time */}
                <div className="p-2.5 sm:p-3 rounded-xl bg-gradient-to-br from-indigo-500/10 via-indigo-500/5 to-transparent border border-indigo-200 dark:border-indigo-900/50 flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 shrink-0">
                    <LogOut className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10.5px] font-medium text-indigo-800 dark:text-indigo-300">
                      Last Logout Time
                    </p>
                    <p className="text-xs font-bold text-slate-900 dark:text-white mt-0.5 truncate">
                      {lastLogoutFormatted}
                    </p>
                  </div>
                </div>

                {/* Today Work, Break & Attendance Combined */}
                <div className="p-2.5 sm:p-3 rounded-xl bg-gradient-to-br from-teal-500/10 via-amber-500/5 to-transparent border border-teal-200 dark:border-teal-900/50 flex items-center justify-between gap-2 sm:col-span-2 lg:col-span-1">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="p-2 rounded-lg bg-teal-100 dark:bg-teal-900/50 text-teal-600 dark:text-teal-400 shrink-0">
                      <Clock className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10.5px] font-medium text-teal-800 dark:text-teal-300 flex items-center gap-1">
                        Work &amp; Break Today
                        <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
                      </p>
                      <p className="text-xs font-bold text-slate-900 dark:text-white mt-0.5 font-mono truncate">
                        {liveWorking.formatted}{' '}
                        <span className="text-amber-600 dark:text-amber-400 font-semibold">
                          • {user?.todayBreakTime && user.todayBreakTime !== '---' ? user.todayBreakTime : '0m'} brk
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0">
                    <AttendanceStatusBadge status={user.todayAttendanceStatus || 'Present'} size="sm" />
                  </div>
                </div>
              </div>
            </div>

            {/* EDITABLE OR DISPLAY DETAILS */}
            {isEditing ? (
              <form onSubmit={handleSaveProfile} className="space-y-4 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Display Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5B4DB7]/40"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Phone Number
                    </label>
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Enter your phone number"
                      className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5B4DB7]/40"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Personal Email
                    </label>
                    <input
                      type="email"
                      value={personalEmail}
                      onChange={(e) => setPersonalEmail(e.target.value)}
                      placeholder="Enter your personal email"
                      className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5B4DB7]/40"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Gender
                    </label>
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5B4DB7]/40 text-slate-900 dark:text-slate-100"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Date of Birth
                    </label>
                    <input
                      type="date"
                      value={dateOfBirth}
                      onChange={(e) => setDateOfBirth(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5B4DB7]/40 text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Corporate Email (Company Managed)
                    </label>
                    <input
                      type="email"
                      value={user.email}
                      disabled
                      className="w-full px-3 py-2 text-xs bg-slate-100 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-500 cursor-not-allowed"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    disabled={isSaving}
                    className="px-4 py-2 text-xs font-semibold rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="flex items-center gap-2 px-5 py-2 text-xs font-semibold rounded-xl text-white bg-[#5B4DB7] hover:bg-[#4d409d] shadow-xs cursor-pointer"
                  >
                    {isSaving ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="w-3.5 h-3.5" />
                        Save Profile Changes
                      </>
                    )}
                  </button>
                </div>
              </form>
            ) : (
              /* READ-ONLY INFORMATION CARDS (Responsive 3-Column Auto Layout) */
              <div className="space-y-3.5">
                {/* Contact & Personal + Employment Profile (3 cols on Desktop, 2 on Tablet, 1 on Mobile) */}
                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                    Contact, Personal &amp; Employment Details
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                    {/* Corporate Email */}
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 flex items-center gap-2.5">
                      <div className="p-2 rounded-lg bg-purple-100 dark:bg-purple-900/40 text-[#5B4DB7] shrink-0">
                        <Mail className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] text-slate-400">Corporate Email</p>
                        <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">{user.email}</p>
                      </div>
                    </div>

                    {/* Phone Number */}
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 flex items-center gap-2.5">
                      <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/40 text-blue-600 shrink-0">
                        <Phone className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] text-slate-400">Phone Number</p>
                        <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">{user.phone || 'Not specified'}</p>
                      </div>
                    </div>

                    {/* Personal Email */}
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 flex items-center gap-2.5">
                      <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/40 text-amber-600 shrink-0">
                        <Mail className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] text-slate-400">Personal Email</p>
                        <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">{user.personalEmail || 'Not specified'}</p>
                      </div>
                    </div>

                    {/* Date of Birth & Gender */}
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 flex items-center gap-2.5">
                      <div className="p-2 rounded-lg bg-rose-100 dark:bg-rose-900/40 text-rose-600 shrink-0">
                        <UserIcon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] text-slate-400">Gender &amp; DOB</p>
                        <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {user.gender || 'Not specified'} {user.dateOfBirth ? `• ${user.dateOfBirth}` : ''}
                        </p>
                      </div>
                    </div>

                    {/* Department */}
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 flex items-center gap-2.5">
                      <div className="p-2 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 shrink-0">
                        <Briefcase className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] text-slate-400">Department</p>
                        <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {user.department || 'Management'}
                        </p>
                      </div>
                    </div>

                    {/* Designation / Role */}
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 flex items-center gap-2.5">
                      {user.roleLogo ? (
                        <RoleLogoBadge roleName={user.role} roleLogo={user.roleLogo} size="sm" />
                      ) : (
                        <div className="p-2 rounded-lg bg-purple-100 dark:bg-purple-900/40 text-[#5B4DB7] shrink-0">
                          <Briefcase className="w-4 h-4" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-[10px] text-slate-400">Designation / Role</p>
                        <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {user.role || 'System Administrator'}
                        </p>
                      </div>
                    </div>

                    {/* Assigned CRM Access Role */}
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 flex items-center gap-2.5">
                      <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/40 text-blue-600 shrink-0">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] text-slate-400">CRM Access Role</p>
                        <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {user.accessRole || 'Employee'}
                        </p>
                      </div>
                    </div>

                    {/* Joining Date */}
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 flex items-center gap-2.5">
                      <div className="p-2 rounded-lg bg-teal-100 dark:bg-teal-900/40 text-teal-600 shrink-0">
                        <Calendar className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] text-slate-400">Joining Date</p>
                        <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {user.joiningDate || '2024-01-01'}
                        </p>
                      </div>
                    </div>

                    {/* Shift Schedule */}
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 flex items-center gap-2.5 sm:col-span-2 lg:col-span-1">
                      <div className="p-2 rounded-lg bg-purple-100 dark:bg-purple-900/40 text-purple-600 shrink-0">
                        <Clock className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <p className="text-[10px] text-slate-400">Shift Schedule</p>
                          <span className="text-[9.5px] font-medium text-slate-500 bg-slate-200/60 dark:bg-slate-700/60 px-1.5 py-0.2 rounded">
                            15m Grace
                          </span>
                        </div>
                        <p className="font-semibold text-purple-700 dark:text-purple-300 font-mono text-xs truncate">
                          {user.shiftStartTime || '10:00 AM'} – {user.shiftEndTime || '04:00 PM'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
              </>
            )}
          </div>

          {/* Footer Bar */}
          <div className="px-4 sm:px-6 py-2.5 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 shrink-0">
            <span className="text-[11px] text-slate-400">
              TechnoKraft CRM • Authenticated Session
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700/70 rounded-xl transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
    </div>
  );

  return (
    <>
      {createPortal(modalContent, document.body)}

      {/* Embedded Change Password Modal */}
      <ChangePasswordModal
        isOpen={isPasswordModalOpen}
        onClose={() => setIsPasswordModalOpen(false)}
        onSuccess={() => {
          setNotification({
            type: 'success',
            message: 'Password successfully changed and updated in database.',
          });
          setTimeout(() => setNotification(null), 4000);
        }}
      />
    </>
  );
};
