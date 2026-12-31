import React, { useEffect, useState } from 'react';
import { Award, Shield } from 'lucide-react';
import { buildSafeApiUrl } from '../../utils/urlUtils';

interface RoleLogoBadgeProps {
  roleName?: string | null;
  roleLogo?: string | null;
  isSystemRole?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md' | 'lg' | 'xl', { box: string; icon: string }> = {
  xs: { box: 'w-5 h-5 rounded-md', icon: 'w-3 h-3' },
  sm: { box: 'w-7 h-7 rounded-lg', icon: 'w-3.5 h-3.5' },
  md: { box: 'w-9 h-9 rounded-xl', icon: 'w-4 h-4' },
  lg: { box: 'w-12 h-12 rounded-xl', icon: 'w-6 h-6' },
  xl: { box: 'w-20 h-20 rounded-2xl', icon: 'w-9 h-9' },
};

export const RoleLogoBadge: React.FC<RoleLogoBadgeProps> = ({
  roleName,
  roleLogo,
  isSystemRole = false,
  size = 'sm',
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [roleLogo]);

  const dims = SIZE_CLASSES[size];
  const hasLogo = Boolean(roleLogo && roleLogo.trim()) && !imgError;

  return (
    <div
      className={`${dims.box} flex items-center justify-center shrink-0 overflow-hidden border ${
        hasLogo
          ? 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 p-0.5'
          : isSystemRole
            ? 'bg-purple-50 dark:bg-purple-950/60 border-purple-200/80 dark:border-purple-800/60 text-[#5B4DB7] dark:text-purple-300'
            : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
      } ${className}`}
      title={roleName ? `${roleName} Designation Emblem` : 'Role Emblem'}
    >
      {hasLogo ? (
        <img
          src={buildSafeApiUrl(roleLogo!)}
          alt={roleName ? `${roleName} logo` : 'Role logo'}
          onError={() => setImgError(true)}
          className="w-full h-full object-contain rounded-[inherit]"
        />
      ) : isSystemRole ? (
        <Shield className={dims.icon} />
      ) : (
        <Award className={dims.icon} />
      )}
    </div>
  );
};
