import React, { useRef, useState, useEffect, useLayoutEffect, useCallback } from 'react';
import {
  Download,
  Printer,
  Award,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  X,
  FileText,
  ShieldCheck,
  Eye,
} from 'lucide-react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { sanitizeClonedDocumentForPdf, getSafeHtml2CanvasScale, downloadJsPdfReliably } from '../utils/pdfColorCompat';
import { AcademicDocumentData, SchoolSettings } from '../types';
import { toBanglaNumber } from '../utils/formatters';
import { KI_RAG_KORLA_MATRA_BASE64 } from '../utils/kiRagKorlaFontBase64';
import {
  EMBEDDED_LOGO_DATA_URI,
  EMBEDDED_BISMILLAH_DATA_URI,
  EMBEDDED_ARABIC_NAME_TERRACOTTA_DATA_URI,
  EMBEDDED_ARABIC_NAME_NAVY_DATA_URI,
  EMBEDDED_CERTIFICATE_BORDER_DATA_URI,
  waitForElementImagesReady,
} from '../utils/offlineBrandingAssets';
import { isAbortError } from '../utils/errorHelpers';

interface PrintableDocumentProps {
  data: AcademicDocumentData;
  settings: SchoolSettings;
  onClose?: () => void;
}

// Global in-memory cache for fonts
let cachedSolaimanLipiBase64: string | null = null;
const cachedKiRagKorlaMatraBase64: string = KI_RAG_KORLA_MATRA_BASE64;

// Immediately ensure KiRagKorlaMatra FontFace is loaded into browser document.fonts using in-memory Base64 (no cancellable network request)
if (typeof document !== 'undefined' && 'fonts' in document) {
  try {
    const ragKorlaFontFace = new FontFace(
      'KiRagKorlaMatra',
      `url(data:font/ttf;base64,${KI_RAG_KORLA_MATRA_BASE64})`
    );
    ragKorlaFontFace.load().then((loaded) => {
      document.fonts.add(loaded);
    }).catch((err) => {
      if (!isAbortError(err)) {
        console.warn('FontFace KiRagKorlaMatra registration notice:', err);
      }
    });
  } catch (e) {
    console.warn('FontFace API not available:', e);
  }
}

interface SpreadBengaliLineProps {
  text: string;
  fontFamily: string;
  fontWeight: number;
  textSizeClass: string;
  targetScaleX: number;
  strokeStyle?: string;
  textShadow?: string;
  containerClassName?: string;
  color?: string;
}

/**
 * Measures each Bengali word's natural unscaled width and sizes its flex wrapper to
 * (naturalWidth * scaleX) so CSS `transform: scaleX(...)` expands glyphs evenly
 * without distorting inter-word gaps — ensuring middle words like "ও" sit centered
 * between their left and right neighbors in both preview and html2canvas PDF output.
 */
const SpreadBengaliLine: React.FC<SpreadBengaliLineProps> = ({
  text,
  fontFamily,
  fontWeight,
  textSizeClass,
  targetScaleX,
  strokeStyle,
  textShadow,
  containerClassName = '',
  color = '#15803D',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const words = text.trim().split(/\s+/).filter(Boolean);
  const wordsKey = words.join('\u0000');

  const [layout, setLayout] = useState<{ widths: number[]; scaleX: number } | null>(null);

  const measure = useCallback(() => {
    const container = containerRef.current;
    if (!container || words.length <= 1) {
      setLayout(null);
      return;
    }

    const containerStyle = window.getComputedStyle(container);
    const padLeft = parseFloat(containerStyle.paddingLeft) || 0;
    const padRight = parseFloat(containerStyle.paddingRight) || 0;
    const rawContainerWidth = parseFloat(containerStyle.width) || container.clientWidth;
    const availableWidth = rawContainerWidth - padLeft - padRight;

    const rawWidths = words.map((_, i) => {
      const el = wordRefs.current[i];
      if (!el) return 0;
      const w = parseFloat(window.getComputedStyle(el).width);
      return Number.isFinite(w) && w > 0 ? w : el.offsetWidth;
    });

    if (rawWidths.some((w) => w <= 0) || availableWidth <= 0) return;

    const totalRawWidth = rawWidths.reduce((sum, w) => sum + w, 0);
    const minTotalGap = (words.length - 1) * 6;
    const maxSafeScaleX =
      totalRawWidth > 0 ? Math.max(1.0, (availableWidth - minTotalGap) / totalRawWidth) : targetScaleX;
    const effectiveScaleX = Math.min(targetScaleX, maxSafeScaleX);

    setLayout((prev) => {
      if (
        prev &&
        Math.abs(prev.scaleX - effectiveScaleX) < 0.002 &&
        prev.widths.length === rawWidths.length &&
        prev.widths.every((w, i) => Math.abs(w - rawWidths[i]) < 0.25)
      ) {
        return prev;
      }
      return { widths: rawWidths, scaleX: effectiveScaleX };
    });
  }, [wordsKey, words.length, fontFamily, fontWeight, textSizeClass, targetScaleX]);

  useLayoutEffect(() => {
    measure();
  }, [measure]);

  useEffect(() => {
    let cancelled = false;
    const remeasure = () => {
      if (!cancelled) measure();
    };

    if (typeof document !== 'undefined' && 'fonts' in document) {
      document.fonts.ready.then(remeasure).catch(() => {});
      document.fonts.addEventListener?.('loadingdone', remeasure);
    }

    const t = window.setTimeout(remeasure, 180);
    window.addEventListener('resize', remeasure);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      ro = new ResizeObserver(remeasure);
      ro.observe(containerRef.current);
    }

    return () => {
      cancelled = true;
      window.clearTimeout(t);
      window.removeEventListener('resize', remeasure);
      if (typeof document !== 'undefined' && 'fonts' in document) {
        document.fonts.removeEventListener?.('loadingdone', remeasure);
      }
      ro?.disconnect();
    };
  }, [measure]);

  if (words.length <= 1) {
    const singleWordScaleX = Math.min(targetScaleX, 1.18);
    return (
      <div
        className={`w-full text-center select-text py-0 my-0 whitespace-nowrap ${containerClassName}`}
        style={{
          color,
          fontFamily,
          fontWeight,
          letterSpacing: '0px',
        }}
      >
        <span
          className={`${textSizeClass} whitespace-nowrap inline-block`}
          style={{
            fontFamily,
            fontWeight,
            letterSpacing: '0px',
            transform: singleWordScaleX !== 1.0 ? `scaleX(${singleWordScaleX})` : undefined,
            transformOrigin: 'center',
            WebkitTextStroke: strokeStyle,
            paintOrder: 'stroke fill',
            textShadow,
          }}
        >
          {text}
        </span>
      </div>
    );
  }

  const activeScaleX = layout ? layout.scaleX : targetScaleX;

  return (
    <div
      ref={containerRef}
      className={`w-full flex justify-between items-center select-text py-0 my-0 whitespace-nowrap ${containerClassName}`}
      style={{
        color,
        fontFamily,
        fontWeight,
        letterSpacing: '0px',
      }}
    >
      {words.map((w, idx) => (
        <span
          key={`${w}-${idx}`}
          style={
            layout
              ? {
                  width: `${(layout.widths[idx] * layout.scaleX).toFixed(2)}px`,
                  display: 'inline-block',
                  overflow: 'visible',
                  flexShrink: 0,
                }
              : {
                  display: 'inline-block',
                  overflow: 'visible',
                  flexShrink: 0,
                }
          }
        >
          <span
            ref={(el) => {
              wordRefs.current[idx] = el;
            }}
            className={`${textSizeClass} whitespace-nowrap inline-block`}
            style={{
              width: 'max-content',
              fontFamily,
              fontWeight,
              letterSpacing: '0px',
              transform: activeScaleX !== 1.0 ? `scaleX(${activeScaleX})` : undefined,
              transformOrigin: layout
                ? 'left center'
                : idx === 0
                ? 'left center'
                : idx === words.length - 1
                ? 'right center'
                : 'center',
              WebkitTextStroke: strokeStyle,
              paintOrder: 'stroke fill',
              textShadow,
            }}
          >
            {w}
          </span>
        </span>
      ))}
    </div>
  );
};

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

async function getSolaimanLipiBase64(): Promise<string | null> {
  if (cachedSolaimanLipiBase64) return cachedSolaimanLipiBase64;
  try {
    const res = await fetch('/fonts/SolaimanLipi.ttf');
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    cachedSolaimanLipiBase64 = arrayBufferToBase64(buf);
    return cachedSolaimanLipiBase64;
  } catch (e: any) {
    if (e?.name === 'AbortError' || e?.message?.includes('aborted')) {
      return null;
    }
    console.warn('Could not fetch SolaimanLipi.ttf for embedding:', e);
    return null;
  }
}

