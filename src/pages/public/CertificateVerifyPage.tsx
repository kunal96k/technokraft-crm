import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  ShieldCheck,
  ShieldAlert,
  Search,
  CheckCircle2,
  XCircle,
  Loader2,
  Award,
  Calendar,
  Building2,
  QrCode,
  ArrowLeft,
} from 'lucide-react';
import { BrandLogo } from '../../components/common/BrandLogo';
import { RoleLogoBadge } from '../../components/common/RoleLogoBadge';
import { CertificateVerificationResponse } from '../../types/certificates';
import { verifyCertificatePublic } from '../../services/certificateService';
import { formatDisplayDate } from '../../utils/certificateCanvasRenderer';

export const CertificateVerifyPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialToken = searchParams.get('token') || '';
  const initialCertNo = searchParams.get('certificateNo') || '';

  const [certNoInput, setCertNoInput] = useState(initialCertNo);
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(initialToken || initialCertNo));
  const [result, setResult] = useState<CertificateVerificationResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const runLookup = useCallback(async (params: { token?: string; certificateNo?: string }) => {
    if (!params.token && !params.certificateNo) {
      setResult(null);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setErrorMsg('');
    try {
      const data = await verifyCertificatePublic(params);
      setResult(data);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not reach TechnoKraft verification service.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialToken) {
      runLookup({ token: initialToken });
    } else if (initialCertNo) {
      runLookup({ certificateNo: initialCertNo });
    }
  }, [initialToken, initialCertNo, runLookup]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = certNoInput.trim();
    if (!clean) return;
    setSearchParams({ certificateNo: clean }, { replace: true });
    runLookup({ certificateNo: clean });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-purple-50/40 to-indigo-50/60 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Header */}
      <header className="px-4 sm:px-8 py-4 border-b border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
          <BrandLogo theme="light" size="md" className="dark:hidden" />
          <BrandLogo theme="dark" size="md" className="hidden dark:flex" />
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>CRM Portal Login</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-2xl space-y-5">
          {/* Manual Search Form */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-[#5B4DB7] flex items-center justify-center shrink-0">
                <QrCode className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  Official Certificate Verification
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Verify authenticity using a QR code scan or enter a Certificate ID (e.g. TTS/2026/00001)
                </p>
              </div>
            </div>

            <form onSubmit={handleManualSubmit} className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={certNoInput}
                  onChange={(e) => setCertNoInput(e.target.value)}
                  placeholder="Enter Certificate Number (e.g. TTS/2026/00001)..."
                  className="w-full pl-9 pr-3 py-2.5 text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#5B4DB7]/40"
                />
              </div>
              <button
                type="submit"
                disabled={isLoading}
                className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#5B4DB7] hover:bg-[#4d3fa5] text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                <span>Verify Certificate</span>
              </button>
            </form>
          </div>

          {errorMsg && (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          {isLoading && (
            <div className="p-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm text-center">
              <Loader2 className="w-8 h-8 text-[#5B4DB7] animate-spin mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Validating TechnoKraft Registry Record...
              </p>
            </div>
          )}

          {/* Result Card */}
          {!isLoading && result && (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
              <div
                className={`px-6 py-4 flex items-center justify-between gap-3 ${
                  result.valid
                    ? 'bg-emerald-600 text-white'
                    : result.verificationState === 'REVOKED'
                      ? 'bg-amber-600 text-white'
                      : 'bg-rose-600 text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {result.valid ? (
                    <CheckCircle2 className="w-6 h-6 shrink-0" />
                  ) : result.verificationState === 'REVOKED' ? (
                    <ShieldAlert className="w-6 h-6 shrink-0" />
                  ) : (
                    <XCircle className="w-6 h-6 shrink-0" />
                  )}
                  <div>
                    <h2 className="text-sm sm:text-base font-bold">
                      {result.valid
                        ? 'Authentic Certificate Verified'
                        : result.verificationState === 'REVOKED'
                          ? 'Certificate Revoked'
                          : 'Certificate Not Found'}
                    </h2>
                    <p className="text-xs opacity-90">{result.message}</p>
                  </div>
                </div>
                {result.certificateNumber && (
                  <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-black/20 shrink-0">
                    {result.certificateNumber}
                  </span>
                )}
              </div>

              {(result.valid || result.verificationState === 'REVOKED') && (
                <div className="p-6 space-y-5 text-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <span className="text-[10.5px] uppercase tracking-wider text-slate-400 font-semibold block">
                        Awarded To
                      </span>
                      <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                        {result.recipientName}
                      </h3>
                      <p className="text-xs text-[#5B4DB7] dark:text-purple-300 font-semibold mt-1 flex items-center gap-1.5">
                        <Award className="w-4 h-4" />
                        <span>{result.courseOrRoleName}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70">
                      <RoleLogoBadge
                        roleName={result.courseOrRoleName}
                        roleLogo={result.roleLogo}
                        size="lg"
                      />
                      <div className="text-[11px]">
                        <span className="text-slate-400 block">Track Emblem</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {result.organizationName || 'TechnoKraft Services LLP'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {result.revokeReason && (
                    <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300">
                      <strong>Revocation Notice:</strong> {result.revokeReason}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60">
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> Issue Date
                      </span>
                      <p className="font-semibold text-slate-900 dark:text-white mt-1">
                        {formatDisplayDate(result.issueDate) || result.issueDate || '—'}
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60">
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> Duration
                      </span>
                      <p className="font-semibold text-slate-900 dark:text-white mt-1">
                        {result.startDate && result.endDate
                          ? `${formatDisplayDate(result.startDate)} – ${formatDisplayDate(result.endDate)}`
                          : 'Verified Completion'}
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60">
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1">
                        <Building2 className="w-3 h-3" /> Affiliation / Dept
                      </span>
                      <p className="font-semibold text-slate-900 dark:text-white mt-1 truncate">
                        {result.collegeName || result.department || 'TechnoKraft Services LLP'}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-100 dark:border-slate-800">
                    <span>Total Verifications Recorded: <strong className="font-mono text-slate-600 dark:text-slate-300">{result.verificationCount ?? 1}</strong></span>
                    {result.lastVerifiedAt && <span>Verified: {result.lastVerifiedAt}</span>}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
