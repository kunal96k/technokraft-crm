import React from 'react';
import { Eye } from 'lucide-react';

export const DEFAULT_MAX_TABLE_WORDS = 15;
export const DEFAULT_MAX_TABLE_CHARS = 115;

export interface TruncatedTextResult {
  displayText: string;
  isTruncated: boolean;
  wordCount: number;
  rawText: string;
}

/**
 * Truncates long or multi-line cell text cleanly after `maxWords` words (default 15)
 * or `maxChars` characters so CRM tables keep uniform row heights.
 */
export function truncateByWords(
  value?: string | null,
  maxWords: number = DEFAULT_MAX_TABLE_WORDS,
  maxChars: number = DEFAULT_MAX_TABLE_CHARS
): TruncatedTextResult {
  if (value === null || value === undefined) {
    return { displayText: '', isTruncated: false, wordCount: 0, rawText: '' };
  }
  const rawText = String(value).trim();
  if (!rawText) {
    return { displayText: '', isTruncated: false, wordCount: 0, rawText: '' };
  }

  const hasMultipleLines = /\r?\n/.test(rawText);
  const normalized = rawText.replace(/\s+/g, ' ').trim();
  const words = normalized ? normalized.split(' ') : [];

  const exceedsWords = words.length > maxWords;
  const exceedsChars = normalized.length > maxChars;

  if (!exceedsWords && !exceedsChars && !hasMultipleLines) {
    return {
      displayText: normalized,
      isTruncated: false,
      wordCount: words.length,
      rawText,
    };
  }

  let preview = exceedsWords ? words.slice(0, maxWords).join(' ') : normalized;
  if (preview.length > maxChars) {
    preview = preview.slice(0, maxChars).trimEnd();
  }

  return {
    displayText: `${preview}...`,
    isTruncated: true,
    wordCount: words.length,
    rawText,
  };
}

interface TruncatedTextCellProps {
  text?: string | null;
  maxWords?: number;
  maxChars?: number;
  emptyFallback?: React.ReactNode;
  className?: string;
  onViewDetails?: () => void;
  showInlineViewButton?: boolean;
  viewButtonLabel?: string;
}

export const TruncatedTextCell: React.FC<TruncatedTextCellProps> = ({
  text,
  maxWords = DEFAULT_MAX_TABLE_WORDS,
  maxChars = DEFAULT_MAX_TABLE_CHARS,
  emptyFallback = '—',
  className = '',
  onViewDetails,
  showInlineViewButton = true,
  viewButtonLabel = 'View',
}) => {
  const { displayText, isTruncated, rawText } = truncateByWords(text, maxWords, maxChars);

  if (!rawText) {
    return <span className="text-slate-400">{emptyFallback}</span>;
  }

  if (!isTruncated) {
    return <span className={className}>{displayText}</span>;
  }

  return (
    <span className={`inline-flex flex-wrap items-center gap-1.5 min-w-0 max-w-full ${className}`}>
      <span className="break-words line-clamp-2" title={rawText}>
        {displayText}
      </span>
      {onViewDetails && showInlineViewButton && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onViewDetails();
          }}
          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/60 hover:bg-purple-100 dark:hover:bg-purple-900/60 text-[#5B4DB7] dark:text-purple-300 border border-purple-200/70 dark:border-purple-800/70 text-[10px] font-semibold shrink-0 cursor-pointer transition-colors"
          title="Open full details"
        >
          <Eye className="w-2.5 h-2.5" />
          <span>{viewButtonLabel}</span>
        </button>
      )}
    </span>
  );
};