export const PrintableDocument: React.FC<PrintableDocumentProps> = ({
  data,
  settings,
  onClose,
}) => {
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [pdfMessage, setPdfMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [previewZoom, setPreviewZoom] = useState<'full_page' | 'fit' | '100' | '85'>(() =>
    data.docType === 'academic_certificate' ? 'fit' : 'full_page'
  );

  const previewContainerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number>(0);
  const [viewportHeight, setViewportHeight] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerHeight : 820
  );

  useEffect(() => {
    if (!previewContainerRef.current) return;
    const updateSize = () => {
      if (previewContainerRef.current) {
        const parentW = previewContainerRef.current.parentElement?.clientWidth;
        const selfW = previewContainerRef.current.clientWidth;
        const w = parentW && parentW > 0 ? parentW : selfW;
        if (w > 0) {
          setContainerWidth(w);
        }
      }
      if (typeof window !== 'undefined') {
        setViewportHeight(window.innerHeight);
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    if (previewContainerRef.current.parentElement) {
      ro.observe(previewContainerRef.current.parentElement);
    }
    ro.observe(previewContainerRef.current);
    window.addEventListener('resize', updateSize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, [data.docType]);

  useEffect(() => {
    if (data.docType === 'academic_certificate') {
      setPreviewZoom('fit');
    } else {
      setPreviewZoom('full_page');
    }
  }, [data.docType]);

  useEffect(() => {
    getSolaimanLipiBase64().catch(() => {});
    if (document.fonts) {
      document.fonts.load('28px Runethia').catch(() => {});
      document.fonts.load('28px SolaimanLipi').catch(() => {});
      document.fonts.load('28px Amiri').catch(() => {});
      document.fonts.load('38px KiRagKorlaMatra').catch(() => {});
      document.fonts.load('60px KiRagKorlaMatra').catch(() => {});
      document.fonts.load('60px "FL Rag Korla Matra Unicode"').catch(() => {});
      document.fonts.load('34px SutonnySushreeMJ').catch(() => {});
      document.fonts.load('60px SutonnySushreeMJ').catch(() => {});
    }
  }, []);

  const getDocTypeBadge = (type: string) => {
    switch (type) {
      case 'transfer_certificate':
        return 'ছাড়পত্র / TRANSFER CERTIFICATE';
      case 'testimonial':
        return 'প্রত্যয়নপত্র / TESTIMONIAL';
      case 'academic_certificate':
        return 'শিক্ষাগত সনদপত্র / ACADEMIC CERTIFICATE';
      case 'application':
        return 'প্রাতিষ্ঠানিক আবেদনপত্র / OFFICIAL APPLICATION';
      default:
        return 'অফিশিয়াল ডকুমেন্ট / OFFICIAL DOCUMENT';
    }
  };

  const getDocTitleBengali = (type: string) => {
    switch (type) {
      case 'transfer_certificate':
        return 'ছাড়পত্র';
      case 'testimonial':
        return 'প্রত্যয়নপত্র / প্রশংসাপত্র';
      case 'academic_certificate':
        return 'শিক্ষাগত যোগ্যতা ও ফলাফল সনদপত্র';
      case 'application':
        return 'প্রাতিষ্ঠানিক আবেদনপত্র';
      default:
        return 'প্রাতিষ্ঠানিক প্রত্যয়ন';
    }
  };

  // High-Resolution Single-Page A4 PDF Generation with Font Embedding & Baseline Lift
  const handleDownloadPdf = async () => {
    if (isGeneratingPdf) return;
    setIsGeneratingPdf(true);
    setPdfMessage({
      type: 'info',
      text: 'সোলায়মানলিপি (SolaimanLipi) ও আরবি ফন্ট এমবেড করে A4 ডকুমেন্ট পিডিএফ তৈরি হচ্ছে...',
    });

    const originalFillText = CanvasRenderingContext2D.prototype.fillText;
    const originalStrokeText = CanvasRenderingContext2D.prototype.strokeText;
    let clonedFillText: any = null;
    let clonedStrokeText: any = null;
    let clonedViewCtx: any = null;

    try {
      const element = document.getElementById('academic-doc-content-node');
      if (!element) {
        throw new Error('ডকুমেন্ট উপাদানটি খুঁজে পাওয়া যায়নি');
      }

      if (document.fonts) {
        try {
          await Promise.allSettled([
            document.fonts.load('16px SolaimanLipi'),
            document.fonts.load('16px Amiri'),
            document.fonts.load('28px Runethia'),
            document.fonts.load('40px Runethia'),
            document.fonts.load('38px KiRagKorlaMatra'),
            document.fonts.load('60px KiRagKorlaMatra'),
            document.fonts.load('60px "FL Rag Korla Matra Unicode"'),
            document.fonts.load('34px SutonnySushreeMJ'),
            document.fonts.load('60px SutonnySushreeMJ'),
            document.fonts.ready,
          ]);
        } catch (fontErr) {
          console.warn('Font loading check notice:', fontErr);
        }
      }

      await Promise.allSettled([
        waitForElementImagesReady(element, 4000),
        new Promise((resolve) => setTimeout(resolve, 180)),
      ]);

      const isCertificate = data.docType === 'academic_certificate';
      // Precision baseline lift to ensure canvas text aligns cleanly with borders, images, and inline SVGs
      const computeBaselineAdjustment = (ctx: CanvasRenderingContext2D): number => {
        try {
          const fontStr = ctx.font || '';
          const match = fontStr.match(/(\d+(?:\.\d+)?)\s*px/i);
          const fontSize = match ? parseFloat(match[1]) : 13;
          if (isCertificate) {
            // Gentle proportional lift keeps Certificate headings, English script, address & signatures aligned with borders/images
            return Math.max(3.5, Math.min(7.5, fontSize * 0.14 + 1.8));
          }
          return Math.max(5.8, Math.min(9.5, fontSize * 0.25 + 3.8));
        } catch {
          return isCertificate ? 4.5 : 7.0;
        }
      };

      CanvasRenderingContext2D.prototype.fillText = function (text, x, y, maxWidth) {
        const offset = computeBaselineAdjustment(this);
        const adjustedY = typeof y === 'number' ? y - offset : y;
        if (maxWidth !== undefined) {
          return originalFillText.call(this, text, x, adjustedY, maxWidth);
        }
        return originalFillText.call(this, text, x, adjustedY);
      };

      CanvasRenderingContext2D.prototype.strokeText = function (text, x, y, maxWidth) {
        const offset = computeBaselineAdjustment(this);
        const adjustedY = typeof y === 'number' ? y - offset : y;
        if (maxWidth !== undefined) {
          return originalStrokeText.call(this, text, x, adjustedY, maxWidth);
        }
        return originalStrokeText.call(this, text, x, adjustedY);
      };

      const canvas = await html2canvas(element, {
        scale: getSafeHtml2CanvasScale(element, 2.0),
        useCORS: true,
        allowTaint: true,
        scrollX: 0,
        scrollY: 0,
        backgroundColor: '#ffffff',
        logging: false,
        onclone: (clonedDoc, clonedElement) => {
          sanitizeClonedDocumentForPdf(clonedDoc, clonedElement);

          if (clonedDoc && (clonedDoc as any).defaultView && (clonedDoc as any).defaultView.CanvasRenderingContext2D) {
            clonedViewCtx = (clonedDoc as any).defaultView.CanvasRenderingContext2D.prototype;
            clonedFillText = clonedViewCtx.fillText;
            clonedStrokeText = clonedViewCtx.strokeText;
            clonedViewCtx.fillText = CanvasRenderingContext2D.prototype.fillText;
            clonedViewCtx.strokeText = CanvasRenderingContext2D.prototype.strokeText;
          }

          const isCertificate = data.docType === 'academic_certificate';
          const docWidthMm = isCertificate ? 297 : 210;
          const docHeightMm = isCertificate ? 210 : 297;

          if (clonedElement) {
            if (clonedElement.parentElement) {
              clonedElement.parentElement.style.transform = 'none';
              clonedElement.parentElement.style.margin = '0';
              clonedElement.parentElement.style.padding = '0';
            }
            clonedElement.style.width = `${docWidthMm}mm`;
            clonedElement.style.minWidth = `${docWidthMm}mm`;
            clonedElement.style.maxWidth = `${docWidthMm}mm`;
            clonedElement.style.height = `${docHeightMm}mm`;
            clonedElement.style.minHeight = `${docHeightMm}mm`;
            clonedElement.style.maxHeight = `${docHeightMm}mm`;
            clonedElement.style.boxSizing = 'border-box';
            clonedElement.style.overflow = 'hidden';
            clonedElement.style.margin = '0';
            clonedElement.style.transform = 'none';

            const badge = clonedElement.querySelector('#doc-title-badge') as HTMLElement | null;
            if (badge) {
              badge.style.display = 'inline-flex';
              badge.style.alignItems = 'center';
              badge.style.justifyContent = 'center';
              badge.style.height = '28px';
              badge.style.padding = '0px 28px';
              badge.style.lineHeight = 'normal';
              badge.style.boxSizing = 'border-box';
              badge.style.backgroundColor = '#0F2756';
              badge.style.color = '#FFFFFF';
              badge.style.border = '1.5px solid #0F2756';
            }
          }
        },
      });

      const imgData = canvas.toDataURL('image/png', 0.95);
      const docWidthMm = isCertificate ? 297 : 210;
      const docHeightMm = isCertificate ? 210 : 297;

      const pdf = new jsPDF({
        orientation: isCertificate ? 'landscape' : 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });

      const solaimanBase64 = await getSolaimanLipiBase64();
      if (solaimanBase64) {
        try {
          pdf.addFileToVFS('SolaimanLipi.ttf', solaimanBase64);
          pdf.addFont('SolaimanLipi.ttf', 'SolaimanLipi', 'normal');
          pdf.setFont('SolaimanLipi');
        } catch (embedErr) {
          console.warn('jsPDF font embedding notice:', embedErr);
        }
      }

      pdf.addImage(imgData, 'PNG', 0, 0, docWidthMm, docHeightMm, undefined, 'FAST');

      while (pdf.getNumberOfPages() > 1) {
        pdf.deletePage(pdf.getNumberOfPages());
      }

      const safeStudentName = (data.studentName || 'Student').trim().replace(/[/\\?%*:|"<>]/g, '_').replace(/\s+/g, '_');
      const safeType = data.docType;
      const safeMemo = (data.memoNo || '01').replace(/[/\\?%*:|"<>]/g, '_').replace(/\s+/g, '_');
      const fileName = `${safeType}_${safeStudentName}_${safeMemo}.pdf`;

      downloadJsPdfReliably(pdf, fileName);

      setPdfMessage({ type: 'success', text: `ডকুমেন্ট পিডিএফ সফলভাবে তৈরি হয়েছে (${fileName})` });
      setTimeout(() => setPdfMessage(null), 5000);
    } catch (error: any) {
      if (isAbortError(error)) {
        return;
      }
      console.error('PDF Download Error:', error);
      setPdfMessage({
        type: 'error',
        text: `পিডিএফ তৈরি করতে ত্রুটি: ${error?.message || 'অনুগ্রহ করে উপরের "প্রিন্ট" বাটনে চাপ দিন'}`,
      });
      setTimeout(() => setPdfMessage(null), 6000);
    } finally {
      CanvasRenderingContext2D.prototype.fillText = originalFillText;
      CanvasRenderingContext2D.prototype.strokeText = originalStrokeText;
      if (clonedViewCtx && clonedFillText) {
        clonedViewCtx.fillText = clonedFillText;
        clonedViewCtx.strokeText = clonedStrokeText;
      }
      setIsGeneratingPdf(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const isCert = data.docType === 'academic_certificate';
  // Exact pixel base size at 96 DPI (297mm = 1122.52px, 210mm = 793.7px)
  const baseDocWidth = isCert ? 1122.5 : 793.7;
  const baseDocHeight = isCert ? 793.7 : 1122.5;

  const effectiveContainerWidth =
    containerWidth > 0
      ? containerWidth
      : typeof window !== 'undefined'
      ? Math.max(320, window.innerWidth > 1024 ? (window.innerWidth - 80) * 0.64 : window.innerWidth - 32)
      : baseDocWidth;

  const widthFitScale = Math.min(1.0, Math.max(0.2, (effectiveContainerWidth - 8) / baseDocWidth));
  const availableViewportHeight = Math.max(360, viewportHeight - 180);
  const heightFitScale = Math.min(1.0, Math.max(0.2, availableViewportHeight / baseDocHeight));

  const computedScale =
    previewZoom === '100'
      ? 1.0
      : previewZoom === '85'
      ? 0.85
      : previewZoom === 'full_page'
      ? Math.min(widthFitScale, heightFitScale)
      : widthFitScale;

  const currentScale = computedScale;
  const containerHeightPx = Math.round(baseDocHeight * currentScale);
  const containerWidthPx = Math.round(baseDocWidth * currentScale);

  return (
    <div className="flex flex-col items-center w-full">
      {/* Top Action Ribbon (Hidden in Print) */}
      <div className="w-full max-w-4xl bg-slate-900 text-white px-4 sm:px-6 py-3 rounded-t-2xl flex flex-wrap items-center justify-between gap-3 print:hidden border-b border-slate-800 shadow-md">
        <div className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-emerald-400 shrink-0" />
          <div>
            <span className="font-bold text-sm block">
              {getDocTitleBengali(data.docType)} — অফিসিয়াল A4 ফরম্যাট
            </span>
            <span className="text-[11px] text-slate-400">
              {data.studentName} | শ্রেণি: {data.className} | রোল: {toBanglaNumber(data.roll || '—')}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleDownloadPdf}
            disabled={isGeneratingPdf}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-bold text-xs transition cursor-pointer shadow-sm"
            title="ডকুমেন্ট সরাসরি এ-৪ পিডিএফ হিসেবে ডাউনলোড করুন"
          >
            {isGeneratingPdf ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>তৈরি হচ্ছে...</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>⬇ এক ক্লিকে PDF ডাউনলোড</span>
              </>
            )}
          </button>

          <button
            onClick={handlePrint}
            disabled={isGeneratingPdf}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition cursor-pointer shadow-sm"
            title="সরাসরি প্রিন্ট করুন"
          >
            <Printer className="w-4 h-4" />
            <span>🖨 প্রিন্ট</span>
          </button>

          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition cursor-pointer ml-1"
              title="বন্ধ করুন"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Feedback Message Banner */}
      {pdfMessage && (
        <div
          className={`w-full max-w-4xl px-4 py-2 text-xs font-semibold flex items-center justify-between print:hidden border-b ${
            pdfMessage.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : pdfMessage.type === 'error'
              ? 'bg-rose-50 text-rose-800 border-rose-200'
              : 'bg-blue-50 text-blue-800 border-blue-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {pdfMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : pdfMessage.type === 'error' ? (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            ) : (
              <Loader2 className="w-4 h-4 animate-spin text-blue-600 shrink-0" />
            )}
            <span>{pdfMessage.text}</span>
          </div>
          <button onClick={() => setPdfMessage(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Zoom / View Mode Control Bar (সব ডকুমেন্ট—ছাড়পত্র, প্রত্যয়নপত্র, সনদপত্র ও আবেদনপত্র এক নজরে দেখার জন্য) */}
      <div className="w-full bg-slate-800 text-white px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-700/60 print:hidden text-xs">
        <div className="flex items-center gap-2">
          <Eye className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="font-semibold text-slate-200">
            {data.docType === 'academic_certificate'
              ? 'সনদপত্র প্রিভিউ স্কেল (সম্পূর্ণ স্ক্রিনে দেখুন):'
              : data.docType === 'transfer_certificate'
              ? 'ছাড়পত্র প্রিভিউ স্কেল (এক নজরে দেখুন):'
              : data.docType === 'testimonial'
              ? 'প্রত্যয়নপত্র প্রিভিউ স্কেল (এক নজরে দেখুন):'
              : 'ডকুমেন্ট প্রিভিউ স্কেল (এক নজরে দেখুন):'}
          </span>
        </div>
        <div className="flex flex-wrap items-center bg-slate-900/80 p-0.5 rounded-lg border border-slate-700 gap-0.5">
          <button
            type="button"
            onClick={() => setPreviewZoom('full_page')}
            className={`px-2.5 py-1 rounded-md font-bold transition flex items-center gap-1 cursor-pointer ${
              previewZoom === 'full_page'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
            title="উপর থেকে নিচ পর্যন্ত পুরো পাতা এক নজরে দেখুন (স্ক্রল করতে হবে না)"
          >
            <span>👁️ এক নজরে পুরোটা</span>
          </button>
          <button
            type="button"
            onClick={() => setPreviewZoom('fit')}
            className={`px-2.5 py-1 rounded-md font-bold transition flex items-center gap-1 cursor-pointer ${
              previewZoom === 'fit'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
            title="স্ক্রিনের প্রস্থ অনুযায়ী ফিট করে পড়ুন"
          >
            <span>📱 প্রস্থে ফিট</span>
          </button>
          <button
            type="button"
            onClick={() => setPreviewZoom('85')}
            className={`px-2.5 py-1 rounded-md font-bold transition flex items-center gap-1 cursor-pointer ${
              previewZoom === '85'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
            title="৮৫% সাইজ"
          >
            <span>🔍 ৮৫%</span>
          </button>
          <button
            type="button"
            onClick={() => setPreviewZoom('100')}
            className={`px-2.5 py-1 rounded-md font-bold transition flex items-center gap-1 cursor-pointer ${
              previewZoom === '100'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
            title="১০০% আসল A4 প্রিন্ট সাইজ"
          >
            <span>🔍 ১০০%</span>
          </button>
        </div>
      </div>

      {/* Dynamic Fit Container: No surrounding grey void, fits 100% on screen at single glance without dragging */}
      <div
        ref={previewContainerRef}
        className={`w-full bg-slate-100/40 p-0 sm:p-0.5 rounded-xl border border-slate-200/60 flex ${
          previewZoom === 'fit' || previewZoom === 'full_page' ? 'justify-center' : 'justify-start xl:justify-center'
        } items-start print:p-0 print:bg-white print:border-none print:overflow-visible transition-all`}
        style={{
          overflowX: previewZoom === 'fit' || previewZoom === 'full_page' ? 'hidden' : 'auto',
          overflowY: 'hidden',
          minHeight: previewZoom === 'fit' || previewZoom === 'full_page' ? `${containerHeightPx}px` : undefined,
          height: previewZoom === 'fit' || previewZoom === 'full_page' ? `${containerHeightPx}px` : undefined,
        }}
      >
        <div
          className="print:transform-none shrink-0"
          style={{
            width: `${containerWidthPx}px`,
            height: `${containerHeightPx}px`,
            position: 'relative',
            overflow: 'hidden',
            margin: '0 auto',
          }}
        >
          <div
            className="text-left origin-top-left print:transform-none"
            style={{
              width: `${baseDocWidth}px`,
              minWidth: `${baseDocWidth}px`,
              maxWidth: `${baseDocWidth}px`,
              height: `${baseDocHeight}px`,
              minHeight: `${baseDocHeight}px`,
              maxHeight: `${baseDocHeight}px`,
              transform: `scale(${currentScale})`,
              transformOrigin: 'top left',
              position: 'absolute',
              top: 0,
              left: 0,
            }}
          >
        {/*
          Exact A4 Printable Node
          If docType === 'academic_certificate': Landscape 297mm x 210mm (Matching user uploaded reference photo)
          If docType !== 'academic_certificate': Portrait 210mm x 297mm (Standard Transcript/TC/Testimonial)
        */}
        {data.docType === 'academic_certificate' ? (
          /* =========================================================================
             LANDSCAPE CERTIFICATE LAYOUT (হুবহু সংযুক্ত রেফারেন্স ছবির মতো এ৪ ল্যান্ডস্কেপ সনদপত্র)
             ========================================================================= */
          <div
            id="academic-doc-content-node"
            className="w-[297mm] min-w-[297mm] max-w-[297mm] h-[210mm] min-h-[210mm] max-h-[210mm] shrink-0 mx-auto bg-white text-slate-900 box-border print:w-full print:h-full print:border-none relative select-none overflow-hidden font-solaiman shadow-sm border border-slate-300 print:shadow-none print:border-none"
            style={{
              width: '297mm',
              minWidth: '297mm',
              maxWidth: '297mm',
              height: '210mm',
              minHeight: '210mm',
              maxHeight: '210mm',
              boxSizing: 'border-box',
              backgroundColor: '#FFFFFF',
              color: '#0F172A',
              border: '1.5px solid #1E293B',
              overflow: 'hidden',
              position: 'relative',
            }}
          >
            {/* The Certificate Frame positioned with exact outer margin: right gap double the left gap */}
            <div
              className="absolute flex flex-col justify-between box-border overflow-hidden"
              style={{
                top: '8.5mm',
                bottom: '9.5mm',
                left: '8mm',
                right: '16mm',
                backgroundColor: '#FEF8DE',
                padding: '5.5mm 9.5mm 6mm 9.5mm',
                border: '2px solid #854D0E',
                boxShadow: 'inset 0 0 0 1px #92400E, 0 0 0 1px #B45309',
              }}
            >
              {/* 100% Authentic Ornate Certificate Border Frame (Lossless Inline Data URI for instant offline rendering) */}
              <img
                src={EMBEDDED_CERTIFICATE_BORDER_DATA_URI}
                alt="Ornate Certificate Frame"
                className="absolute inset-0 w-full h-full object-fill pointer-events-none z-0 select-none"
                style={{
                  width: '100%',
                  height: '100%',
                }}
              />

              {/* Central Watermark Logo (Directly fulfilling user's "Logo" note in photo - Perfect 1:1 Square) */}
              <div className="absolute top-[52%] left-[50%] -translate-x-1/2 -translate-y-1/2 pointer-events-none opacity-[0.17] select-none z-0">
                <img
                  src={EMBEDDED_LOGO_DATA_URI}
                  alt="Madrasah Crest Watermark"
                  className="w-[360px] h-[360px] aspect-square object-contain"
                  style={{
                    aspectRatio: '1 / 1',
                    objectFit: 'contain',
                  }}
                />
              </div>

              {/* 1. TOP HEADER: Institution Crest & 5 Typography Lines (Fixed Print Scale) */}
              <div className="relative z-10 w-full flex items-center pt-0.5 pb-1">
                {/* Left: Madrasah Crest Logo (একচুয়াল সাইজ, নিখুঁত বর্গাকার ১:১ অনুপাত) */}
                <div
                  className="w-[154px] h-[154px] aspect-square shrink-0 flex items-center justify-center p-0 mr-3"
                  style={{
                    aspectRatio: '1 / 1',
                  }}
                >
                  <img
                    src={EMBEDDED_LOGO_DATA_URI}
                    alt="মাদরাসা লোগো"
                    className="w-full h-full aspect-square object-contain block mx-auto"
                    style={{
                      aspectRatio: '1 / 1',
                      objectFit: 'contain',
                    }}
                  />
                </div>

                {/* Right: Typography Stack (সম্পূর্ণ এজ-টু-এজ জাস্টিফায়েড, নিখুঁত ভারসাম্য, সুষম রো গ্যাপ ও পিডিএফ ওভারল্যাপিং মুক্ত) */}
                <div className="flex-1 min-w-0 flex flex-col justify-center space-y-0 pr-0">
                  {/* 1. Official Elongated Bismillah */}
                  <div className="flex justify-center items-center pb-0.5 select-none">
                    <img
                      src={EMBEDDED_BISMILLAH_DATA_URI}
                      alt="بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ"
                      className="h-[19px] w-auto max-w-[360px] object-contain block mx-auto"
                      style={{
                        filter: 'sepia(0.85) hue-rotate(-25deg) brightness(0.65)',
                      }}
                    />
                  </div>

                  {/* 2. Arabic Calligraphy in Warm Deep Terracotta */}
                  <div className="w-full h-[34px] select-none flex items-center mt-0.5 mb-0 pl-3.5">
                    <img
                      src={EMBEDDED_ARABIC_NAME_TERRACOTTA_DATA_URI}
                      alt="مدرسة دار الإحسان وروضة الأطفال"
                      className="w-full h-[34px] object-fill block"
                      style={{
                        imageRendering: '-webkit-optimize-contrast',
                      }}
                    />
                  </div>

                  {/* 3. Bengali Madrasa Name (SutonnySushreeMJ Default + Optional FontLipi / SolaimanLipi) */}
                  {(() => {
                    const fullBn =
                      data.madrasaNameBnOverride?.trim() ||
                      settings.name?.trim() ||
                      'দারুল ইহসান মাদরাসা ও কিন্ডারগার্টেন';
                    const fontChoice = data.madrasaNameBnFont || 'sutonny_sushree_mj';
                    const isSolaiman = fontChoice === 'solaiman_lipi';
                    const isRagKorla = fontChoice === 'ki_rag_korla_matra';
                    const bnFontFamily = isSolaiman
                      ? "'SolaimanLipi', 'Noto Serif Bengali', serif"
                      : isRagKorla
                      ? "'KiRagKorlaMatra', 'FL Rag Korla Matra Unicode', 'SolaimanLipi', serif"
                      : "'SutonnySushreeMJ', 'SolaimanLipi', 'Noto Serif Bengali', serif";

                    const spacingMode = data.madrasaNameBnSpacing || 'compact';
                    const scaleX =
                      spacingMode === 'compact'
                        ? isSolaiman
                          ? 1.12
                          : isRagKorla
                          ? 1.2
                          : 1.3
                        : spacingMode === 'balanced'
                        ? isSolaiman
                          ? 1.06
                          : isRagKorla
                          ? 1.1
                          : 1.16
                        : 1.0;

                    const textSizeClass = isRagKorla
                      ? 'text-[56px] font-normal'
                      : 'text-[51px] font-bold';
                    const strokeStyle = isSolaiman
                      ? '0.35px #15803D'
                      : isRagKorla
                      ? '0.25px #15803D'
                      : undefined;
                    const boldTextShadow = undefined;

                    return (
                      <SpreadBengaliLine
                        text={fullBn}
                        fontFamily={bnFontFamily}
                        fontWeight={isRagKorla ? 400 : 700}
                        textSizeClass={textSizeClass}
                        targetScaleX={scaleX}
                        strokeStyle={strokeStyle}
                        textShadow={boldTextShadow}
                        containerClassName="leading-none -mt-[7px] pl-1.5 pr-1"
                        color="#15803D"
                      />
                    );
                  })()}

                  {/* 4. English Madrasa Name (Word-by-word natural kerning so html2canvas never fragments cursive ligatures) */}
                  {(() => {
                    const fullEn =
                      data.madrasaNameEnOverride?.trim() ||
                      settings.englishName?.trim() ||
                      'Darul Ihsan Madrasah & Kindergarten';
                    const normalizedEn = fullEn
                      .replace(/\s+&\s+/g, ' & ')
                      .replace(/\s+and\s+/gi, ' & ')
                      .trim();
                    const enWords = normalizedEn.split(/\s+/).filter(Boolean);

                    return (
                      <div
                        className={`w-full flex ${
                          enWords.length > 1 ? 'justify-between' : 'justify-center'
                        } items-center select-text pt-[4px] pb-[2px] mt-0 mb-0 leading-none font-normal pl-2.5 pr-1`}
                        style={{
                          fontFamily: "'Runethia', 'Playfair Display', cursive, serif",
                          fontWeight: 400,
                          color: '#1E3A8A',
                          letterSpacing: '0px',
                          wordSpacing: 'normal',
                        }}
                      >
                        {enWords.map((word, idx) => {
                          const isAmp = word === '&';
                          return (
                            <span
                              key={`${word}-${idx}`}
                              className={`${
                                isAmp
                                  ? 'text-[34px] px-1'
                                  : 'text-[38px]'
                              } font-normal whitespace-nowrap inline-block`}
                              style={{
                                fontFamily: "'Runethia', 'Playfair Display', cursive, serif",
                                fontWeight: 400,
                                letterSpacing: '0px',
                                wordSpacing: 'normal',
                                WebkitTextStroke: '0.45px #1E3A8A',
                                paintOrder: 'stroke fill',
                              }}
                            >
                              {word}
                            </span>
                          );
                        })}
                      </div>
                    );
                  })()}

                  {/* 5. Address & Mobile Numbers (Synced automatically from Settings, fixed print size) */}
                  {(() => {
                    const overrideAddr = data.madrasaAddressOverride?.trim() || '';
                    const overrideHasMobile = overrideAddr.includes('মোবাইল');
                    const certAddressText = overrideAddr
                      ? overrideHasMobile
                        ? overrideAddr.split('মোবাইল')[0].replace(/[।|,\s]+$/, '') + '।'
                        : overrideAddr
                      : settings.address?.trim()
                      ? settings.address.trim().replace(/[।|,\s]+$/, '') + '।'
                      : 'চেয়ারম্যানগলি, খালপাড়, পতেঙ্গা, চট্টগ্রাম।';
                    const certPhoneText =
                      overrideAddr && overrideHasMobile
                        ? 'মোবাইল' + overrideAddr.split('মোবাইল')[1]
                        : settings.phone?.trim()
                        ? `মোবাইল: ${toBanglaNumber(settings.phone.trim())}`
                        : 'মোবাইল: ০১৮২৩১৮৬১৬৯, ০১৮২৬৫৩২৬০৪';

                    return (
                      <div
                        className="w-full flex justify-between items-center select-text text-[19.5px] font-bold text-slate-900 mt-[5px] pt-0 pb-0.5 leading-snug"
                        style={{ letterSpacing: '0px', wordSpacing: 'normal' }}
                      >
                        <span
                          className="whitespace-nowrap"
                          style={{ WebkitTextStroke: '0.35px #0F172A', letterSpacing: '0px', wordSpacing: 'normal' }}
                        >
                          {certAddressText}
                        </span>
                        <div className="flex items-center justify-center gap-1.5 px-2.5 select-none shrink-0" aria-hidden="true">
                          <span
                            className="inline-block rounded-full"
                            style={{ width: '24px', height: '1.5px', backgroundColor: '#166534' }}
                          ></span>
                          <svg
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="#DCFCE7"
                            stroke="#15803D"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            style={{ display: 'block', flexShrink: 0 }}
                          >
                            <circle cx="12" cy="12" r="2.8" fill="#15803D" />
                            <path d="M12 2.5c1.8 0 3 1.6 2.5 3.6-.3 1.2-1.4 2.1-2.5 2.4-1.1-.3-2.2-1.2-2.5-2.4-.5-2 .7-3.6 2.5-3.6Z" />
                            <path d="M12 21.5c1.8 0 3-1.6 2.5-3.6-.3-1.2-1.4-2.1-2.5-2.4-1.1.3-2.2 1.2-2.5 2.4-.5 2 .7 3.6 2.5 3.6Z" />
                            <path d="M2.5 12c0-1.8 1.6-3 3.6-2.5 1.2.3 2.1 1.4 2.4 2.5-.3 1.1-1.2 2.2-2.4 2.5-2 .5-3.6-.7-3.6-2.5Z" />
                            <path d="M21.5 12c0-1.8-1.6-3-3.6-2.5-1.2.3-2.1 1.4-2.4 2.5.3 1.1 1.2 2.2 2.4 2.5 2 .5 3.6-.7 3.6-2.5Z" />
                          </svg>
                          <span
                            className="inline-block rounded-full"
                            style={{ width: '24px', height: '1.5px', backgroundColor: '#166534' }}
                          ></span>
                        </div>
                        <span
                          className="whitespace-nowrap"
                          style={{ WebkitTextStroke: '0.35px #0F172A', letterSpacing: '0px', wordSpacing: 'normal' }}
                        >
                          {certPhoneText}
                        </span>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* 2. CERTIFICATE TITLE (সনদপত্র - Regal SutonnySushreeMJ with ornamental bronze underline + Serial No) */}
              <div className="relative z-10 flex flex-col items-center justify-center mt-1 mb-1 select-text">
                {data.memoNo && (
                  <div
                    className="absolute left-8 top-1/2 -translate-y-1/2 text-[13.5px] font-bold whitespace-nowrap"
                    style={{ color: '#475569', letterSpacing: '0px' }}
                  >
                    ক্রমিক নং: <span style={{ color: '#0F172A' }}>{toBanglaNumber(data.memoNo)}</span>
                  </div>
                )}
                <span
                  className="font-sutonny-sushree text-[49px] font-bold tracking-normal inline-block leading-[1.08] select-text"
                  style={{
                    color: '#854D0E',
                    fontFamily: "'SutonnySushreeMJ', 'SolaimanLipi', 'Noto Serif Bengali', serif",
                    fontWeight: 700,
                    letterSpacing: '0px',
                    wordSpacing: 'normal',
                    textShadow: '0.3px 0.3px 0px rgba(133, 77, 14, 0.18)',
                  }}
                >
                  {data.certificateTitle || 'সনদপত্র'}
                </span>
                {/* Subtle Ornamental Bronze Underline Divider */}
                <div className="flex items-center justify-center gap-2 mt-1" aria-hidden="true">
                  <span
                    className="inline-block rounded-full"
                    style={{ width: '74px', height: '1.5px', backgroundColor: '#B45309' }}
                  ></span>
                  <svg width="10" height="10" viewBox="0 0 12 12" fill="#854D0E" style={{ display: 'block' }}>
                    <polygon points="6,0 12,6 6,12 0,6" />
                  </svg>
                  <span
                    className="inline-block rounded-full"
                    style={{ width: '74px', height: '1.5px', backgroundColor: '#B45309' }}
                  ></span>
                </div>
              </div>

              {/* 3. MAIN BODY (Expert Typographic Hierarchy + Smooth Dotted Fill Baselines) */}
              <div className="relative z-10 w-full flex-1 flex flex-col justify-between px-8 pt-2.5 pb-2 select-text">
                {/* LINE 1: নাম : ................................ [ ফাতেমা আক্তার সুফিয়া ] ................................ */}
                <div className="flex items-baseline w-full leading-normal">
                  <span className="shrink-0 text-[18.5px] font-semibold" style={{ color: '#334155', letterSpacing: '0px' }}>
                    নাম :
                  </span>
                  <span
                    className="shrink-0 mx-2 inline-block"
                    style={{ width: '48px', borderBottom: '1.75px dotted #64748B', height: '4px' }}
                  ></span>
                  <span className="shrink-0 text-[22px] font-bold px-2" style={{ color: '#0F2756', letterSpacing: '0px' }}>
                    {data.studentName || 'ফাতেমা আক্তার সুফিয়া'}
                  </span>
                  <span
                    className="flex-1 ml-2 inline-block"
                    style={{ borderBottom: '1.75px dotted #64748B', height: '4px' }}
                  ></span>
                </div>

                {/* LINE 2: পিতা : ............ [ শরীফ হোসেন ] ............ মাতা : ............ [ পারুল আক্তার ] ............ */}
                <div className="flex items-baseline w-full leading-normal">
                  <span className="shrink-0 text-[18.5px] font-semibold" style={{ color: '#334155', letterSpacing: '0px' }}>
                    পিতা :
                  </span>
                  <span
                    className="shrink-0 mx-2 inline-block"
                    style={{ width: '32px', borderBottom: '1.75px dotted #64748B', height: '4px' }}
                  ></span>
                  <span className="shrink-0 text-[20.5px] font-bold px-1.5" style={{ color: '#0F172A', letterSpacing: '0px' }}>
                    {data.fatherName || 'শরীফ হোসেন'}
                  </span>
                  <span
                    className="flex-1 mx-2 inline-block"
                    style={{ borderBottom: '1.75px dotted #64748B', height: '4px' }}
                  ></span>
                  <span className="shrink-0 text-[18.5px] font-semibold pl-2" style={{ color: '#334155', letterSpacing: '0px' }}>
                    মাতা :
                  </span>
                  <span
                    className="shrink-0 mx-2 inline-block"
                    style={{ width: '32px', borderBottom: '1.75px dotted #64748B', height: '4px' }}
                  ></span>
                  <span className="shrink-0 text-[20.5px] font-bold px-1.5" style={{ color: '#0F172A', letterSpacing: '0px' }}>
                    {data.motherName || 'পারুল আক্তার'}
                  </span>
                  <span
                    className="flex-1 ml-2 inline-block max-w-[120px]"
                    style={{ borderBottom: '1.75px dotted #64748B', height: '4px' }}
                  ></span>
                </div>

                {/* LINE 3: উপজেলা/থানা : ........ [ ফরিদগঞ্জ ] ............ জেলা : ........ [ চাঁদপুর ] ............ */}
                <div className="flex items-baseline w-full leading-normal">
                  <span className="shrink-0 text-[18.5px] font-semibold" style={{ color: '#334155', letterSpacing: '0px' }}>
                    উপজেলা/থানা :
                  </span>
                  <span
                    className="shrink-0 mx-2 inline-block"
                    style={{ width: '24px', borderBottom: '1.75px dotted #64748B', height: '4px' }}
                  ></span>
                  <span className="shrink-0 text-[20.5px] font-bold px-1.5" style={{ color: '#0F172A', letterSpacing: '0px' }}>
                    {data.upazila || 'ফরিদগঞ্জ'}
                  </span>
                  <span
                    className="flex-1 mx-2 inline-block"
                    style={{ borderBottom: '1.75px dotted #64748B', height: '4px' }}
                  ></span>
                  <span className="shrink-0 text-[18.5px] font-semibold pl-2" style={{ color: '#334155', letterSpacing: '0px' }}>
                    জেলা :
                  </span>
                  <span
                    className="shrink-0 mx-2 inline-block"
                    style={{ width: '32px', borderBottom: '1.75px dotted #64748B', height: '4px' }}
                  ></span>
                  <span className="shrink-0 text-[20.5px] font-bold px-1.5" style={{ color: '#0F172A', letterSpacing: '0px' }}>
                    {data.district || 'চাঁদপুর'}
                  </span>
                  <span
                    className="flex-1 ml-2 inline-block max-w-[120px]"
                    style={{ borderBottom: '1.75px dotted #64748B', height: '4px' }}
                  ></span>
                </div>

                {/* LINE 4: রোল নম্বর : [ ০৬ ] । সে [ ২০২৪ ইং ] সালে [ ৫ম ] শ্রেণীর বার্ষিক পরীক্ষায় অংশ গ্রহণ করে জিপিএ [ ৫.০০ ] */}
                <div className="flex items-baseline justify-between w-full flex-nowrap leading-normal">
                  <div className="flex items-baseline shrink-0">
                    <span className="text-[18.5px] font-semibold" style={{ color: '#334155', letterSpacing: '0px' }}>
                      রোল নম্বর :
                    </span>
                    <span
                      className="inline-block text-center text-[20.5px] font-bold px-3 mx-1.5"
                      style={{
                        color: '#0F2756',
                        borderBottom: '1.75px dotted #64748B',
                        minWidth: '50px',
                        letterSpacing: '0px',
                      }}
                    >
                      {toBanglaNumber(data.roll || '০৬')}
                    </span>
                    <span className="text-[18.5px] font-semibold mx-1" style={{ color: '#334155', letterSpacing: '0px' }}>
                      । সে
                    </span>
                    <span
                      className="inline-block text-center text-[20.5px] font-bold px-2.5 mx-1.5"
                      style={{
                        color: '#0F172A',
                        borderBottom: '1.75px dotted #64748B',
                        minWidth: '88px',
                        letterSpacing: '0px',
                      }}
                    >
                      {data.examPassingYear || (data.sessionYear ? toBanglaNumber(data.sessionYear) + ' ইং' : '২০২৪ ইং')}
                    </span>
                    <span className="text-[18.5px] font-semibold mx-1" style={{ color: '#334155', letterSpacing: '0px' }}>
                      সালে
                    </span>
                    <span
                      className="inline-block text-center text-[20.5px] font-bold px-2.5 mx-1.5"
                      style={{
                        color: '#0F2756',
                        borderBottom: '1.75px dotted #64748B',
                        minWidth: '48px',
                        letterSpacing: '0px',
                      }}
                    >
                      {data.className || '৫ম'}
                    </span>
                  </div>
                  <span className="text-[18.5px] font-semibold px-1.5 shrink-0" style={{ color: '#334155', letterSpacing: '0px' }}>
                    {data.certificateExamPhrase || 'শ্রেণীর বার্ষিক পরীক্ষায় অংশ গ্রহণ করে জিপিএ'}
                  </span>
                  <span
                    className="inline-block text-center text-[20.5px] font-bold px-3 shrink-0"
                    style={{
                      color: '#0F172A',
                      borderBottom: '1.75px dotted #64748B',
                      minWidth: '64px',
                      letterSpacing: '0px',
                    }}
                  >
                    {toBanglaNumber(data.outOfGpa || '৫.০০')}
                  </span>
                </div>

                {/* LINE 5: এর মধ্যে জিপিএ [ ৪.০০ ] অর্জন করেছে। */}
                <div className="flex items-baseline w-full leading-normal">
                  <span className="text-[18.5px] font-semibold shrink-0" style={{ color: '#334155', letterSpacing: '0px' }}>
                    {data.certificateAchievedPhrase || 'এর মধ্যে জিপিএ'}
                  </span>
                  <span
                    className="inline-block text-center text-[22px] font-black px-5 mx-2.5"
                    style={{
                      color: '#0F2756',
                      borderBottom: '1.75px dotted #475569',
                      minWidth: '84px',
                      letterSpacing: '0px',
                    }}
                  >
                    {toBanglaNumber(data.achievedGpa || '৪.০০')}
                  </span>
                  <span className="text-[18.5px] font-semibold shrink-0" style={{ color: '#334155', letterSpacing: '0px' }}>
                    {data.certificateEndPhrase || 'অর্জন করেছে।'}
                  </span>
                </div>

                {/* LINE 6: তার জন্ম তারিখ : ..... [ ২৫ - ১০ - ২০১১ ইং ] ..... সনদ ইস্যুর তারিখ : ..... [ ১০ - ০২ - ২০২৫ ইং ] ..... */}
                <div className="flex items-baseline w-full leading-normal">
                  <span className="shrink-0 text-[18.5px] font-semibold" style={{ color: '#334155', letterSpacing: '0px' }}>
                    তার জন্ম তারিখ :
                  </span>
                  <span
                    className="shrink-0 mx-2 inline-block"
                    style={{ width: '22px', borderBottom: '1.75px dotted #64748B', height: '4px' }}
                  ></span>
                  <span className="shrink-0 text-[20.5px] font-bold px-1.5" style={{ color: '#0F172A', letterSpacing: '0px' }}>
                    {toBanglaNumber(data.dob || '২৫ - ১০ - ২০১১ ইং')}
                  </span>
                  <span
                    className="flex-1 mx-2 inline-block"
                    style={{ borderBottom: '1.75px dotted #64748B', height: '4px' }}
                  ></span>
                  <span className="shrink-0 text-[18.5px] font-semibold pl-2" style={{ color: '#334155', letterSpacing: '0px' }}>
                    সনদ ইস্যুর তারিখ :
                  </span>
                  <span
                    className="shrink-0 mx-2 inline-block"
                    style={{ width: '22px', borderBottom: '1.75px dotted #64748B', height: '4px' }}
                  ></span>
                  <span className="shrink-0 text-[20.5px] font-bold px-1.5" style={{ color: '#0F172A', letterSpacing: '0px' }}>
                    {toBanglaNumber(data.issueDate || '১০ - ০২ - ২০২৫ ইং')}
                  </span>
                  <span
                    className="flex-1 ml-2 inline-block max-w-[96px]"
                    style={{ borderBottom: '1.75px dotted #64748B', height: '4px' }}
                  ></span>
                </div>
              </div>

              {/* 4. DUAL SIGNATURES + CENTER INSTITUTIONAL SEAL GUIDE (Generous ~56px signing space above bars) */}
              <div className="relative z-10 w-full pt-3 pb-2 shrink-0">
                <div className="flex justify-between items-end px-14">
                  {/* Left: শিক্ষা সচিব */}
                  <div className="text-center w-52">
                    <div className="h-[46px] w-full" aria-hidden="true"></div>
                    <div className="w-48 mx-auto mb-1" style={{ borderBottom: '1.75px solid #0F172A' }}></div>
                    <p className="font-bold text-[18px]" style={{ color: '#0F172A', letterSpacing: '0px' }}>
                      {data.educationSecretaryTitle || 'শিক্ষা সচিব'}
                    </p>
                  </div>

                  {/* Center: Subtle Institutional Seal Guide */}
                  <div className="flex flex-col items-center justify-end pb-1 select-none" aria-hidden="true">
                    <div
                      className="w-[58px] h-[58px] rounded-full flex items-center justify-center text-center text-[9.5px] font-semibold leading-tight"
                      style={{
                        border: '1px dashed rgba(133, 77, 14, 0.45)',
                        color: 'rgba(133, 77, 14, 0.65)',
                      }}
                    >
                      প্রতিষ্ঠানের
                      <br />
                      সিল
                    </div>
                  </div>

                  {/* Right: প্রধান শিক্ষক */}
                  <div className="text-center w-52">
                    <div className="h-[46px] w-full" aria-hidden="true"></div>
                    <div className="w-48 mx-auto mb-1" style={{ borderBottom: '1.75px solid #0F172A' }}></div>
                    <p className="font-bold text-[18px]" style={{ color: '#0F172A', letterSpacing: '0px' }}>
                      {data.headmasterTitle || 'প্রধান শিক্ষক'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* =========================================================================
             STANDARD PORTRAIT LAYOUT (ছাড়পত্র / চারিত্রিক প্রত্যয়নপত্র / আবেদনপত্র)
             ========================================================================= */
          <div
            id="academic-doc-content-node"
            className={`w-[210mm] min-w-[210mm] max-w-[210mm] h-[297mm] min-h-[297mm] max-h-[297mm] shrink-0 mx-auto ${
              data.docType === 'testimonial' ? 'p-[0.65in]' : 'p-[0.62in]'
            } bg-white text-slate-900 box-border flex flex-col justify-between print:w-full print:h-full print:p-[0.62in] print:border-none relative select-none overflow-hidden font-solaiman shadow-2xl print:shadow-none`}
            style={{
              width: '210mm',
              minWidth: '210mm',
              maxWidth: '210mm',
              height: '297mm',
              minHeight: '297mm',
              maxHeight: '297mm',
              boxSizing: 'border-box',
              backgroundColor: '#FFFFFF',
              color: '#0F172A',
              padding: data.docType === 'testimonial' ? '0.65in' : '0.62in',
              overflow: 'hidden',
            }}
          >
            {/* Classical Double Diploma Border with clean outer margin */}
            <div
              className="absolute pointer-events-none"
              style={{
                top: data.docType === 'testimonial' ? '0.44in' : '0.5in',
                left: data.docType === 'testimonial' ? '0.44in' : '0.5in',
                right: data.docType === 'testimonial' ? '0.44in' : '0.5in',
                bottom: data.docType === 'testimonial' ? '0.44in' : '0.5in',
                border: '2.5px solid #0F2756',
                borderRadius: '4px',
              }}
            >
              {/* Inner Accent Line with 3px inset gap */}
              <div
                className="absolute inset-[3px]"
                style={{
                  border: data.docType === 'testimonial' ? '1px solid #C5A059' : '1px solid #94A3B8',
                  borderRadius: '2px',
                }}
              />

              {/* 4 Classical Ornate Corner Accents */}
              <svg className="absolute top-[4px] left-[4px] w-4 h-4 text-[#0F2756]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M2 14V4a2 2 0 0 1 2-2h10M4 4l6 6" />
                <circle cx="4" cy="4" r="1.5" fill="#0F2756" />
              </svg>
              <svg className="absolute top-[4px] right-[4px] w-4 h-4 text-[#0F2756]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M22 14V4a2 2 0 0 0-2-2H10M20 4l-6 6" />
                <circle cx="20" cy="4" r="1.5" fill="#0F2756" />
              </svg>
              <svg className="absolute bottom-[4px] left-[4px] w-4 h-4 text-[#0F2756]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M2 10v10a2 2 0 0 0 2 2h10M4 20l6-6" />
                <circle cx="4" cy="20" r="1.5" fill="#0F2756" />
              </svg>
              <svg className="absolute bottom-[4px] right-[4px] w-4 h-4 text-[#0F2756]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M22 10v10a2 2 0 0 1-2 2H10M20 20l-6-6" />
                <circle cx="20" cy="20" r="1.5" fill="#0F2756" />
              </svg>
            </div>

            {/* Background Watermark Crest */}
            <div
              className={`absolute inset-0 flex items-center justify-center pointer-events-none select-none ${
                data.docType === 'testimonial' ? 'opacity-[0.045]' : 'opacity-[0.035]'
              }`}
            >
              {data.docType === 'testimonial' ? (
                <img
                  src={EMBEDDED_LOGO_DATA_URI}
                  alt=""
                  className="w-[320px] h-[320px] object-contain grayscale"
                />
              ) : (
                <div className="w-80 h-80 rounded-full flex items-center justify-center border-4 border-slate-900">
                  <Award className="w-56 h-56 text-slate-900" />
                </div>
              )}
            </div>

            {/* TOP SECTION: Header Branding, Plaque & Memo Bar */}
            <div className="relative z-10 w-full shrink-0">
              {/* 2-Element Institution Branding Header */}
              <div
                className="flex items-center pb-2 w-full"
                style={{ borderBottom: '1.5px solid #E2E8F0' }}
              >
                {/* Left: Frameless Institution Crest Logo Zone (Centered) */}
                <div className="w-[188px] flex items-center justify-center shrink-0">
                  <img
                    src={EMBEDDED_LOGO_DATA_URI}
                    alt="মাদরাসা লোগো"
                    className="w-[126px] h-[126px] sm:w-[130px] sm:h-[130px] object-contain"
                    style={{
                      imageRendering: '-webkit-optimize-contrast',
                      filter: 'drop-shadow(0 2px 5px rgba(15, 39, 86, 0.10))',
                    }}
                  />
                </div>

                {/* Right: Typography Stack */}
                <div className="flex-1 min-w-0 space-y-1">
                  {/* 1. Official Elongated Calligraphic Bismillah */}
                  <div className="flex justify-center items-center pb-0.5 select-none w-full">
                    <img
                      src={EMBEDDED_BISMILLAH_DATA_URI}
                      alt="بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ"
                      className="h-[18px] sm:h-[20px] w-auto max-w-[360px] sm:max-w-[400px] object-contain block mx-auto"
                      style={{
                        height: '19px',
                        maxHeight: '21px',
                        objectFit: 'contain',
                        display: 'block',
                      }}
                    />
                  </div>

                  {/* 4 Lines: Arabic, Bengali, English & Contact */}
                  <div className="w-full space-y-[1px]">
                    {/* (A) Arabic Calligraphy in Royal Navy Blue */}
                    <div className="w-full select-none" style={{ marginBottom: '-4px' }}>
                      <img
                        src={EMBEDDED_ARABIC_NAME_NAVY_DATA_URI}
                        alt="مدرسة دار الإحسان وروضة الأطفال"
                        className="w-full block"
                        style={{
                          width: '100%',
                          height: '27px',
                          maxHeight: '29px',
                          objectFit: 'fill',
                          display: 'block',
                        }}
                      />
                    </div>

                    {/* (B) Bengali Madrasa Name in SutonnySushreeMJ (Full width justified, spread glyphs & tighter word gap) */}
                    {(() => {
                      const portraitFontChoice = data.madrasaNameBnFont || 'sutonny_sushree_mj';
                      const isPortraitSolaiman = portraitFontChoice === 'solaiman_lipi';
                      const isPortraitRagKorla = portraitFontChoice === 'ki_rag_korla_matra';
                      const portraitBnFont = isPortraitSolaiman
                        ? "'SolaimanLipi', 'Noto Serif Bengali', serif"
                        : isPortraitRagKorla
                        ? "'KiRagKorlaMatra', 'FL Rag Korla Matra Unicode', 'SolaimanLipi', serif"
                        : "'SutonnySushreeMJ', 'SolaimanLipi', 'Noto Serif Bengali', serif";
                      const portraitBnText =
                        data.madrasaNameBnOverride?.trim() ||
                        settings.name?.trim() ||
                        'দারুল ইহসান মাদরাসা ও কিন্ডারগার্টেন';
                      const portraitSpacing = data.madrasaNameBnSpacing || 'compact';
                      const portraitScaleX =
                        portraitSpacing === 'compact'
                          ? isPortraitSolaiman
                            ? 1.08
                            : isPortraitRagKorla
                            ? 1.18
                            : 1.24
                          : portraitSpacing === 'balanced'
                          ? isPortraitSolaiman
                            ? 1.04
                            : isPortraitRagKorla
                            ? 1.09
                            : 1.13
                          : 1.0;

                      const portraitSizeClass = isPortraitRagKorla
                        ? 'text-[29px] sm:text-[31px] font-normal'
                        : isPortraitSolaiman
                        ? 'text-[26px] sm:text-[28px] font-bold'
                        : 'text-[27px] sm:text-[29px] font-bold';
                      const portraitStroke = isPortraitRagKorla
                        ? '0.2px #15803D'
                        : isPortraitSolaiman
                        ? '0.3px #15803D'
                        : undefined;
                      const portraitShadow = undefined;

                      return (
                        <SpreadBengaliLine
                          text={portraitBnText}
                          fontFamily={portraitBnFont}
                          fontWeight={isPortraitRagKorla ? 400 : 700}
                          textSizeClass={portraitSizeClass}
                          targetScaleX={portraitScaleX}
                          strokeStyle={portraitStroke}
                          textShadow={portraitShadow}
                          containerClassName="leading-tight"
                          color="#15803D"
                        />
                      );
                    })()}

                    {/* (C) English Madrasa Name */}
                    <div
                      className="w-full flex justify-between items-center font-bold italic whitespace-nowrap text-[21px] sm:text-[22px] leading-tight select-text py-0 my-0"
                      style={{
                        fontFamily: "'Playfair Display', 'Times New Roman', 'Georgia', serif",
                        color: '#1E3A8A',
                        fontWeight: 800,
                        WebkitTextStroke: '0.3px #1E3A8A',
                        letterSpacing: '1.1px',
                        maxWidth: '100%',
                      }}
                    >
                      {(data.madrasaNameEnOverride?.trim() ||
                        settings.englishName?.trim() ||
                        'Darul Ihsan Madrasah & Kindergarten')
                        .trim()
                        .split(/\s+/)
                        .map((word: string, idx: number) => (
                          <span key={idx} style={{ letterSpacing: '1.1px', fontWeight: 800 }}>{word}</span>
                        ))}
                    </div>

                    {/* (D) Address & Contact Numbers (Synced live from Settings, with optional per-doc override) */}
                    {(() => {
                      const overrideAddr = data.madrasaAddressOverride?.trim() || '';
                      const overrideHasMobile = overrideAddr.includes('মোবাইল');
                      const portraitAddressText = overrideAddr
                        ? overrideHasMobile
                          ? overrideAddr.split('মোবাইল')[0].replace(/[।|,\s]+$/, '')
                          : overrideAddr
                        : settings.address?.trim() || 'চেয়ারম্যান গলি খালপাড়, পতেঙ্গা, চট্টগ্রাম';
                      const portraitPhoneText =
                        overrideAddr && overrideHasMobile
                          ? 'মোবাইল' + overrideAddr.split('মোবাইল')[1]
                          : settings.phone?.trim()
                          ? `মোবাইল: ${toBanglaNumber(settings.phone.trim())}`
                          : `মোবাইল: ${toBanglaNumber('০১৮২৩১৮৬১৬৯, ০১৮২৬৫৩২৬০৪')}`;
                      return (
                        <div className="w-full flex justify-between items-center text-[13.5px] sm:text-[14.5px] font-extrabold text-slate-900 pt-0.5">
                          <span className="text-left whitespace-nowrap">{portraitAddressText}</span>
                          <span className="text-slate-400 px-1 select-none">❖</span>
                          <span className="text-right whitespace-nowrap">{portraitPhoneText}</span>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Document Title Plaque Badge (inside right col for TC/Application; centered full-width below for Testimonial) */}
                  {data.docType !== 'testimonial' && (
                    <div className="pt-1.5 flex justify-center items-center">
                      <span
                        id="doc-title-badge"
                        className="inline-flex items-center justify-center px-8 rounded-md font-black text-sm tracking-wider shadow-xs uppercase"
                        style={{
                          border: '1.5px solid #0F2756',
                          color: '#FFFFFF',
                          backgroundColor: '#0F2756',
                          height: '28px',
                          lineHeight: 'normal',
                          paddingLeft: '28px',
                          paddingRight: '28px',
                          boxSizing: 'border-box',
                          letterSpacing: '1.2px',
                        }}
                      >
                        {getDocTypeBadge(data.docType)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Memo / Ref No & Issue Date Bar */}
              <div
                className={`flex justify-between items-center px-1 text-xs sm:text-[13px] font-bold text-slate-700 ${
                  data.docType === 'testimonial'
                    ? 'py-2.5 border-b border-slate-300'
                    : 'py-2 border-b border-dashed border-slate-300'
                }`}
              >
                <div>
                  <span className="text-slate-500">স্মারক নম্বর: </span>
                  <span className="font-mono font-black text-[#0F2756] tracking-wide">{data.memoNo || 'দিমাকি/২০২৬/০১'}</span>
                </div>
                <div>
                  <span className="text-slate-500">প্রদানের তারিখ: </span>
                  <span className="font-black text-[#0F2756]">{data.issueDate}</span>
                </div>
              </div>

              {/* Centered Executive Title Banner for Testimonial */}
              {data.docType === 'testimonial' && (
                <div className="pt-7 pb-3 flex flex-col items-center justify-center text-center">
                  <div className="flex items-center justify-center gap-4 w-full max-w-md mb-1.5">
                    <div className="flex-1 h-[1.5px]" style={{ background: 'linear-gradient(to right, transparent, #C5A059, #0F2756)' }} />
                    <span
                      id="doc-title-badge"
                      className="inline-flex items-center justify-center px-9 py-1.5 rounded-md font-black text-[19px] tracking-wide shadow-xs"
                      style={{
                        border: '1.5px solid #C5A059',
                        outline: '2px solid #0F2756',
                        color: '#FFFFFF',
                        backgroundColor: '#0F2756',
                        letterSpacing: '0.8px',
                      }}
                    >
                      প্রত্যয়নপত্র
                    </span>
                    <div className="flex-1 h-[1.5px]" style={{ background: 'linear-gradient(to left, transparent, #C5A059, #0F2756)' }} />
                  </div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.26em] text-slate-500 mt-1">
                    Testimonial &bull; To Whom It May Concern
                  </p>
                </div>
              )}

              {/* Structured Student Profile Grid (Only for TC / Application, removed from Testimonial) */}
              {data.docType !== 'testimonial' && (
                <div
                  className="grid grid-cols-3 gap-x-4 gap-y-1.5 text-xs rounded-lg p-3 my-2.5 shadow-2xs"
                  style={{
                    backgroundColor: '#F8FAFC',
                    border: '1.5px solid #CBD5E1',
                  }}
                >
                {/* Col 1: Student Name & Father's Name */}
                <div className="space-y-1 border-r border-slate-200 pr-3">
                  <div className="flex items-center min-h-[22px]">
                    <span className="w-24 font-bold text-slate-600 shrink-0">শিক্ষার্থীর নাম</span>
                    <span className="mx-1 font-bold text-slate-400">:</span>
                    <span className="font-black text-[#0F2756] text-sm truncate">{data.studentName || '—'}</span>
                  </div>
                  <div className="flex items-center min-h-[22px]">
                    <span className="w-24 font-bold text-slate-600 shrink-0">পিতার নাম</span>
                    <span className="mx-1 font-bold text-slate-400">:</span>
                    <span className="font-bold text-slate-800 text-xs sm:text-[13px] truncate">{data.fatherName || '—'}</span>
                  </div>
                  <div className="flex items-center min-h-[22px]">
                    <span className="w-24 font-bold text-slate-600 shrink-0">মাতার নাম</span>
                    <span className="mx-1 font-bold text-slate-400">:</span>
                    <span className="font-bold text-slate-800 text-xs sm:text-[13px] truncate">{data.motherName || '—'}</span>
                  </div>
                </div>

                {/* Col 2: Academic Info */}
                <div className="space-y-1 border-r border-slate-200 pr-3">
                  <div className="flex items-center min-h-[22px]">
                    <span className="w-20 font-bold text-slate-600 shrink-0">শ্রেণি</span>
                    <span className="mx-1 font-bold text-slate-400">:</span>
                    <span className="font-bold text-slate-900 text-xs sm:text-[13.5px]">{data.className || '—'}</span>
                  </div>
                  <div className="flex items-center min-h-[22px]">
                    <span className="w-20 font-bold text-slate-600 shrink-0">রোল নম্বর</span>
                    <span className="mx-1 font-bold text-slate-400">:</span>
                    <span className="font-black text-[#0F2756] text-xs sm:text-[13.5px]">{toBanglaNumber(data.roll || '—')}</span>
                  </div>
                  <div className="flex items-center min-h-[22px]">
                    <span className="w-20 font-bold text-slate-600 shrink-0">শিক্ষাবর্ষ</span>
                    <span className="mx-1 font-bold text-slate-400">:</span>
                    <span className="font-bold text-slate-800 text-xs sm:text-[13px]">{toBanglaNumber(data.sessionYear || '২০২৬')}</span>
                  </div>
                </div>

                {/* Col 3: Identification & Address Fields */}
                <div className="space-y-1 pl-1">
                  <div className="flex items-center min-h-[22px]">
                    <span className="w-24 font-bold text-slate-600 shrink-0">জন্মনিবন্ধন নং</span>
                    <span className="mx-1 font-bold text-slate-400">:</span>
                    <span className="font-mono font-black text-[#0F2756] text-[11.5px] tracking-tight">{toBanglaNumber(data.birthRegNo || '—')}</span>
                  </div>
                  <div className="flex items-center min-h-[22px]">
                    <span className="w-24 font-bold text-slate-600 shrink-0">জন্ম তারিখ</span>
                    <span className="mx-1 font-bold text-slate-400">:</span>
                    <span className="font-bold text-slate-800 text-xs">{toBanglaNumber(data.dob || '—')}</span>
                  </div>
                  <div className="flex items-center min-h-[22px]">
                    <span className="w-24 font-bold text-slate-600 shrink-0">স্থায়ী ঠিকানা</span>
                    <span className="mx-1 font-bold text-slate-400">:</span>
                    <span className="font-semibold text-slate-800 text-[11px] truncate" title={`${data.village}, ${data.postOffice}, ${data.upazila}, ${data.district}`}>
                      {data.village ? `${data.village}, ` : ''}{data.upazila ? `${data.upazila}, ` : ''}{data.district || 'চট্টগ্রাম'}
                    </span>
                  </div>
                </div>
                </div>
              )}
            </div>

            {/* MIDDLE SECTION: Formal Academic Document Statement Body */}
            <div
              className={`relative z-10 w-full flex-1 flex flex-col ${
                data.docType === 'testimonial' ? 'justify-center px-2 sm:px-3.5 py-3' : 'justify-center px-4 sm:px-6 my-2'
              }`}
            >
              {/* Detailed Address Block (Removed from Testimonial to eliminate duplicate/cluttered rows) */}
              {data.docType !== 'testimonial' && (
                <div
                  className="p-3 rounded-lg mb-3 text-xs leading-relaxed"
                  style={{
                    backgroundColor: '#FFFFFF',
                    border: '1.2px solid #E2E8F0',
                  }}
                >
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-1 font-semibold text-slate-700">
                    <div>
                      <span className="text-slate-500 font-normal">গ্রাম/মহল্লা: </span>
                      <span className="font-bold text-slate-900 underline decoration-slate-300 underline-offset-4">{data.village || 'চেয়ারম্যান গলি'}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 font-normal">ডাকঘর/পোস্ট: </span>
                      <span className="font-bold text-slate-900 underline decoration-slate-300 underline-offset-4">{data.postOffice || 'পতেঙ্গা'}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 font-normal">থানা/উপজেলা: </span>
                      <span className="font-bold text-slate-900 underline decoration-slate-300 underline-offset-4">{data.upazila || 'পতেঙ্গা'}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 font-normal">জেলা: </span>
                      <span className="font-bold text-slate-900 underline decoration-slate-300 underline-offset-4">{data.district || 'চট্টগ্রাম'}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Transfer Certificate Body */}
              {data.docType === 'transfer_certificate' && (
                <div className="space-y-4 text-justify text-[14px] sm:text-[14.5px] leading-relaxed text-slate-800">
                  <p className="indent-8">
                    এই মর্মে প্রত্যয়নপূর্বক ছাড়পত্র প্রদান করা যাইতেছে যে, <strong className="font-black text-[#0F2756]">{data.studentName}</strong>, 
                    পিতা: <strong className="font-bold text-slate-900">{data.fatherName}</strong>, 
                    মাতা: <strong className="font-bold text-slate-900">{data.motherName}</strong>; 
                    গ্রাম: <strong className="font-bold text-slate-900">{data.village || '—'}</strong>, 
                    ডাকঘর: <strong className="font-bold text-slate-900">{data.postOffice || '—'}</strong>, 
                    থানা: <strong className="font-bold text-slate-900">{data.upazila || '—'}</strong>, 
                    জেলা: <strong className="font-bold text-slate-900">{data.district || 'চট্টগ্রাম'}</strong>। 
                    সে অত্র প্রতিষ্ঠানে <strong className="font-black text-[#0F2756]">{data.className}</strong>-এর একজন নিয়মিত শিক্ষার্থী ছিল (রোল নং: <strong className="font-black text-[#0F2756]">{toBanglaNumber(data.roll || '—')}</strong>, জন্মনিবন্ধন নং: <strong className="font-mono font-bold text-slate-900">{toBanglaNumber(data.birthRegNo || '—')}</strong>)।
                  </p>
                  <p className="indent-8">
                    অধ্যয়নকালীন অত্র মাদরাসায় তাহার আচরণ ও নৈতিক চরিত্র <strong className="font-bold text-[#065F46] bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">{data.conduct || 'অত্যন্ত প্রশংসনীয় ও সন্তোষজনক'}</strong> ছিল। 
                    অত্র প্রতিষ্ঠানে অধ্যয়নকালীন তাহার নিকট কোনো প্রকার বকেয়া ফি বা আর্থিক পাওনাদি অবশিষ্ট নাই—যাবতীয় হিসাব <strong className="font-bold text-blue-900">{data.duesStatus || 'সম্পূর্ণ পরিশোধিত ও নিষ্পন্ন'}</strong>।
                  </p>
                  <p className="indent-8">
                    তাহার অভিভাবকের আবেদন ও সম্মতিক্রমে <strong className="font-bold text-slate-900">{data.leaveReason || 'উচ্চতর শ্রেণিতে অধ্যয়নের নিমিত্তে'}</strong> তাহাকে অত্র মাদরাসা হইতে এই ছাড়পত্র প্রদান করা হইল। অত্র প্রতিষ্ঠান কর্তৃপক্ষ তাহার ভবিষ্যৎ শিক্ষা ও জীবনের সর্বাঙ্গীন মঙ্গল, উত্তরোত্তর সমৃদ্ধি ও কামিয়াবি কামনা করিতেছে।
                  </p>
                </div>
              )}

              {/* Testimonial Body — Enlarged 5-Line Structured Dotted Format + Conduct & Blessings */}
              {data.docType === 'testimonial' && (
                <div className="space-y-5 text-slate-900">
                  {/* 5 Structured Dotted Fill-in Lines (Large, Crisp & Readable) */}
                  <div className="space-y-3 text-[16.5px] sm:text-[17.5px] leading-[1.85] font-medium">
                    {/* Line 1: এই মর্মে প্রত্যয়ন করা যাচ্ছে যে,  নাম :- --- [শিক্ষার্থীর নাম] --- */}
                    <div className="flex items-baseline w-full whitespace-nowrap text-[17.5px] sm:text-[18.5px]">
                      <span className="shrink-0 text-slate-900">এই মর্মে প্রত্যয়ন করা যাচ্ছে যে,</span>
                      <span className="shrink-0 pl-3 text-slate-900 font-bold">নাম :-</span>
                      <span className="shrink-0 px-1.5 text-slate-500 tracking-[0.16em] select-none">--</span>
                      <span className="shrink-0 font-black text-[#0F2756] text-[19px] sm:text-[20px] px-1.5">
                        {data.studentName || '—'}
                      </span>
                      <div className="flex-1 min-w-[16px] overflow-hidden whitespace-nowrap text-slate-500 tracking-[0.18em] pl-1 select-none">
                        -- -- -- -- -- -- -- -- -- -- -- -- -- -- -- -- -- -- -- -- -- -- -- -- -- -- -- -- -- --
                      </div>
                    </div>

                    {/* Line 2: পিতা :- --- [পিতার নাম] --- মাতা :- --- [মাতার নাম] --- */}
                    <div className="flex items-baseline w-full whitespace-nowrap text-[17px] sm:text-[17.5px]">
                      <span className="shrink-0 text-slate-900 font-bold">পিতা :-</span>
                      <span className="shrink-0 px-1 text-slate-500 tracking-[0.15em] select-none">--</span>
                      <span className="shrink-0 font-bold text-slate-950 text-[17.5px] sm:text-[18px] px-1">
                        {data.fatherName || '—'}
                      </span>
                      <div className="flex-1 min-w-[10px] overflow-hidden whitespace-nowrap text-slate-500 tracking-[0.16em] px-1 select-none">
                        -- -- -- -- -- -- -- -- -- -- -- -- -- -- -- --
                      </div>
                      <span className="shrink-0 text-slate-900 font-bold pl-1.5">মাতা :-</span>
                      <span className="shrink-0 px-1 text-slate-500 tracking-[0.15em] select-none">--</span>
                      <span className="shrink-0 font-bold text-slate-950 text-[17.5px] sm:text-[18px] px-1">
                        {data.motherName || '—'}
                      </span>
                      <div className="flex-1 min-w-[10px] overflow-hidden whitespace-nowrap text-slate-500 tracking-[0.16em] pl-1 select-none">
                        -- -- -- -- -- -- -- -- -- -- -- -- -- -- -- --
                      </div>
                    </div>

                    {/* Line 3: গ্রাম :- -- [গ্রাম] -- ওয়ার্ড নং :- -- [ওয়ার্ড নং] -- ডাকঘর :- -- [ডাকঘর] -- */}
                    <div className="flex items-baseline w-full whitespace-nowrap text-[16.5px] sm:text-[17px]">
                      <span className="shrink-0 text-slate-900 font-bold">গ্রাম :-</span>
                      <span className="shrink-0 px-0.5 text-slate-500 tracking-[0.14em] select-none">-</span>
                      <span className="shrink-0 font-bold text-slate-950 text-[17px] sm:text-[17.5px] px-1">
                        {data.village || '—'}
                      </span>
                      <div className="flex-1 min-w-[8px] overflow-hidden whitespace-nowrap text-slate-500 tracking-[0.14em] px-0.5 select-none">
                        -- -- -- -- -- -- -- -- --
                      </div>
                      <span className="shrink-0 text-slate-900 font-bold pl-1">ওয়ার্ড নং :-</span>
                      <span className="shrink-0 px-0.5 text-slate-500 tracking-[0.14em] select-none">-</span>
                      <span className="shrink-0 font-bold text-[#0F2756] text-[17px] sm:text-[17.5px] px-1">
                        {toBanglaNumber(data.wardNo || '০১')}
                      </span>
                      <div className="w-4 overflow-hidden whitespace-nowrap text-slate-500 tracking-[0.14em] px-0.5 select-none shrink-0">
                        --
                      </div>
                      <span className="shrink-0 text-slate-900 font-bold pl-1">ডাকঘর :-</span>
                      <span className="shrink-0 px-0.5 text-slate-500 tracking-[0.14em] select-none">-</span>
                      <span className="shrink-0 font-bold text-slate-950 text-[17px] sm:text-[17.5px] px-1">
                        {data.postOffice || '—'}
                      </span>
                      <div className="flex-1 min-w-[8px] overflow-hidden whitespace-nowrap text-slate-500 tracking-[0.14em] pl-1 select-none">
                        -- -- -- -- -- -- -- -- --
                      </div>
                    </div>

                    {/* Line 4: উপজেলা :- -- [উপজেলা] -- জেলা :- -- [জেলা] -- রোল নং :- -- [রোল নং] -- */}
                    <div className="flex items-baseline w-full whitespace-nowrap text-[17px] sm:text-[17.5px]">
                      <span className="shrink-0 text-slate-900 font-bold">উপজেলা :-</span>
                      <span className="shrink-0 px-0.5 text-slate-500 tracking-[0.15em] select-none">-</span>
                      <span className="shrink-0 font-bold text-slate-950 text-[17.5px] sm:text-[18px] px-1">
                        {data.upazila || '—'}
                      </span>
                      <div className="flex-1 min-w-[10px] overflow-hidden whitespace-nowrap text-slate-500 tracking-[0.16em] px-1 select-none">
                        -- -- -- -- -- -- -- -- -- -- -- --
                      </div>
                      <span className="shrink-0 text-slate-900 font-bold pl-1.5">জেলা :-</span>
                      <span className="shrink-0 px-0.5 text-slate-500 tracking-[0.15em] select-none">-</span>
                      <span className="shrink-0 font-bold text-slate-950 text-[17.5px] sm:text-[18px] px-1">
                        {data.district || 'চট্টগ্রাম'}
                      </span>
                      <div className="flex-1 min-w-[10px] overflow-hidden whitespace-nowrap text-slate-500 tracking-[0.16em] px-1 select-none">
                        -- -- -- -- -- -- -- -- -- -- -- --
                      </div>
                      <span className="shrink-0 text-slate-900 font-bold pl-1.5">রোল নং :-</span>
                      <span className="shrink-0 px-0.5 text-slate-500 tracking-[0.15em] select-none">-</span>
                      <span className="shrink-0 font-black text-[#0F2756] text-[18px] sm:text-[18.5px] px-1">
                        {toBanglaNumber(data.roll || '—')}
                      </span>
                      <div className="w-6 overflow-hidden whitespace-nowrap text-slate-500 tracking-[0.16em] pl-1 select-none shrink-0">
                        -- --
                      </div>
                    </div>

                    {/* Line 5: জন্ম তারিখ :- - [জন্ম তারিখ] ইং --- জন্ম নিবন্ধন নং :- [জন্ম নিবন্ধন নং] */}
                    <div className="flex items-baseline w-full whitespace-nowrap text-[16.5px] sm:text-[17px]">
                      <span className="shrink-0 text-slate-900 font-bold">জন্ম তারিখ :-</span>
                      <span className="shrink-0 px-0.5 text-slate-500 tracking-[0.15em] select-none">-</span>
                      <span className="shrink-0 font-bold text-slate-950 text-[17px] sm:text-[17.5px] px-1">
                        {toBanglaNumber(data.dob || '—')}
                        {data.dob && !String(data.dob).includes('ইং') ? ' ইং' : ''}
                      </span>
                      <div className="flex-1 min-w-[8px] overflow-hidden whitespace-nowrap text-slate-500 tracking-[0.16em] px-1 select-none">
                        -- -- -- -- -- -- -- -- -- --
                      </div>
                      <span className="shrink-0 text-slate-900 font-bold pl-1">জন্ম নিবন্ধন নং :-</span>
                      <span className="shrink-0 font-black text-[#0F2756] text-[17px] sm:text-[17.5px] pl-1.5">
                        {toBanglaNumber(data.birthRegNo || '—')}
                      </span>
                    </div>
                  </div>

                  {/* Continuation Paragraphs (Enlarged & Well-Balanced) */}
                  <div className="space-y-4 text-justify text-[18px] sm:text-[18.5px] leading-[1.95] text-slate-800 pt-1">
                    <p className="indent-10">
                      সে অত্র প্রতিষ্ঠানের{' '}
                      <strong className="font-black text-[#0F2756]">{data.className}</strong>-এর একজন নিয়মিত ও সুবোধ শিক্ষার্থী{' '}
                      (শিক্ষাবর্ষ: <strong className="font-bold text-slate-900">{toBanglaNumber(data.sessionYear || '২০২৬')}</strong>)।{' '}
                      আমার জানামতে অত্র মাদরাসায় অধ্যয়নকালে সে কখনো কোনো প্রকার শৃঙ্খলাবিরোধী, অনৈতিক কিংবা রাষ্ট্র ও প্রতিষ্ঠান বিরোধী কার্যকলাপে জড়িত ছিল না। সে স্বভাবতই চরিত্রবান, নীতিপরায়ণ, ভদ্র এবং পড়াশোনায় অত্যন্ত মনোযোগী।
                    </p>
                    <p className="indent-10">
                      তাহার চারিত্রিক মূল্যায়ন:{' '}
                      <strong className="font-bold text-[#065F46] bg-emerald-50/90 px-3 py-0.5 rounded border border-emerald-200/90">
                        {data.conduct || 'অত্যন্ত প্রশংসনীয় ও সুবোধ'}
                      </strong>
                      । আমি কায়মনোবাক্যে তাহার ভবিষ্যৎ ইহলৌকিক ও পারলৌকিক জীবনের সর্বাঙ্গীন কল্যাণ, সুস্বাস্থ্য এবং উত্তরোত্তর সাফল্য কামনা করি।
                    </p>
                  </div>
                </div>
              )}

              {/* Official Application Body */}
              {data.docType === 'application' && (
                <div className="space-y-3 text-justify text-[13.5px] sm:text-[14px] leading-relaxed text-slate-800">
                  <div className="space-y-0.5 text-xs sm:text-[13px] font-bold text-slate-700 pb-2 border-b border-slate-200">
                    <p>বরাবর,</p>
                    <p className="font-black text-[#0F2756]">মুহতামিম / অধ্যক্ষ মহোদয়</p>
                    <p>{settings.name || 'দারুল ইহসান মাদরাসা ও কিন্ডারগার্টেন'}</p>
                    <p>{settings.address || 'চেয়ারম্যান গলি খালপাড়, পতেঙ্গা, চট্টগ্রাম'}</p>
                    <p className="pt-2 font-black text-slate-900">
                      বিষয়: <span className="underline underline-offset-4 decoration-[#0F2756]">{data.applicationSubject || 'ছাড়পত্র / ছুটির জন্য আবেদনপত্র'}</span>
                    </p>
                  </div>
                  <p className="indent-6 pt-1">
                    বিনীত নিবেদন এই যে, আমি নিম্নস্বাক্ষরকারী <strong className="font-black text-[#0F2756]">{data.applicantName || data.studentName}</strong>, 
                    পিতা: <strong className="font-bold text-slate-900">{data.fatherName}</strong>, 
                    মাতা: <strong className="font-bold text-slate-900">{data.motherName}</strong>; 
                    গ্রাম: <strong className="font-bold text-slate-900">{data.village || '—'}</strong>, ডাকঘর: <strong className="font-bold text-slate-900">{data.postOffice || '—'}</strong>, থানা: <strong className="font-bold text-slate-900">{data.upazila || '—'}</strong>, জেলা: <strong className="font-bold text-slate-900">{data.district || 'চট্টগ্রাম'}</strong>।
                    {data.studentName && (
                      <span> অত্র প্রতিষ্ঠানের <strong className="font-black text-[#0F2756]">{data.className}</strong>-এর শিক্ষার্থী (রোল: <strong className="font-black text-[#0F2756]">{toBanglaNumber(data.roll || '—')}</strong>, জন্মনিবন্ধন নং: <strong className="font-mono font-bold text-slate-900">{toBanglaNumber(data.birthRegNo || '—')}</strong>)।</span>
                    )}
                  </p>
                  <p className="indent-6">
                    {data.applicationBody || 'আমার জরুরি পারিবারিক কারণে বাসস্থান পরিবর্তন হওয়ায় অত্র মাদরাসায় নিয়মিত উপস্থিত থাকা সম্ভব হইতেছে না। এমতাবস্থায় উচ্চতর ক্লাসে অন্যত্র ভর্তি নিশ্চিত করার লক্ষ্যে আমার জরুরি ছাড়পত্র ও প্রত্যয়নপত্র প্রয়োজন।'}
                  </p>
                  <p className="indent-6">
                    অতএব, জনাবের নিকট আকুল প্রার্থনা—উপর্যুক্ত বিষয় বিবেচনা করিয়া আমার উল্লিখিত আবেদন মঞ্জুর করিতে আপনার সদয় মর্জি হয়।
                  </p>
                </div>
              )}
            </div>

            {/* BOTTOM SECTION: Official Signatures & Seal Zone */}
            <div className="relative z-10 w-full shrink-0 pb-1">
              <div
                className="grid grid-cols-3 gap-6 pt-3 pb-2 text-center text-xs"
                style={{
                  borderTop: '1px solid #CBD5E1',
                  color: '#334155',
                }}
              >
                {/* 1. Class Teacher / Verifier Signature */}
                <div className="flex flex-col justify-end">
                  <div className="h-14 sm:h-16 flex items-end justify-center mb-1.5">
                    <div className="w-36 sm:w-40 border-b-2" style={{ borderColor: '#0F2756' }}></div>
                  </div>
                  <p className="font-bold text-xs sm:text-[13px]" style={{ color: '#0F2756' }}>
                    {data.docType === 'application' ? 'অভিভাবকের স্বাক্ষর' : 'শ্রেণি শিক্ষকের স্বাক্ষর'}
                  </p>
                  <p className="text-[11px] text-slate-500 pt-0.5">তারিখ: ......................</p>
                </div>

                {/* 2. Guardian Signature / Office Assistant */}
                <div className="flex flex-col justify-end">
                  <div className="h-14 sm:h-16 flex items-end justify-center mb-1.5">
                    <div className="w-36 sm:w-40 border-b-2" style={{ borderColor: '#0F2756' }}></div>
                  </div>
                  <p className="font-bold text-xs sm:text-[13px]" style={{ color: '#0F2756' }}>
                    {data.docType === 'application' ? 'আবেদনকারীর স্বাক্ষর' : 'অফিস সহকারী / যাচাইকারী'}
                  </p>
                  <p className="text-[11px] text-slate-500 pt-0.5">তারিখ: ......................</p>
                </div>

                {/* 3. Muhtamim / Headmaster Signature & Seal Guide */}
                <div className="flex flex-col justify-end relative">
                  <div className="h-14 sm:h-16 flex items-end justify-center mb-1.5 relative">
                    <div
                      className="absolute -top-3 w-18 h-18 rounded-full border border-dashed border-slate-300 pointer-events-none flex items-center justify-center text-[10px] text-slate-400 opacity-60"
                    >
                      সিল মোহর
                    </div>
                    <div className="w-40 sm:w-44 border-b-2 relative z-10" style={{ borderColor: '#0F2756' }}></div>
                  </div>
                  <p className="font-bold text-xs sm:text-[13px]" style={{ color: '#0F2756' }}>
                    {settings.muhtamimName || 'অধ্যক্ষ / মুহতামিমের স্বাক্ষর'}
                  </p>
                  <p className="text-[11px] text-slate-500 pt-0.5">
                    প্রতিষ্ঠান প্রধান ও অফিশিয়াল সিল
                  </p>
                </div>
              </div>

              {/* Document Authenticity Footnote */}
              <div className="text-center pt-1 border-t border-slate-200">
                <p className="text-[10px] font-medium text-slate-400">
                  * এটি {settings.name || 'দারুল ইহসান মাদরাসা ও কিন্ডারগার্টেন'}-এর কম্পিউটার প্রস্তুতকৃত অফিশিয়াল ডকুমেন্ট। স্মারক নং ও প্রাতিষ্ঠানিক সিল ছাড়া কোনো অনুলিপি গ্রহণযোগ্য নহে।
                </p>
              </div>
            </div>
          </div>
        )}
          </div>
        </div>
      </div>
    </div>
  );
};

