import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Search,
  ChevronDown,
  Check,
  X,
  Briefcase,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { RoleOptionDTO } from '../../types/roles';
import { fetchRoleOptions } from '../../services/roleMasterService';
import { RoleLogoBadge } from './RoleLogoBadge';

export interface RoleSearchSelectProps {
  value?: string | null;
  onChange: (roleName: string, option: RoleOptionDTO | null) => void;
  placeholder?: string;
  includeInactive?: boolean;
  allowAll?: boolean;
  allLabel?: string;
  allowClear?: boolean;
  required?: boolean;
  disabled?: boolean;
  excludeRoleNames?: string[];
  disabledRoleNames?: string[];
  disabledBadgeText?: string;
  extraFallbackNames?: string[];
  className?: string;
  id?: string;
  name?: string;
}

const HighlightMatch: React.FC<{ text?: string; query: string }> = ({ text, query }) => {
  if (!text) return null;
  const q = query.trim();
  if (!q) return <>{text}</>;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return <>{text}</>;
  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + q.length);
  const after = text.slice(idx + q.length);
  return (
    <>
      {before}
      <mark className="bg-purple-200/80 dark:bg-purple-800/70 text-purple-950 dark:text-white rounded px-0.5 font-semibold">
        {match}
      </mark>
      {after}
    </>
  );
};

