import jsPDF from 'jspdf';
import templateImageUrl from '../assets/certificates/technokraft-certificate-template.jpg';
import { CertificateRecord } from '../types/certificates';
import { fetchAuthorizedAssetBlobUrl } from '../services/certificateService';

const BASE_W = 3508;
const BASE_H = 2481;
const TARGET_W = 2480;
const TARGET_H = 1754;
const S = TARGET_W / BASE_W;

const FONT_STACK = '"Century Gothic", "Plus Jakarta Sans", "Montserrat", "Segoe UI", Arial, sans-serif';

function loadHtmlImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function fitTextSingleLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  startSizePx: number,
  minSizePx: number,
  maxWidthPx: number,
  weight = 'bold'
): string {
  let size = startSizePx;
  ctx.font = `${weight} ${Math.round(size)}px ${FONT_STACK}`;
  while (size > minSizePx && ctx.measureText(text).width > maxWidthPx) {
    size -= 2;
    ctx.font = `${weight} ${Math.round(size)}px ${FONT_STACK}`;
  }
  return ctx.font;
}

export function formatDisplayDate(isoDate?: string | null): string {
  if (!isoDate) return '';
  const match = String(isoDate).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return isoDate;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const d = new Date(year, month, day);
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export interface RenderCertificateOptions {
  targetCanvas?: HTMLCanvasElement | null;
}

/**
 * Pure client-side high-DPI renderer for TechnoKraft Certificates.
 * Avoids hidden iframes and CORS canvas taint by loading QR & Role Master logos via authorized blob URLs.
 */
export async function renderCertificateToCanvas(
  cert: CertificateRecord,
  options: RenderCertificateOptions = {}
): Promise<HTMLCanvasElement> {
  const canvas = options.targetCanvas || document.createElement('canvas');
  canvas.width = TARGET_W;
  canvas.height = TARGET_H;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context');
  }

  const blobUrlsToRevoke: string[] = [];

  try {
    // Wait briefly for web fonts if browser supports FontFaceSet
    if (typeof document !== 'undefined' && 'fonts' in document) {
      try {
        await (document as any).fonts.ready;
      } catch {
        // continue gracefully
      }
    }

    const qrPromise = cert.qrImageUrl
      ? fetchAuthorizedAssetBlobUrl(cert.qrImageUrl).then(async (blobUrl) => {
          if (!blobUrl) return null;
          blobUrlsToRevoke.push(blobUrl);
          return loadHtmlImage(blobUrl);
        })
      : Promise.resolve(null);

    const logoPromise = cert.roleLogo
      ? fetchAuthorizedAssetBlobUrl(cert.roleLogo).then(async (blobUrl) => {
          if (!blobUrl) return null;
          blobUrlsToRevoke.push(blobUrl);
          return loadHtmlImage(blobUrl);
        })
      : Promise.resolve(null);

    const [bgImg, qrImg, roleLogoImg] = await Promise.all([
      loadHtmlImage(templateImageUrl),
      qrPromise,
      logoPromise,
    ]);

    ctx.clearRect(0, 0, TARGET_W, TARGET_H);

    // 1. Draw official cleaned template artwork
    if (bgImg) {
      ctx.drawImage(bgImg, 0, 0, TARGET_W, TARGET_H);
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, TARGET_W, TARGET_H);
    }

    const LEFT_X = 500 * S;
    const MAX_TEXT_W = 2250 * S;

    // 2. Recipient Name (between "hereby certifies that" and "has successfully completed")
    const recipientUpper = (cert.recipientName || 'RECIPIENT NAME').toUpperCase();
    ctx.font = fitTextSingleLine(ctx, recipientUpper, 94 * S, 40 * S, MAX_TEXT_W, '700');
    ctx.fillStyle = '#DC2626';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(recipientUpper, LEFT_X, 955 * S);

    // 3. Designation / Course Title (below "has successfully completed internship on")
    const courseUpper = (cert.courseOrRoleName || 'INTERNSHIP PROGRAM').toUpperCase();
    ctx.font = fitTextSingleLine(ctx, courseUpper, 74 * S, 32 * S, MAX_TEXT_W, '700');
    ctx.fillStyle = '#DC2626';
    ctx.fillText(courseUpper, LEFT_X, 1235 * S);

    // 4. Internship / Program Duration
    const startDisplay = formatDisplayDate(cert.startDate);
    const endDisplay = formatDisplayDate(cert.endDate);
    if (startDisplay && endDisplay) {
      const durationText = `for the duration from ${startDisplay} to ${endDisplay}`;
      ctx.font = fitTextSingleLine(ctx, durationText, 42 * S, 24 * S, MAX_TEXT_W, '600');
      ctx.fillStyle = '#334155';
      ctx.fillText(durationText, LEFT_X, 1345 * S);
    } else if (startDisplay) {
      const durationText = `commencing from ${startDisplay}`;
      ctx.font = fitTextSingleLine(ctx, durationText, 42 * S, 24 * S, MAX_TEXT_W, '600');
      ctx.fillStyle = '#334155';
      ctx.fillText(durationText, LEFT_X, 1345 * S);
    }

    // 5. Issue Date inside bottom grey bar next to "DATE:"
    const issueDisplay = formatDisplayDate(cert.issueDate);
    if (issueDisplay) {
      ctx.font = `700 ${Math.round(35 * S)}px ${FONT_STACK}`;
      ctx.fillStyle = '#1E293B';
      ctx.textAlign = 'left';
      ctx.fillText(issueDisplay, 1995 * S, 2145 * S);
    }

    // 6. Structured Certificate Number (below grey bar, above copyright)
    if (cert.certificateNo) {
      ctx.font = `700 ${Math.round(38 * S)}px ${FONT_STACK}`;
      ctx.fillStyle = '#1E293B';
      ctx.textAlign = 'left';
      ctx.fillText(`Certificate Number: ${cert.certificateNo}`, 509 * S, 2236 * S);
    }

    // 7. Designation / Role Master Logo (clean aspect-ratio contain inside bottom-right showcase zone)
    if (roleLogoImg && roleLogoImg.naturalWidth > 0) {
      const boxX = 2360 * S;
      const boxY = 1835 * S;
      const boxW = 470 * S;
      const boxH = 300 * S;

      const scale = Math.min(boxW / roleLogoImg.naturalWidth, boxH / roleLogoImg.naturalHeight);
      const drawW = roleLogoImg.naturalWidth * scale;
      const drawH = roleLogoImg.naturalHeight * scale;
      const drawX = boxX + (boxW - drawW) / 2;
      const drawY = boxY + (boxH - drawH) / 2;

      ctx.drawImage(roleLogoImg, drawX, drawY, drawW, drawH);
    }

    // 8. QR Verification Code & "SCAN TO VERIFY" label
    if (qrImg && qrImg.naturalWidth > 0) {
      const qrBoxX = 2915 * S;
      const qrBoxY = 1825 * S;
      const qrSize = 315 * S;
      const pad = 16 * S;

      ctx.save();
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = Math.max(1.5, 2 * S);
      ctx.beginPath();
      ctx.roundRect(qrBoxX - pad, qrBoxY - pad, qrSize + pad * 2, qrSize + pad * 2, 16 * S);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.drawImage(qrImg, qrBoxX, qrBoxY, qrSize, qrSize);

      ctx.font = `700 ${Math.round(25 * S)}px ${FONT_STACK}`;
      ctx.fillStyle = '#334155';
      ctx.textAlign = 'center';
      ctx.fillText('SCAN TO VERIFY', qrBoxX + qrSize / 2, qrBoxY + qrSize + pad + 32 * S);
    }

    // 9. Right-aligned Verification URL on footer row
    let verifyDisplay = 'https://crm.technokraftservices.com/verify';
    if (cert.verificationUrl) {
      verifyDisplay = cert.verificationUrl.split('?')[0];
    }
    ctx.font = `600 ${Math.round(24 * S)}px ${FONT_STACK}`;
    ctx.fillStyle = '#475569';
    ctx.textAlign = 'right';
    ctx.fillText(`Verify online: ${verifyDisplay}`, 3250 * S, 2296 * S);

    // 10. Visual Watermark if certificate is Revoked
    if (String(cert.status).toUpperCase() === 'REVOKED') {
      ctx.save();
      ctx.translate(TARGET_W / 2, TARGET_H / 2);
      ctx.rotate(-0.32);
      ctx.font = `800 ${Math.round(180 * S)}px ${FONT_STACK}`;
      ctx.fillStyle = 'rgba(220, 38, 38, 0.22)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('REVOKED', 0, 0);
      ctx.restore();
    }

    return canvas;
  } finally {
    blobUrlsToRevoke.forEach((u) => {
      try {
        URL.revokeObjectURL(u);
      } catch {
        // ignore
      }
    });
  }
}

export async function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: 'image/jpeg' | 'image/png' = 'image/jpeg',
  quality = 0.94
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to encode certificate image'));
      },
      mimeType,
      quality
    );
  });
}

export function buildPdfBlobFromCanvas(canvas: HTMLCanvasElement): Blob {
  const dataUrl = canvas.toDataURL('image/jpeg', 0.96);
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });
  doc.addImage(dataUrl, 'JPEG', 0, 0, 297, 210, undefined, 'FAST');
  return doc.output('blob');
}

export function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
