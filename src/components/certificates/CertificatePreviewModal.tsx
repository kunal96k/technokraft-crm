import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Download,
  Printer,
  Mail,
  FileText,
  Image as ImageIcon,
  Loader2,
  CheckCircle2,
  ShieldCheck,
  ShieldAlert,
  ExternalLink,
  Copy,
  Check,
  Award,
} from 'lucide-react';
import { CertificateRecord } from '../../types/certificates';
import {
  renderCertificateToCanvas,
  canvasToBlob,
  buildPdfBlobFromCanvas,
  triggerFileDownload,
} from '../../utils/certificateCanvasRenderer';
import { RoleLogoBadge } from '../common/RoleLogoBadge';

interface CertificatePreviewModalProps {
  certificate: CertificateRecord | null;
  isOpen: boolean;
  onClose: () => void;
  onRequestEmail?: (cert: CertificateRecord) => void;
}

export const CertificatePreviewModal: React.FC<CertificatePreviewModalProps> = ({
  certificate,
  isOpen,
  onClose,
  onRequestEmail,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isRendering, setIsRendering] = useState<boolean>(true);
  const [renderError, setRenderError] = useState<string>('');
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [busyAction, setBusyAction] = useState<'pdf' | 'jpg' | 'png' | 'print' | null>(null);

  useEffect(() => {
    if (!isOpen || !certificate) return;
    let cancelled = false;
    setIsRendering(true);
    setRenderError('');

    const runRender = async () => {
      try {
        const renderedCanvas = await renderCertificateToCanvas(certificate, {
          targetCanvas: canvasRef.current,
        });
        if (!cancelled) {
          setPreviewDataUrl(renderedCanvas.toDataURL('image/jpeg', 0.94));
        }
      } catch (err: any) {
        if (!cancelled) {
          setRenderError(err?.message || 'Could not render certificate preview.');
        }
      } finally {
        if (!cancelled) {
          setIsRendering(false);
        }
      }
    };

    runRender();
    return () => {
      cancelled = true;
    };
  }, [isOpen, certificate]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !certificate) return null;

  const safeFileSlug = `${certificate.recipientName || 'Recipient'}-${certificate.certificateNo || 'TTS'}`
    .replace(/[^a-zA-Z0-9._-]+/g, '-');

  const handleDownloadPdf = async () => {
    try {
      setBusyAction('pdf');
      const canvas = canvasRef.current || (await renderCertificateToCanvas(certificate));
      const pdfBlob = buildPdfBlobFromCanvas(canvas);
      triggerFileDownload(pdfBlob, `Certificate-${safeFileSlug}.pdf`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadImage = async (fmt: 'jpg' | 'png') => {
    try {
      setBusyAction(fmt);
      const canvas = canvasRef.current || (await renderCertificateToCanvas(certificate));
      const mime = fmt === 'png' ? 'image/png' : 'image/jpeg';
      const blob = await canvasToBlob(canvas, mime, 0.95);
      triggerFileDownload(blob, `Certificate-${safeFileSlug}.${fmt}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handlePrint = async () => {
    try {
      setBusyAction('print');
      let imgSrc = previewDataUrl;
      if (!imgSrc) {
        const canvas = canvasRef.current || (await renderCertificateToCanvas(certificate));
        imgSrc = canvas.toDataURL('image/jpeg', 0.96);
      }

      const printWindow = window.open('', '_blank', 'width=1120,height=790');
      if (printWindow) {
        printWindow.document.open();
        printWindow.document.write(`
          <!DOCTYPE html>
          <html>
          <head>
            <meta charset="UTF-8" />
            <title>Certificate ${certificate.certificateNo}</title>
            <style>
              @page { size: A4 landscape; margin: 0; }
              * { box-sizing: border-box; margin: 0; padding: 0; }
              html, body {
                width: 100%; height: 100%;
                background: #ffffff;
                display: flex; align-items: center; justify-content: center;
                overflow: hidden;
              }
              img {
                width: 100%; height: 100%;
                max-width: 297mm; max-height: 210mm;
                object-fit: contain;
                display: block;
              }
            </style>
          </head>
          <body>
            <img id="cert-print-img" src="${imgSrc}" alt="Certificate ${certificate.certificateNo}" />
            <script>
              const img = document.getElementById('cert-print-img');
              function triggerPrint() {
                setTimeout(() => { window.focus(); window.print(); }, 180);
              }
              if (img.complete) triggerPrint();
              else img.onload = triggerPrint;
            </script>
          </body>
          </html>
        `);
        printWindow.document.close();
      } else {
        // Fallback if popups are blocked
        window.print();
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyVerifyLink = async () => {
    const link = certificate.verificationUrl || `${window.location.origin}/verify?token=${certificate.verificationToken}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  const isRevoked = String(certificate.status).toUpperCase() === 'REVOKED';
  const localVerifyHref = `/verify?token=${encodeURIComponent(certificate.verificationToken)}`;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-2.5 sm:p-5 bg-slate-950/75 backdrop-blur-xs overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`Certificate Preview - ${certificate.certificateNo}`}
    >
      <div className="w-[96vw] max-w-6xl max-h-[94vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Top Modal Bar */}
        <div className="px-4 sm:px-6 py-3.5 bg-slate-50/90 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <RoleLogoBadge
              roleName={certificate.courseOrRoleName}
              roleLogo={certificate.roleLogo}
              size="md"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                  {certificate.recipientName}
                </h3>
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-lg bg-purple-100 dark:bg-purple-950 text-[#5B4DB7] dark:text-purple-300 border border-purple-200 dark:border-purple-800/60">
                  {certificate.certificateNo}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                    isRevoked
                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                      : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  }`}
                >
                  {isRevoked ? <ShieldAlert className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                  {isRevoked ? 'REVOKED' : 'ISSUED & ACTIVE'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {certificate.courseOrRoleName} • Issued {certificate.issueDate}
                {certificate.roleLogo ? ' • Role Master Emblem Embedded' : ' • No Role Logo Set'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
            <span>Close</span>
          </button>
        </div>

        {/* Canvas Preview Viewport */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 bg-slate-100/80 dark:bg-slate-950 flex flex-col items-center justify-center">
          {renderError ? (
            <div className="p-8 text-center text-rose-600 text-xs bg-white dark:bg-slate-900 rounded-xl border border-rose-200">
              {renderError}
            </div>
          ) : (
            <div className="relative w-full max-w-4xl rounded-xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800 bg-white">
              {isRendering && (
                <div className="absolute inset-0 z-10 bg-white/85 dark:bg-slate-900/85 backdrop-blur-xs flex flex-col items-center justify-center gap-2">
                  <Loader2 className="w-8 h-8 text-[#5B4DB7] animate-spin" />
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Rendering High-DPI Certificate &amp; QR Verification...
                  </p>
                </div>
              )}
              <canvas
                ref={canvasRef}
                className="w-full h-auto block"
              />
            </div>
          )}

          {/* Verification Bar */}
          <div className="w-full max-w-4xl mt-3 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="font-semibold text-slate-700 dark:text-slate-200 shrink-0">Public QR Verify:</span>
              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {certificate.verificationUrl}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyVerifyLink}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                {copiedLink ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
              </button>
              <a
                href={localVerifyHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800 text-[11px] font-semibold text-[#5B4DB7] dark:text-purple-300 hover:bg-purple-100"
              >
                <ExternalLink className="w-3 h-3" />
                <span>Open Verify Page</span>
              </a>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-6 py-3.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5 shrink-0 text-xs">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <Award className="w-3.5 h-3.5 text-[#5B4DB7]" />
            <span>A4 Landscape • 2480×1754 Print Ready</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isRendering || busyAction !== null}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-semibold cursor-pointer shadow-2xs"
            >
              {busyAction === 'pdf' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
              <span>Download PDF</span>
            </button>

            <button
              type="button"
              disabled={isRendering || busyAction !== null}
              onClick={() => handleDownloadImage('jpg')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold cursor-pointer shadow-2xs"
            >
              {busyAction === 'jpg' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              <span>Download JPG</span>
            </button>

            <button
              type="button"
              disabled={isRendering || busyAction !== null}
              onClick={() => handleDownloadImage('png')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
            >
              {busyAction === 'png' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageIcon className="w-3.5 h-3.5" />}
              <span>PNG</span>
            </button>

            <button
              type="button"
              disabled={isRendering || busyAction !== null}
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#5B4DB7] hover:bg-[#4d3fa5] disabled:opacity-50 text-white font-semibold cursor-pointer shadow-2xs"
            >
              {busyAction === 'print' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Printer className="w-3.5 h-3.5" />}
              <span>Print</span>
            </button>

            {onRequestEmail && !isRevoked && (
              <button
                type="button"
                disabled={isRendering || busyAction !== null}
                onClick={() => onRequestEmail(certificate)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold cursor-pointer shadow-2xs"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Send Email</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