export const RoleSearchSelect: React.FC<RoleSearchSelectProps> = ({
  value = '',
  onChange,
  placeholder = 'Search designation / role by name or code...',
  includeInactive = false,
  allowAll = false,
  allLabel = 'All Roles & Designations',
  allowClear = false,
  required = false,
  disabled = false,
  excludeRoleNames = [],
  disabledRoleNames = [],
  disabledBadgeText = 'Selected',
  extraFallbackNames = [],
  className = '',
  id,
  name,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [isDebouncing, setIsDebouncing] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const [options, setOptions] = useState<RoleOptionDTO[]>([]);
  const [selectedCache, setSelectedCache] = useState<RoleOptionDTO | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [portalStyle, setPortalStyle] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const trimmedValue = (value || '').trim();

  const excludedSet = useMemo(
    () => new Set(excludeRoleNames.map((n) => n.trim().toLowerCase()).filter(Boolean)),
    [excludeRoleNames]
  );

  const disabledSet = useMemo(
    () => new Set(disabledRoleNames.map((n) => n.trim().toLowerCase()).filter(Boolean)),
    [disabledRoleNames]
  );

  // Debounce search term by 220ms before calling backend Role Master endpoint
  useEffect(() => {
    setIsDebouncing(true);
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
      setIsDebouncing(false);
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const queryBackend = useCallback(
    async (query: string, selName?: string) => {
      setIsFetching(true);
      try {
        const res = await fetchRoleOptions({
          search: query || undefined,
          includeInactive,
          selectedName: selName || undefined,
          limit: 100,
        });
        setOptions(res);
        if (selName) {
          const hit = res.find((o) => o.roleName.trim().toLowerCase() === selName.trim().toLowerCase());
          if (hit) setSelectedCache(hit);
        }
      } catch (err) {
        console.warn('[RoleSearchSelect] Failed to fetch roles from Role Master API:', err);
      } finally {
        setIsFetching(false);
      }
    },
    [includeInactive]
  );

  // Resolve currently selected role's metadata & logo whenever `value` changes externally
  useEffect(() => {
    if (!trimmedValue) {
      setSelectedCache(null);
      return;
    }
    const existing = options.find((o) => o.roleName.trim().toLowerCase() === trimmedValue.toLowerCase());
    if (existing) {
      setSelectedCache(existing);
      return;
    }
    fetchRoleOptions({
      includeInactive: true,
      selectedName: trimmedValue,
      limit: 50,
    })
      .then((res) => {
        const hit = res.find((o) => o.roleName.trim().toLowerCase() === trimmedValue.toLowerCase());
        if (hit) setSelectedCache(hit);
        if (options.length === 0) setOptions(res);
      })
      .catch(() => {
        // Keep silent; trigger still renders trimmedValue
      });
  }, [trimmedValue]); // eslint-disable-line react-hooks/exhaustive-deps

  // Re-query backend whenever dropdown opens or debounced search updates
  useEffect(() => {
    if (!isOpen) return;
    queryBackend(debouncedQuery, trimmedValue || undefined);
  }, [isOpen, debouncedQuery, trimmedValue, queryBackend]);

  // Filter out excluded roles & merge optional extra fallback labels if searching
  const visibleOptions = useMemo(() => {
    const filtered = options.filter(
      (o) => !excludedSet.has((o.roleName || '').trim().toLowerCase())
    );

    if (extraFallbackNames.length > 0) {
      const seen = new Set(filtered.map((o) => o.roleName.trim().toLowerCase()));
      const q = debouncedQuery.toLowerCase();
      extraFallbackNames.forEach((rawName, idx) => {
        const clean = (rawName || '').trim();
        if (!clean) return;
        const lower = clean.toLowerCase();
        if (excludedSet.has(lower) || seen.has(lower)) return;
        if (q && !lower.includes(q)) return;
        seen.add(lower);
        filtered.push({
          id: -(idx + 1),
          roleCode: 'SYS',
          roleName: clean,
          isSystemRole: false,
          isActive: true,
        });
      });
    }

    return filtered;
  }, [options, excludedSet, extraFallbackNames, debouncedQuery]);

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const dropdownWidth = Math.max(rect.width, 280);
    const clampedWidth = Math.min(dropdownWidth, window.innerWidth - 16);
    const left = Math.min(
      Math.max(8, rect.left),
      Math.max(8, window.innerWidth - clampedWidth - 8)
    );
    const spaceBelow = window.innerHeight - rect.bottom - 10;
    const spaceAbove = rect.top - 10;
    const openUpward = spaceBelow < 250 && spaceAbove > spaceBelow;
    const maxHeight = Math.min(340, Math.max(170, openUpward ? spaceAbove : spaceBelow));
    const top = openUpward
      ? Math.max(8, rect.top - Math.min(320, maxHeight) - 6)
      : rect.bottom + 6;

    setPortalStyle({ top, left, width: clampedWidth, maxHeight });
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();
    setSearchQuery('');
    setDebouncedQuery('');
    setHighlightedIndex(-1);
    const t = setTimeout(() => searchInputRef.current?.focus({ preventScroll: true }), 40);

    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!dropdownRef.current || !dropdownRef.current.contains(target))
      ) {
        setIsOpen(false);
      }
    };
    const onResizeOrScroll = (e: Event) => {
      if (dropdownRef.current && e.target instanceof Node && dropdownRef.current.contains(e.target)) {
        return;
      }
      updatePosition();
    };
    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('resize', onResizeOrScroll);
    window.addEventListener('scroll', onResizeOrScroll, true);
    return () => {
      clearTimeout(t);
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('resize', onResizeOrScroll);
      window.removeEventListener('scroll', onResizeOrScroll, true);
    };
  }, [isOpen, updatePosition]);

  const handleSelect = (opt: RoleOptionDTO | null) => {
    if (opt && disabledSet.has(opt.roleName.trim().toLowerCase())) {
      return;
    }
    setSelectedCache(opt);
    onChange(opt ? opt.roleName : '', opt);
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (!isOpen) {
      if (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === ' ') {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }
    const extraTop = allowAll ? 1 : 0;
    const total = extraTop + visibleOptions.length;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1 < total ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 >= 0 ? prev - 1 : total - 1));
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
    } else if (e.key === 'Enter' && highlightedIndex >= 0 && highlightedIndex < total) {
      e.preventDefault();
      if (allowAll && highlightedIndex === 0) {
        handleSelect(null);
      } else {
        const picked = visibleOptions[highlightedIndex - extraTop];
        if (picked) handleSelect(picked);
      }
    }
  };

  const displayName = selectedCache?.roleName || trimmedValue;
  const displayLogo =
    selectedCache && selectedCache.roleName.trim().toLowerCase() === trimmedValue.toLowerCase()
      ? selectedCache.roleLogo
      : undefined;
  const isDisplaySystem =
    selectedCache && selectedCache.roleName.trim().toLowerCase() === trimmedValue.toLowerCase()
      ? selectedCache.isSystemRole
      : false;

  return (
    <div ref={containerRef} className={`relative w-full ${className}`} onKeyDown={handleKeyDown}>
      {/* Hidden input to participate in native HTML5 form validation if required */}
      <input
        type="text"
        tabIndex={-1}
        aria-hidden="true"
        id={id}
        name={name}
        required={required}
        value={trimmedValue}
        onChange={() => {}}
        className="sr-only"
      />

      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-xs rounded-xl border transition-all ${
          disabled
            ? 'bg-slate-100 dark:bg-slate-800/60 border-slate-200 dark:border-slate-800 text-slate-500 cursor-not-allowed'
            : isOpen
              ? 'bg-white dark:bg-slate-900 border-[#5B4DB7] dark:border-purple-500 ring-2 ring-[#5B4DB7]/20 text-slate-900 dark:text-white shadow-xs cursor-pointer'
              : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-900 dark:text-white cursor-pointer'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
          {displayName ? (
            <>
              <RoleLogoBadge
                roleName={displayName}
                roleLogo={displayLogo}
                isSystemRole={isDisplaySystem}
                size="xs"
              />
              <span className="font-semibold text-slate-900 dark:text-white truncate">
                {displayName}
              </span>
              {selectedCache?.isActive === false && (
                <span className="px-1.5 py-0.2 rounded text-[9.5px] font-semibold bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 shrink-0">
                  Inactive
                </span>
              )}
            </>
          ) : allowAll && !trimmedValue ? (
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200 truncate">
              <Briefcase className="w-3.5 h-3.5 text-[#5B4DB7] shrink-0" />
              <span className="font-medium truncate">{allLabel}</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-slate-400 dark:text-slate-500 truncate">
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{placeholder}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0 text-slate-400">
          {allowClear && trimmedValue && !disabled && (
            <span
              role="button"
              tabIndex={0}
              title="Clear selection"
              onClick={(e) => {
                e.stopPropagation();
                handleSelect(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  handleSelect(null);
                }
              }}
              className="p-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isOpen ? 'rotate-180 text-[#5B4DB7]' : ''}`} />
        </div>
      </button>

      {isOpen &&
        portalStyle &&
        createPortal(
          <div
            ref={dropdownRef}
            style={{
              position: 'fixed',
              top: portalStyle.top,
              left: portalStyle.left,
              width: portalStyle.width,
              zIndex: 10060,
            }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-100"
          >
            {/* Debounced Backend Search Header */}
            <div className="p-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60">
              <div className="relative">
                {isDebouncing || isFetching ? (
                  <Loader2 className="w-3.5 h-3.5 text-[#5B4DB7] dark:text-purple-400 absolute left-2.5 top-1/2 -translate-y-1/2 animate-spin pointer-events-none" />
                ) : (
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                )}
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Type role or designation name..."
                  className="w-full pl-8 pr-7 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#5B4DB7]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between px-1 pt-1.5 text-[10px] text-slate-400">
                <span>Role Master Database</span>
                <span>{visibleOptions.length} roles</span>
              </div>
            </div>

            {/* Results List */}
            <div
              style={{ maxHeight: Math.max(150, portalStyle.maxHeight - 76) }}
              className="overflow-y-auto p-1.5 space-y-0.5"
            >
              {allowAll && (
                <button
                  type="button"
                  onClick={() => handleSelect(null)}
                  className={`w-full text-left px-2.5 py-2 rounded-lg text-xs flex items-center justify-between transition-colors cursor-pointer ${
                    !trimmedValue
                      ? 'bg-purple-50 dark:bg-purple-950/40 text-[#5B4DB7] dark:text-purple-300 font-semibold'
                      : highlightedIndex === 0
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{allLabel}</span>
                  {!trimmedValue && <Check className="w-3.5 h-3.5 text-[#5B4DB7]" />}
                </button>
              )}

              {isFetching && visibleOptions.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin inline mr-1.5" />
                  Searching roles in database...
                </div>
              ) : visibleOptions.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400">
                  <Briefcase className="w-5 h-5 mx-auto mb-1 text-slate-300 dark:text-slate-600" />
                  <p className="font-medium text-slate-600 dark:text-slate-300">No matching roles found</p>
                  {debouncedQuery && (
                    <p className="text-[10.5px] mt-0.5">No results for &ldquo;{debouncedQuery}&rdquo;</p>
                  )}
                </div>
              ) : (
                visibleOptions.map((opt, idx) => {
                  const isSelected = trimmedValue.toLowerCase() === opt.roleName.trim().toLowerCase();
                  const isRowDisabled = disabledSet.has(opt.roleName.trim().toLowerCase());
                  const rowIdx = (allowAll ? 1 : 0) + idx;
                  const isHi = highlightedIndex === rowIdx;

                  return (
                    <button
                      key={`${opt.id}-${opt.roleName}`}
                      type="button"
                      disabled={isRowDisabled}
                      onClick={() => handleSelect(opt)}
                      className={`w-full text-left p-2 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors ${
                        isRowDisabled
                          ? 'opacity-55 cursor-not-allowed bg-slate-50/70 dark:bg-slate-800/30 text-slate-400'
                          : isSelected
                            ? 'bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 text-purple-950 dark:text-purple-100 cursor-pointer'
                            : isHi
                              ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white cursor-pointer'
                              : 'hover:bg-slate-100/80 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <RoleLogoBadge
                          roleName={opt.roleName}
                          roleLogo={opt.roleLogo}
                          isSystemRole={opt.isSystemRole}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-slate-900 dark:text-white truncate">
                              <HighlightMatch text={opt.roleName} query={debouncedQuery} />
                            </span>
                            {opt.roleCode && opt.roleCode !== 'SYS' && (
                              <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                                <HighlightMatch text={opt.roleCode} query={debouncedQuery} />
                              </span>
                            )}
                            {opt.isSystemRole && (
                              <span
                                title="System Protected Role"
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9px] font-semibold bg-purple-100 dark:bg-purple-950/70 text-[#5B4DB7] dark:text-purple-300 shrink-0"
                              >
                                <ShieldCheck className="w-2.5 h-2.5" />
                                System
                              </span>
                            )}
                            {opt.isActive === false && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 shrink-0">
                                Inactive
                              </span>
                            )}
                            {isRowDisabled && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 shrink-0">
                                {disabledBadgeText}
                              </span>
                            )}
                          </div>
                          {opt.description && (
                            <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                              {opt.description}
                            </p>
                          )}
                        </div>
                      </div>
                      {isSelected && !isRowDisabled && <Check className="w-4 h-4 text-[#5B4DB7] shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
