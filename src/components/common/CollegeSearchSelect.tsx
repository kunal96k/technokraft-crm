import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Search,
  ChevronDown,
  Check,
  X,
  Building2,
  Loader2,
  MapPin,
} from 'lucide-react';
import { CollegeOptionDTO } from '../../types/college';
import { fetchCollegeOptions } from '../../services/collegeService';

export interface CollegeSearchSelectProps {
  value?: number | '' | null;
  onChange: (collegeId: number | undefined, option: CollegeOptionDTO | null) => void;
  placeholder?: string;
  includeInternal?: boolean;
  allowAll?: boolean;
  allLabel?: string;
  allowClear?: boolean;
  required?: boolean;
  disabled?: boolean;
  initialLabel?: string;
  initialCode?: string;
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

export const CollegeSearchSelect: React.FC<CollegeSearchSelectProps> = ({
  value = '',
  onChange,
  placeholder = 'Search partner college by name, code, or city...',
  includeInternal = false,
  allowAll = false,
  allLabel = 'All Partner Colleges',
  allowClear = true,
  required = false,
  disabled = false,
  initialLabel,
  initialCode,
  className = '',
  id,
  name,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [isDebouncing, setIsDebouncing] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const [options, setOptions] = useState<CollegeOptionDTO[]>([]);
  const [selectedCache, setSelectedCache] = useState<CollegeOptionDTO | null>(null);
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

  const numericValue =
    value !== '' && value !== null && value !== undefined && !Number.isNaN(Number(value))
      ? Number(value)
      : undefined;

  // Debounce search term by 250ms before hitting backend API
  useEffect(() => {
    setIsDebouncing(true);
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
      setIsDebouncing(false);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Query backend `/api/colleges/options` when dropdown opens or debouncedQuery updates,
  // or to resolve initial selected college ID details
  const queryBackend = useCallback(
    async (query: string, selId?: number) => {
      setIsFetching(true);
      try {
        const res = await fetchCollegeOptions({
          search: query || undefined,
          includeInternal,
          selectedId: selId,
          limit: 30,
        });
        setOptions(res);
        if (selId !== undefined) {
          const hit = res.find((o) => o.id === selId);
          if (hit) setSelectedCache(hit);
        }
      } finally {
        setIsFetching(false);
      }
    },
    [includeInternal]
  );

  // Resolve selected college display when `value` changes externally (Edit/Filter shortcut)
  useEffect(() => {
    if (numericValue === undefined) {
      setSelectedCache(null);
      return;
    }
    const existing = options.find((o) => o.id === numericValue);
    if (existing) {
      setSelectedCache(existing);
      return;
    }
    fetchCollegeOptions({
      includeInternal,
      selectedId: numericValue,
      limit: 20,
    }).then((res) => {
      const hit = res.find((o) => o.id === numericValue);
      if (hit) setSelectedCache(hit);
      if (options.length === 0) setOptions(res);
    });
  }, [numericValue, includeInternal]); // eslint-disable-line react-hooks/exhaustive-deps

  // Re-query backend whenever dropdown opens or debouncedQuery changes
  useEffect(() => {
    if (!isOpen) return;
    queryBackend(debouncedQuery, numericValue);
  }, [isOpen, debouncedQuery, numericValue, queryBackend]);

  // Compute portal dropdown coordinates & close on outside interaction
  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const dropdownWidth = Math.max(rect.width, 300);
    const clampedWidth = Math.min(dropdownWidth, window.innerWidth - 16);
    const left = Math.min(
      Math.max(8, rect.left),
      Math.max(8, window.innerWidth - clampedWidth - 8)
    );
    const spaceBelow = window.innerHeight - rect.bottom - 10;
    const spaceAbove = rect.top - 10;
    const openUpward = spaceBelow < 260 && spaceAbove > spaceBelow;
    const maxHeight = Math.min(340, Math.max(180, openUpward ? spaceAbove : spaceBelow));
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

  const handleSelect = (opt: CollegeOptionDTO | null) => {
    setSelectedCache(opt);
    onChange(opt ? opt.id : undefined, opt);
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
    const total = extraTop + options.length;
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
        const picked = options[highlightedIndex - extraTop];
        if (picked) handleSelect(picked);
      }
    }
  };

  const displayName =
    selectedCache?.collegeName ||
    (numericValue !== undefined ? initialLabel : undefined);
  const displayCode =
    selectedCache?.collegeCode ||
    (numericValue !== undefined ? initialCode : undefined);

  return (
    <div ref={containerRef} className={`relative w-full ${className}`} onKeyDown={handleKeyDown}>
      {/* Hidden input supports native form validation when required */}
      <input
        type="text"
        tabIndex={-1}
        aria-hidden="true"
        id={id}
        name={name}
        required={required}
        value={numericValue !== undefined ? String(numericValue) : ''}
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
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-900 dark:text-white cursor-pointer'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
          {displayName ? (
            <>
              <Building2 className="w-3.5 h-3.5 text-[#5B4DB7] dark:text-purple-400 shrink-0" />
              <span className="font-semibold text-slate-900 dark:text-white truncate">
                {displayName}
              </span>
              {displayCode && (
                <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-purple-50 dark:bg-purple-950/60 text-[#5B4DB7] dark:text-purple-300 border border-purple-200/60 dark:border-purple-800/60 shrink-0">
                  {displayCode}
                </span>
              )}
            </>
          ) : allowAll && numericValue === undefined ? (
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200 truncate">
              <Building2 className="w-3.5 h-3.5 text-[#5B4DB7] shrink-0" />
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
          {allowClear && numericValue !== undefined && !disabled && (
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
              zIndex: 10050,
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
                  placeholder="Type college name, code, city or type..."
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
                <span>
                  {includeInternal ? 'All Active Institutions' : 'Active Partner Colleges Only'}
                </span>
                <span>{options.length} results</span>
              </div>
            </div>

            {/* Typeahead Results */}
            <div
              style={{ maxHeight: Math.max(150, portalStyle.maxHeight - 76) }}
              className="overflow-y-auto p-1.5 space-y-0.5"
            >
              {allowAll && (
                <button
                  type="button"
                  onClick={() => handleSelect(null)}
                  className={`w-full text-left px-2.5 py-2 rounded-lg text-xs flex items-center justify-between transition-colors cursor-pointer ${
                    numericValue === undefined
                      ? 'bg-purple-50 dark:bg-purple-950/40 text-[#5B4DB7] dark:text-purple-300 font-semibold'
                      : highlightedIndex === 0
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{allLabel}</span>
                  {numericValue === undefined && <Check className="w-3.5 h-3.5 text-[#5B4DB7]" />}
                </button>
              )}

              {isFetching && options.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin inline mr-1.5" />
                  Searching colleges...
                </div>
              ) : options.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400">
                  <Building2 className="w-5 h-5 mx-auto mb-1 text-slate-300 dark:text-slate-600" />
                  <p className="font-medium text-slate-600 dark:text-slate-300">No matching colleges found</p>
                  {debouncedQuery && (
                    <p className="text-[10.5px] mt-0.5">No results for &ldquo;{debouncedQuery}&rdquo;</p>
                  )}
                </div>
              ) : (
                options.map((opt, idx) => {
                  const isSelected = numericValue === opt.id;
                  const rowIdx = (allowAll ? 1 : 0) + idx;
                  const isHi = highlightedIndex === rowIdx;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelect(opt)}
                      className={`w-full text-left p-2 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 text-purple-950 dark:text-purple-100'
                          : isHi
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                            : 'hover:bg-slate-100/80 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-slate-900 dark:text-white truncate">
                            <HighlightMatch text={opt.collegeName} query={debouncedQuery} />
                          </span>
                          <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                            <HighlightMatch text={opt.collegeCode} query={debouncedQuery} />
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                          <span>
                            <HighlightMatch text={opt.collegeType} query={debouncedQuery} />
                          </span>
                          {opt.city && (
                            <span className="inline-flex items-center gap-0.5 truncate">
                              <MapPin className="w-2.5 h-2.5 shrink-0" />
                              <HighlightMatch text={opt.city} query={debouncedQuery} />
                            </span>
                          )}
                        </div>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-[#5B4DB7] shrink-0" />}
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
