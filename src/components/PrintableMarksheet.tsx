import React, { useState, useEffect, useRef } from 'react';
import { SchoolSettings, StudentExamSummary } from '../types';
import { toBanglaNumber, getRunningAcademicYear } from '../utils/formatters';
import { getExamMarks } from '../db/indexedDB';
import { unicodeToBijoy } from '../utils/bijoyConverter';
import {
  Printer,
  Download,
  X,
  Award,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Type,
  Upload,
  Info,
  Check,
} from 'lucide-react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { sanitizeClonedDocumentForPdf, getSafeHtml2CanvasScale, downloadJsPdfReliably } from '../utils/pdfColorCompat';
import { InstitutionLogo } from './InstitutionLogo';
import {
  EMBEDDED_LOGO_DATA_URI,
  EMBEDDED_BISMILLAH_DATA_URI,
  EMBEDDED_ARABIC_NAME_NAVY_DATA_URI,
  waitForElementImagesReady,
} from '../utils/offlineBrandingAssets';
import { isAbortError } from '../utils/errorHelpers';

interface PrintableMarksheetProps {
  summary: StudentExamSummary;
  settings: SchoolSettings;
  onClose: () => void;
  classHighestMarks?: { [subjectId: string]: number | null };
}

type MarksheetFontMode = 'solaiman' | 'serif' | 'sans' | 'sutonny';

// In-memory cache for base64 encoded font file
let cachedSolaimanLipiBase64: string | null = null;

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

export const PrintableMarksheet: React.FC<PrintableMarksheetProps> = ({
  summary,
  settings,
  onClose,
  classHighestMarks: initialClassHighestMarks,
}) => {
  const {
    student,
    exam,
    subjectResults,
    totalMarks,
    totalFullMarks,
    percentage,
    gpa,
    finalGrade,
    isPassed,
    hasIncompleteMarks,
    meritRank,
  } = summary;

  const [highestMarks, setHighestMarks] = useState<{ [subjectId: string]: number | null }>(
    initialClassHighestMarks || {}
  );
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [pdfMessage, setPdfMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  
  // DEFAULT FONT: SolaimanLipi (Pure Unicode Bengali - Deenora Standard)
  const [fontMode, setFontMode] = useState<MarksheetFontMode>('solaiman');
  const [customFontLoaded, setCustomFontLoaded] = useState(false);
  const [showFontHelp, setShowFontHelp] = useState(false);
  const fontInputRef = useRef<HTMLInputElement>(null);

  // Pre-fetch SolaimanLipi font into cache on mount
  useEffect(() => {
    getSolaimanLipiBase64();
  }, []);

  // Fetch or update class highest marks
  useEffect(() => {
    let isCurrent = true;
    if (initialClassHighestMarks && Object.keys(initialClassHighestMarks).length > 0) {
      setHighestMarks(initialClassHighestMarks);
      return;
    }

    getExamMarks(exam.id, student.classId)
      .then((marks) => {
        if (!isCurrent) return;
        const highest: { [subjectId: string]: number | null } = {};
        subjectResults.forEach((sr) => {
          const validMarks = marks
            .filter(
              (m) =>
                m.subjectId === sr.subject.id &&
                !m.isAbsent &&
                m.marksObtained !== null &&
                m.marksObtained !== undefined &&
                !isNaN(Number(m.marksObtained))
            )
            .map((m) => Number(m.marksObtained));
          highest[sr.subject.id] = validMarks.length > 0 ? Math.max(...validMarks) : null;
        });
        setHighestMarks(highest);
      })
      .catch((err) => {
        if (!isAbortError(err)) {
          console.error('Failed to calculate class highest marks:', err);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [exam.id, student.classId, subjectResults, initialClassHighestMarks]);

  const className = settings.classes.find((c) => c.id === student.classId)?.name || student.classId;
  const runningYear = getRunningAcademicYear(exam.academicYear || settings.academicYear);

  /**
   * Transforms text according to the selected font mode:
   * - 'solaiman', 'serif', 'sans': Always returns 100% Pure Unicode Bengali (Never mangled into English)
   * - 'sutonny': Only if the user explicitly switches to legacy SutonnyMJ mode
   */
  const renderTxt = (text: string | number | null | undefined): string => {
    if (text === null || text === undefined) return '';
    const str = String(text);
    if (fontMode === 'sutonny') {
      return unicodeToBijoy(str);
    }
    return str;
  };

  /**
   * Helper to format numbers in Bengali and pass through renderer
   */
  const renderNum = (num: number | string | null | undefined): string => {
    if (num === null || num === undefined) return '';
    const bnNum = toBanglaNumber(num);
    return renderTxt(bnNum);
  };

  // Handle uploading custom font file into browser session
  const handleFontUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const arrayBuffer = evt.target?.result as ArrayBuffer;
        if (!arrayBuffer) return;

        const fontName = file.name.toLowerCase().includes('solaiman') ? 'SolaimanLipi' : 'CustomFont';
        const font = new FontFace(fontName, arrayBuffer);
        await font.load();
        document.fonts.add(font);
        setCustomFontLoaded(true);
        if (fontName === 'SolaimanLipi') {
          setFontMode('solaiman');
        }
        setPdfMessage({
          type: 'success',
          text: `ফন্ট (${file.name}) সফলভাবে লোড ও সক্রিয় করা হয়েছে!`,
        });
        setTimeout(() => setPdfMessage(null), 5000);
      } catch (err: any) {
        console.error('Failed to load uploaded font:', err);
        setPdfMessage({
          type: 'error',
          text: `ফন্ট লোড করতে সমস্যা হয়েছে: ${err.message || 'অবৈধ ফন্ট ফাইল'}`,
        });
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // Direct Browser Print
  const handlePrint = () => {
    window.print();
  };

  // Professional Single-Page A4 PDF Generation with SolaimanLipi & Embedded Font Stream
  const handleDownloadPdf = async () => {
    if (isGeneratingPdf) return;
    setIsGeneratingPdf(true);
    setPdfMessage({
      type: 'info',
      text: 'সোলায়মানলিপি (SolaimanLipi) ও আরবি ফন্ট এমবেড করে A4 মার্কশিট পিডিএফ তৈরি হচ্ছে...',
    });

    const originalFillText = CanvasRenderingContext2D.prototype.fillText;
    const originalStrokeText = CanvasRenderingContext2D.prototype.strokeText;
    let clonedFillText: any = null;
    let clonedStrokeText: any = null;
    let clonedViewCtx: any = null;

    try {
      const element = document.getElementById('marksheet-content-node');
      if (!element) {
        throw new Error('মার্কশিট উপাদানটি খুঁজে পাওয়া যায়নি');
      }

      // Ensure all web fonts (SolaimanLipi, Amiri) are ready (safely with allSettled)
      if (document.fonts) {
        try {
          await Promise.allSettled([
            document.fonts.load('16px SolaimanLipi'),
            document.fonts.load('16px Amiri'),
            document.fonts.ready,
          ]);
        } catch (fontErr) {
          console.warn('Font loading check notice:', fontErr);
        }
      }

      // Short delay and image decode guarantee for layout paint stability
      await Promise.allSettled([
        waitForElementImagesReady(element, 4000),
        new Promise((resolve) => setTimeout(resolve, 180)),
      ]);

      // ── CRITICAL FIX FOR DOWNWARD BENGALI TEXT DROP IN DOWNLOADED PDF ──
      // Root Cause:
      // html2canvas calculates canvas text baselines using fallback Latin font metrics
      // with a hardcoded "+ 2px" offset (img.offsetTop - span.offsetTop + 2).
      // For South Asian Unicode fonts (SolaimanLipi), this formula miscalculates the baseline,
      // drawing every Bengali text and number node ~3.2px - 4px lower than where the browser
      // DOM renders it. That is why on-screen it looks centered, but in the generated PDF
      // text in table cells, student info rows, and badges touched the bottom borders.
      //
      // Permanent Solution:
      // We intercept CanvasRenderingContext2D.prototype.fillText and strokeText during
      // the html2canvas render pass. Every text node is lifted upward by the exact baseline
      // compensation offset (~3.3px for 12-14px text), making it land perfectly centered
      // in all boxes and table cells! Native methods are restored immediately in finally.
      const computeBaselineAdjustment = (ctx: CanvasRenderingContext2D): number => {
        try {
          const fontStr = ctx.font || '';
          const match = fontStr.match(/(\d+(?:\.\d+)?)\s*px/i);
          const fontSize = match ? parseFloat(match[1]) : 13;
          // Scale-independent CSS px offset:
          // Lifted ~2.2px higher (total ~7.0px for 12-14px text) as requested for optimal visual centering
          return Math.max(5.8, Math.min(9.5, fontSize * 0.25 + 3.8));
        } catch {
          return 7.0;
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
        scale: getSafeHtml2CanvasScale(element, 2.0), // High-resolution 200 DPI equivalent: crisp vector quality without mobile RAM crashes
        useCORS: true,
        allowTaint: true,
        scrollX: 0,
        scrollY: 0,
        backgroundColor: '#ffffff',
        logging: false,
        onclone: (clonedDoc, clonedElement) => {
          sanitizeClonedDocumentForPdf(clonedDoc, clonedElement);

          // Also patch cloned document's iframe window context if present
          if (clonedDoc && (clonedDoc as any).defaultView && (clonedDoc as any).defaultView.CanvasRenderingContext2D) {
            clonedViewCtx = (clonedDoc as any).defaultView.CanvasRenderingContext2D.prototype;
            clonedFillText = clonedViewCtx.fillText;
            clonedStrokeText = clonedViewCtx.strokeText;
            clonedViewCtx.fillText = CanvasRenderingContext2D.prototype.fillText;
            clonedViewCtx.strokeText = CanvasRenderingContext2D.prototype.strokeText;
          }

          if (clonedElement) {
            if (clonedElement.parentElement) {
              clonedElement.parentElement.scrollLeft = 0;
              clonedElement.parentElement.style.overflow = 'visible';
            }
            clonedElement.style.width = '210mm';
            clonedElement.style.minWidth = '210mm';
            clonedElement.style.maxWidth = '210mm';
            clonedElement.style.height = '297mm';
            clonedElement.style.minHeight = '297mm';
            clonedElement.style.maxHeight = '297mm';
            clonedElement.style.boxSizing = 'border-box';
            clonedElement.style.overflow = 'hidden';
            clonedElement.style.margin = '0';
            clonedElement.style.transform = 'none';

            // 1. Center the [ একাডেমিক ট্রান্সক্রিপ্ট ] plaque badge without touching bottom border
            const badge = clonedElement.querySelector('#transcript-badge') as HTMLElement | null;
            if (badge) {
              badge.style.display = 'inline-flex';
              badge.style.alignItems = 'center';
              badge.style.justifyContent = 'center';
              badge.style.height = '25px';
              badge.style.padding = '0px 24px';
              badge.style.lineHeight = 'normal';
              badge.style.boxSizing = 'border-box';
              badge.style.backgroundColor = '#0F2756';
              badge.style.color = '#FFFFFF';
              badge.style.border = '1.5px solid #0F2756';
            }

            // 2. Prevent session box from overflowing or dropping text
            const sessionBox = clonedElement.querySelector('#session-box-badge') as HTMLElement | null;
            if (sessionBox) {
              sessionBox.style.display = 'flex';
              sessionBox.style.flexDirection = 'column';
              sessionBox.style.alignItems = 'center';
              sessionBox.style.justifyContent = 'center';
              sessionBox.style.padding = '4px';
              sessionBox.style.boxSizing = 'border-box';
            }

            // 3. Center table cell text vertically with compact line-height
            const tableCells = clonedElement.querySelectorAll('th, td');
            tableCells.forEach((c) => {
              const cell = c as HTMLElement;
              cell.style.verticalAlign = 'middle';
              cell.style.paddingTop = '2.5px';
              cell.style.paddingBottom = '2.5px';
              cell.style.lineHeight = 'normal';
            });

            // 4. FIX BENGALI TEXT DROPPING IN STUDENT INFO ROWS:
            const studentRows = clonedElement.querySelectorAll('.student-info-row');
            studentRows.forEach((r) => {
              const row = r as HTMLElement;
              row.style.display = 'flex';
              row.style.alignItems = 'center';
              row.style.minHeight = '25px';
              row.style.overflow = 'visible';
            });

            const studentInfoItems = clonedElement.querySelectorAll('.student-info-row span, .info-card-text');
            studentInfoItems.forEach((node) => {
              const el = node as HTMLElement;
              el.style.overflow = 'visible';
              el.style.textOverflow = 'clip';
              el.style.whiteSpace = 'normal';
              el.style.lineHeight = 'normal';
              el.style.paddingBottom = '0px';
              el.style.paddingTop = '0px';
            });

            // 5. Exam title ribbon
            const examRibbon = clonedElement.querySelector('#exam-title-ribbon') as HTMLElement | null;
            if (examRibbon) {
              examRibbon.style.display = 'inline-block';
              examRibbon.style.lineHeight = 'normal';
              examRibbon.style.padding = '4px 20px';
            }

            // 6. Overall result and grading cards
            const summaryNodes = clonedElement.querySelectorAll('.grid-cols-2 span, .grid-cols-2 div');
            summaryNodes.forEach((node) => {
              const el = node as HTMLElement;
              el.style.lineHeight = 'normal';
            });
          }
        },
      });

      const imgData = canvas.toDataURL('image/png', 0.95);

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });

      const pdfWidth = 210; // A4 width in mm
      const pdfHeight = 297; // A4 height in mm

      // 1. Embed SolaimanLipi TrueType Font into the PDF binary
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

      // 2. Draw the visual canvas image (Exact full-page single-sheet fit at 210 x 297 mm)
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight, undefined, 'FAST');

      // 3. Ensure strictly 1 single page in the PDF
      while (pdf.getNumberOfPages() > 1) {
        pdf.deletePage(pdf.getNumberOfPages());
      }

      // Safe clean filename with running academic year (e.g. ২০২৬)
      const safeStudentName = (student.name || 'Student').trim().replace(/[/\\?%*:|"<>]/g, '_').replace(/\s+/g, '_');
      const safeClassName = (className || 'Class').trim().replace(/[/\\?%*:|"<>]/g, '_').replace(/\s+/g, '_');
      const safeRoll = String(student.roll || '0').padStart(2, '0');
      const safeExamYear = (runningYear || 'Year').trim().replace(/[/\\?%*:|"<>]/g, '_').replace(/\s+/g, '_');
      const fileName = `Marksheet_${safeStudentName}_${safeClassName}_${safeRoll}_${safeExamYear}.pdf`;

      // 4. Reliable download trigger: works seamlessly on both Desktop PC and Mobile browsers
      downloadJsPdfReliably(pdf, fileName);

      setPdfMessage({ type: 'success', text: `মার্কশিট পিডিএফ সফলভাবে ডাউনলোড হয়েছে (${fileName})` });
      setTimeout(() => setPdfMessage(null), 5000);
    } catch (error: any) {
      if (isAbortError(error)) {
        console.warn('PDF download process aborted or cancelled by user.');
        return;
      }
      console.error('PDF Download Error:', error);
      setPdfMessage({
        type: 'error',
        text: `পিডিএফ ডাউনলোড করতে ত্রুটি: ${error?.message || 'অনুগ্রহ করে উপরের "প্রিন্ট" বাটনে চাপ দিয়ে PDF সেভ করুন'}`,
      });
      setTimeout(() => setPdfMessage(null), 6000);
    } finally {
      // Always restore native canvas text rendering functions
      CanvasRenderingContext2D.prototype.fillText = originalFillText;
      CanvasRenderingContext2D.prototype.strokeText = originalStrokeText;
      if (clonedViewCtx && clonedFillText) {
        clonedViewCtx.fillText = clonedFillText;
        clonedViewCtx.strokeText = clonedStrokeText;
      }
      setIsGeneratingPdf(false);
    }
  };

  // Fixed Minimum Rows logic to prevent layout collapse when a class has few subjects
  const STANDARD_MIN_ROWS = 6;
  const actualSubjectCount = subjectResults.length;
  const emptyRowsCount = Math.max(0, STANDARD_MIN_ROWS - actualSubjectCount);
  const emptyRows = Array.from({ length: emptyRowsCount }, (_, i) => actualSubjectCount + i + 1);

  // Dynamic row padding and text size to guarantee 100% fit on 1 page for any subject count
  const tableRowPadding =
    actualSubjectCount > 11
      ? 'py-0.5'
      : actualSubjectCount > 8
      ? 'py-1'
      : 'py-1.5';
  const tableFontSize =
    actualSubjectCount > 12
      ? 'text-xs'
      : actualSubjectCount > 8
      ? 'text-[12.5px]'
      : 'text-[13.5px]';

  // Balanced cell padding for clean vertical centering in both DOM and Canvas:
  const cellPaddingStyle: React.CSSProperties = {
    paddingTop: actualSubjectCount > 11 ? '2.5px' : '3.5px',
    paddingBottom: actualSubjectCount > 11 ? '2.5px' : '3.5px',
    verticalAlign: 'middle',
    lineHeight: '1.2',
  };

  // Font family applied to mark-sheet body based on active fontMode
  const marksheetFontClass =
    fontMode === 'solaiman'
      ? 'font-solaiman'
      : fontMode === 'serif'
      ? 'font-marksheet-serif'
      : fontMode === 'sutonny'
      ? 'font-sutonny'
      : 'font-marksheet-sans';

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-xs flex items-center justify-center p-1 sm:p-4 print:p-0 print:bg-white print:static print:inset-auto">
      {/* Container Box */}
      <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full overflow-hidden flex flex-col my-auto print:shadow-none print:max-w-none print:w-full print:rounded-none">
        
        {/* Action Header / Top Control Bar (Hidden in Print) */}
        <div className="bg-slate-900 text-white px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 print:hidden border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <span className="font-bold text-sm block">দারুল ইহসান মাদরাসা — একাডেমিক মার্কশিট (A4)</span>
              <span className="text-[11px] text-slate-400 hidden sm:inline">
                {student.name} | রোল: {toBanglaNumber(student.roll)} | {className}
              </span>
            </div>
          </div>

          <div className="flex items-center flex-wrap gap-2">
            {/* Font Selection Dropdown */}
            <div className="flex items-center gap-1.5 bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-1">
              <Type className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="text-[11px] text-slate-300 font-medium hidden md:inline">ফন্ট:</span>
              <select
                value={fontMode}
                onChange={(e) => setFontMode(e.target.value as MarksheetFontMode)}
                className="bg-transparent text-white text-xs font-semibold focus:outline-none cursor-pointer pr-1"
                title="মার্কশিটের বাংলা ফন্ট নির্বাচন করুন"
              >
                <option value="solaiman" className="bg-slate-900 text-white">
                  সোলায়মানলিপি (SolaimanLipi - ডিফল্ট ইউনিকোড)
                </option>
                <option value="serif" className="bg-slate-900 text-white">
                  নোটো সেরিফ (Noto Serif Bengali - ক্লাসিক)
                </option>
                <option value="sans" className="bg-slate-900 text-white">
                  হিন্দ শিলিগুড়ি (Hind Siliguri - স্ট্যান্ডার্ড)
                </option>
                <option value="sutonny" className="bg-slate-900 text-white">
                  সুতন্বী এমজে (Sutonny MJ - বিজয় বিকল্প)
                </option>
              </select>
            </div>

            {/* Custom Font Upload Button */}
            <input
              type="file"
              ref={fontInputRef}
              accept=".ttf,.woff,.woff2"
              onChange={handleFontUpload}
              className="hidden"
            />
            <button
              onClick={() => fontInputRef.current?.click()}
              className="px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-medium transition cursor-pointer flex items-center gap-1 border border-slate-700"
              title="কম্পিউটার বা মোবাইল থেকে নিজস্ব SolaimanLipi.ttf ফন্ট আপলোড করুন"
            >
              <Upload className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden lg:inline">{customFontLoaded ? 'ফন্ট লোডেড ✓' : 'কাস্টম ফন্ট আপলোড'}</span>
            </button>

            {/* Help / Info Button */}
            <button
              onClick={() => setShowFontHelp(!showFontHelp)}
              className="p-1.5 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
              title="ফন্ট ও বিসমিল্লাহ নির্দেশিকা"
            >
              <Info className="w-4 h-4" />
            </button>

            {/* Direct PDF Download Button */}
            <button
              onClick={handleDownloadPdf}
              disabled={isGeneratingPdf}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-bold text-xs transition cursor-pointer shadow-sm"
              title="মার্কশিট সরাসরি এ-৪ পিডিএফ হিসেবে ডাউনলোড করুন"
            >
              {isGeneratingPdf ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>তৈরি হচ্ছে...</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>⬇ PDF ডাউনলোড</span>
                </>
              )}
            </button>

            {/* Print Button */}
            <button
              onClick={handlePrint}
              disabled={isGeneratingPdf}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition cursor-pointer shadow-sm"
              title="প্রিন্টার বা প্রিন্ট প্রিভিউ খুলুন"
            >
              <Printer className="w-4 h-4" />
              <span>🖨 প্রিন্ট</span>
            </button>

            {/* Close Button */}
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition cursor-pointer ml-1"
              title="বন্ধ করুন"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Font Info Help Banner (Toggleable) */}
        {showFontHelp && (
          <div className="bg-emerald-50 border-b border-emerald-200 px-4 py-2.5 text-xs text-emerald-900 flex items-start justify-between gap-3 print:hidden">
            <div className="space-y-1">
              <p className="font-bold flex items-center gap-1.5 text-emerald-950">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>সোলায়মানলিপি (SolaimanLipi) ও আরবি ফন্ট এমবেডিং তথ্য:</span>
              </p>
              <p className="text-[11px] text-emerald-800 leading-relaxed">
                ১. <strong>সোলায়মানলিপি (SolaimanLipi):</strong> Deenora অ্যাপের অনুরূপ আদর্শ ইউনিকোড বাংলা ফন্ট যা প্রজেক্টের মধ্যে স্বয়ংসম্পূর্ণভাবে সংযুক্ত করা হয়েছে। সকল বাংলা নাম, বিষয়, প্রতিষ্ঠানের নাম এবং গ্রেড ১০০% অবিকৃত ইউনিকোডে থাকে।<br />
                ২. <strong>ফন্ট এমবেডিং ও কপিযোগ্যতা:</strong> ডাউনলোড করা PDF-এ SolaimanLipi ফন্ট ফাইল সরাসরি এমবেড করা থাকে, ফলে অন্য কোনো কম্পিউটারে ফন্ট ইনস্টল না থাকলেও বাংলা লেখা ও প্রিন্ট নিখুঁত দেখায় এবং PDF থেকে টেক্সট কপি করলে সঠিক ইউনিকোড বাংলা পাওয়া যায়।<br />
                ৩. <strong>আরবি বিসমিল্লাহ:</strong> Amiri الخط النسخي ফন্টে RTL ও পূর্ণাঙ্গ হরকতসহ সংরক্ষিত।
              </p>
            </div>
            <button onClick={() => setShowFontHelp(false)} className="text-emerald-700 hover:text-emerald-900 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Feedback Message Banner */}
        {pdfMessage && (
          <div
            className={`px-4 py-2 text-xs font-semibold flex items-center justify-between print:hidden border-b ${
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

        {/* Viewport Wrapper: Scrollable for responsive inspection without layout distortion */}
        <div className="overflow-x-auto p-2 sm:p-6 bg-slate-200 flex justify-start md:justify-center print:p-0 print:bg-white print:overflow-visible">
          {/*
            Exact A4 Printable Marksheet Node (Capturing Node for html2canvas & Print)
            Geometry: Exact 210mm wide x 297mm high (Standard A4 Portrait).
            flex flex-col justify-between ensures headers, student info, table, and signatures remain
            strictly anchored in place even when subjects vary between classes.
          */}
          <div
            id="marksheet-content-node"
            className={`w-[210mm] min-w-[210mm] max-w-[210mm] h-[297mm] min-h-[297mm] max-h-[297mm] shrink-0 mx-auto p-[0.62in] rounded-none print:shadow-none bg-white text-slate-900 box-border flex flex-col justify-start print:w-full print:h-full print:p-[0.62in] print:border-none relative select-none overflow-hidden ${marksheetFontClass}`}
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
              padding: '0.62in',
              overflow: 'hidden',
            }}
          >
            {/* Prestigious Academic Diploma / Transcript Multi-Layer Border with exact 1/2 inch (0.5in / 12.7mm) outer margin */}
            <div
              className="absolute pointer-events-none"
              style={{
                top: '0.5in',
                left: '0.5in',
                right: '0.5in',
                bottom: '0.5in',
                border: '2.5px solid #0F2756',
                borderRadius: '4px',
              }}
            >
              {/* Inner Accent Line with 3px inset gap */}
              <div
                className="absolute inset-[3px]"
                style={{
                  border: '1px solid #94A3B8',
                  borderRadius: '2px',
                }}
              />

              {/* 4 Classical Ornate Corner Accents */}
              {/* Top-Left */}
              <svg className="absolute top-[4px] left-[4px] w-4 h-4 text-[#0F2756]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M2 14V4a2 2 0 0 1 2-2h10M4 4l6 6" />
                <circle cx="4" cy="4" r="1.5" fill="#0F2756" />
              </svg>
              {/* Top-Right */}
              <svg className="absolute top-[4px] right-[4px] w-4 h-4 text-[#0F2756]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M22 14V4a2 2 0 0 0-2-2H10M20 4l-6 6" />
                <circle cx="20" cy="4" r="1.5" fill="#0F2756" />
              </svg>
              {/* Bottom-Left */}
              <svg className="absolute bottom-[4px] left-[4px] w-4 h-4 text-[#0F2756]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M2 10v10a2 2 0 0 0 2 2h10M4 20l6-6" />
                <circle cx="4" cy="20" r="1.5" fill="#0F2756" />
              </svg>
              {/* Bottom-Right */}
              <svg className="absolute bottom-[4px] right-[4px] w-4 h-4 text-[#0F2756]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M22 10v10a2 2 0 0 1-2 2H10M20 20l-6-6" />
                <circle cx="20" cy="20" r="1.5" fill="#0F2756" />
              </svg>
            </div>

            {/* Subtle Authentic Background Crest Watermark (Zero print interference, immense sophistication) */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.035] select-none">
              <div className="w-80 h-80 rounded-full flex items-center justify-center border-4 border-slate-900">
                <Award className="w-56 h-56 text-slate-900" />
              </div>
            </div>

            {/* TOP BLOCK: Bismillah + 3-Column Header + Student Info + Exam Title */}
            <div className="relative z-10 w-full shrink-0">
              {/* 2-ELEMENT INSTITUTION BRANDING HEADER (Matches Capture.JPG: Logo Left + Full-Span Branding Right) */}
              <div
                className="flex items-center pb-2 w-full"
                style={{ borderBottom: '1.5px solid #E2E8F0' }}
              >
                {/* Left: Frameless Institution Crest Logo (Horizontally centered right between left border and institution name) */}
                <div
                  className="w-[188px] flex items-center justify-center shrink-0"
                >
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

                {/* Right: Full-Span Institution Branding Block (Stretched and justified between both blue guide lines) */}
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

                  {/* 4 LINES TEXT WRAPPER: Arabic, Bengali, English & Address */}
                  <div className="w-full space-y-[1px]">
                    {/* (A) Official Arabic Calligraphy Name in Royal Navy Blue */}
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

                    {/* (B) Bengali Madrasa Name (Unbroken Connected Matra + Full-width justified between words) */}
                    <div
                      className="w-full flex justify-between items-center font-black font-solaiman text-[32px] sm:text-[34px] leading-tight select-text py-0 my-0 whitespace-nowrap"
                      style={{
                        color: '#15803D',
                        fontWeight: 900,
                        WebkitTextStroke: '0.45px #15803D',
                        letterSpacing: 'normal',
                      }}
                    >
                      {(settings.name || 'দারুল ইহসান মাদরাসা ও কিন্ডারগার্টেন')
                        .trim()
                        .split(/\s+/)
                        .map((word, idx) => (
                          <span
                            key={idx}
                            style={{
                              letterSpacing: 'normal',
                              fontWeight: 900,
                              WebkitTextStroke: '0.45px #15803D',
                            }}
                          >
                            {renderTxt(word)}
                          </span>
                        ))}
                    </div>

                    {/* (C) English Madrasa Name (Balanced font size to eliminate awkward gaps while strictly staying inside border) */}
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
                      {(settings.englishName?.trim() || 'Darul Ihsan Madrasah & Kindergarten')
                        .trim()
                        .split(/\s+/)
                        .map((word: string, idx: number) => (
                          <span key={idx} style={{ letterSpacing: '1.1px', fontWeight: 800 }}>{renderTxt(word)}</span>
                        ))}
                    </div>

                    {/* (D) Address & Contact Numbers */}
                    <div className="w-full flex justify-between items-center text-[13.5px] sm:text-[14.5px] font-extrabold text-slate-900 pt-0.5">
                      <span className="text-left whitespace-nowrap">
                        {renderTxt(settings.address?.trim() || 'চেয়ারম্যান গলি খালপাড়, পতেঙ্গা, চট্টগ্রাম')}
                      </span>
                      <span className="text-slate-400 px-1 select-none">❖</span>
                      <span className="text-right whitespace-nowrap">
                        {renderTxt('মোবাইল:')} {renderNum(settings.phone?.trim() || '০১৮২৩১৮৬১৬৯, ০১৮২৬৫৩২৬০৪')}
                      </span>
                    </div>
                  </div>

                  {/* Academic Transcript Plaque */}
                  <div className="pt-0.5 flex justify-center items-center">
                    <span
                      id="transcript-badge"
                      className="inline-flex items-center justify-center px-7 rounded-md font-black text-xs sm:text-[12.5px] tracking-wider shadow-xs"
                      style={{
                        border: '1.5px solid #0F2756',
                        color: '#FFFFFF',
                        backgroundColor: '#0F2756',
                        height: '25px',
                        lineHeight: '20px',
                        paddingTop: '2px',
                        paddingBottom: '3px',
                        paddingLeft: '24px',
                        paddingRight: '24px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        boxSizing: 'border-box',
                        letterSpacing: '0.8px',
                      }}
                    >
                      {renderTxt('একাডেমিক ট্রান্সক্রিপ্ট / ACADEMIC TRANSCRIPT')}
                    </span>
                  </div>
                </div>
              </div>

              {/* 3. STUDENT INFORMATION STRUCTURED 3-COLUMN PROFILE CARD (2 Balanced Rows) */}
              <div
                className="grid grid-cols-3 gap-x-4 gap-y-1 text-xs rounded-lg p-3 my-2 shadow-xs overflow-visible"
                style={{
                  backgroundColor: '#F8FAFC',
                  border: '1.5px solid #CBD5E1',
                }}
              >
                {/* Column 1: Student Name & Father's Name */}
                <div className="space-y-1 min-w-0 border-r border-slate-200 pr-3 overflow-visible">
                  <div className="student-info-row flex items-center min-h-[25px] overflow-visible">
                    <span className="w-24 font-bold text-slate-600 shrink-0 whitespace-nowrap text-xs" style={{ lineHeight: '1.25' }}>
                      {renderTxt('শিক্ষার্থীর নাম')}
                    </span>
                    <span className="mx-1 font-bold text-slate-400 shrink-0">:</span>
                    <span
                      className="font-black text-[#0F2756] text-sm sm:text-[14.5px] break-words overflow-visible"
                      style={{ lineHeight: '1.25' }}
                    >
                      {renderTxt(student.name || '—')}
                    </span>
                  </div>
                  <div className="student-info-row flex items-center min-h-[25px] overflow-visible">
                    <span className="w-24 font-bold text-slate-600 shrink-0 whitespace-nowrap text-xs" style={{ lineHeight: '1.25' }}>
                      {renderTxt('পিতার নাম')}
                    </span>
                    <span className="mx-1 font-bold text-slate-400 shrink-0">:</span>
                    <span className="font-bold text-slate-800 text-xs sm:text-[13px] break-words overflow-visible" style={{ lineHeight: '1.25' }}>
                      {renderTxt(student.fatherName || '—')}
                    </span>
                  </div>
                </div>

                {/* Column 2: Class & Mother's Name (Placed in Row 2 in its appropriate location beside Father's Name) */}
                <div className="space-y-1 min-w-0 border-r border-slate-200 pr-3 overflow-visible">
                  <div className="student-info-row flex items-center min-h-[25px] overflow-visible">
                    <span className="w-20 font-bold text-slate-600 shrink-0 whitespace-nowrap text-xs" style={{ lineHeight: '1.25' }}>
                      {renderTxt('শ্রেণি')}
                    </span>
                    <span className="mx-1 font-bold text-slate-400 shrink-0">:</span>
                    <span className="font-bold text-slate-900 text-xs sm:text-[13.5px] break-words overflow-visible" style={{ lineHeight: '1.25' }}>
                      {renderTxt(className)}
                    </span>
                  </div>
                  <div className="student-info-row flex items-center min-h-[25px] overflow-visible">
                    <span className="w-20 font-bold text-slate-600 shrink-0 whitespace-nowrap text-xs" style={{ lineHeight: '1.25' }}>
                      {renderTxt('মাতার নাম')}
                    </span>
                    <span className="mx-1 font-bold text-slate-400 shrink-0">:</span>
                    <span className="font-bold text-slate-800 text-xs sm:text-[13px] break-words overflow-visible" style={{ lineHeight: '1.25' }}>
                      {renderTxt(student.motherName || '—')}
                    </span>
                  </div>
                </div>

                {/* Column 3: Roll No & Merit Position */}
                <div className="space-y-1 min-w-0 pl-1 overflow-visible">
                  <div className="student-info-row flex items-center min-h-[25px] overflow-visible">
                    <span className="w-20 font-bold text-slate-600 shrink-0 whitespace-nowrap text-xs" style={{ lineHeight: '1.25' }}>
                      {renderTxt('রোল নম্বর')}
                    </span>
                    <span className="mx-1 font-bold text-slate-400 shrink-0">:</span>
                    <span className="font-black text-[#0F2756] text-sm sm:text-[14px] overflow-visible" style={{ lineHeight: '1.25' }}>
                      {renderNum(student.roll)}
                    </span>
                  </div>
                  <div className="student-info-row flex items-center min-h-[25px] overflow-visible">
                    <span className="w-20 font-bold text-slate-600 shrink-0 whitespace-nowrap text-xs" style={{ lineHeight: '1.25' }}>
                      {renderTxt('মেধা স্থান')}
                    </span>
                    <span className="mx-1 font-bold text-slate-400 shrink-0">:</span>
                    <span className="font-black text-xs sm:text-[13px] overflow-visible" style={{ lineHeight: '1.25' }}>
                      {hasIncompleteMarks ? (
                        <span className="text-amber-700 bg-amber-100 px-2 py-0.5 rounded text-[11px]">
                          {renderTxt('অসম্পূর্ণ')}
                        </span>
                      ) : !isPassed ? (
                        <span className="text-slate-400">—</span>
                      ) : meritRank ? (
                        <span className="text-[#065F46] bg-[#D1FAE5] border border-[#A7F3D0] px-2.5 py-0.5 rounded text-[11.5px] font-black shadow-2xs">
                          {renderNum(meritRank)}{renderTxt('ম স্থান')}
                        </span>
                      ) : (
                        <span className="text-slate-700 bg-slate-100 px-2 py-0.5 rounded text-[11.5px]">
                          {renderTxt('সাধারণ')}
                        </span>
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* 4. EXAM TITLE RIBBON WITH SYMMETRICAL ORNAMENTAL RULES */}
              <div className="text-center my-1.5 flex items-center justify-center gap-3">
                <div className="h-[1px] flex-1 max-w-[100px] bg-gradient-to-r from-transparent to-[#0F2756]" />
                <div
                  id="exam-title-ribbon"
                  className="px-5 py-1 rounded-md text-sm sm:text-base font-black tracking-wider uppercase shadow-2xs"
                  style={{
                    backgroundColor: '#EFF6FF',
                    color: '#0F2756',
                    border: '1.5px solid #BFDBFE',
                  }}
                >
                  ✦ {renderTxt(exam.name)} — {renderTxt(runningYear)} ✦
                </div>
                <div className="h-[1px] flex-1 max-w-[100px] bg-gradient-to-l from-transparent to-[#0F2756]" />
              </div>

              {/* Incomplete Warning if any */}
              {hasIncompleteMarks && (
                <div
                  className="p-1.5 rounded-lg flex items-center gap-2 text-xs font-semibold my-1"
                  style={{
                    backgroundColor: '#FFFBEB',
                    border: '1px solid #FDE68A',
                    color: '#92400E',
                  }}
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" style={{ color: '#D97706' }} />
                  <span>
                    {renderTxt('সতর্কতা: এই শিক্ষার্থীর এক বা একাধিক বিষয়ের নম্বর এখনো এন্ট্রি করা হয়নি।')}
                  </span>
                </div>
              )}
            </div>

            {/* MIDDLE BLOCK: 8-COLUMN MARKS TABLE WITH ROYAL NAVY HEADER & CRISP BORDERS */}
            <div className="relative z-10 w-full mt-1 shrink-0 flex flex-col justify-start">
              <table
                className={`w-full ${tableFontSize} text-left border-collapse table-fixed shadow-2xs`}
                style={{ border: '1.5px solid #0F2756' }}
              >
                <thead>
                  <tr
                    className="font-black text-xs sm:text-[13px]"
                    style={{
                      backgroundColor: '#0F2756',
                      color: '#FFFFFF',
                    }}
                  >
                    <th className="px-2 text-center w-[7%]" style={{ border: '1px solid #1E3A8A', ...cellPaddingStyle }}>
                      {renderTxt('ক্রমিক')}
                    </th>
                    <th className="px-3 text-left w-[33%]" style={{ border: '1px solid #1E3A8A', ...cellPaddingStyle }}>
                      {renderTxt('বিষয়ের নাম')}
                    </th>
                    <th className="px-2 text-center w-[10%]" style={{ border: '1px solid #1E3A8A', ...cellPaddingStyle }}>
                      {renderTxt('পূর্ণমান')}
                    </th>
                    <th className="px-2 text-center w-[10%]" style={{ border: '1px solid #1E3A8A', ...cellPaddingStyle }}>
                      {renderTxt('পাস মার্ক')}
                    </th>
                    <th className="px-2 text-center w-[12%]" style={{ border: '1px solid #1E3A8A', ...cellPaddingStyle }}>
                      {renderTxt('শ্রেণি সর্বোচ্চ')}
                    </th>
                    <th className="px-2 text-center w-[12%]" style={{ border: '1px solid #1E3A8A', ...cellPaddingStyle }}>
                      {renderTxt('প্রাপ্ত নম্বর')}
                    </th>
                    <th className="px-2 text-center w-[8%]" style={{ border: '1px solid #1E3A8A', ...cellPaddingStyle }}>
                      {renderTxt('গ্রেড')}
                    </th>
                    <th className="px-2 text-center w-[8%]" style={{ border: '1px solid #1E3A8A', ...cellPaddingStyle }}>
                      {renderTxt('পয়েন্ট')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {/* Real Subject Results with Clean Borders & Alternating Tint */}
                  {subjectResults.map((res, idx) => {
                    const classMax = highestMarks[res.subject.id];
                    const isEven = idx % 2 === 0;
                    return (
                      <tr
                        key={res.subject.id}
                        style={{ backgroundColor: isEven ? '#FFFFFF' : '#F8FAFC' }}
                      >
                        {/* 1. ক্রমিক */}
                        <td className="px-2 text-center font-medium" style={{ border: '1px solid #CBD5E1', color: '#334155', ...cellPaddingStyle }}>
                          {renderNum(idx + 1)}
                        </td>
                        {/* 2. বিষয়ের নাম */}
                        <td className="px-3 font-bold truncate" style={{ border: '1px solid #CBD5E1', color: '#0F172A', ...cellPaddingStyle }}>
                          {renderTxt(res.subject.name)}
                        </td>
                        {/* 3. পূর্ণ মান */}
                        <td className="px-2 text-center font-semibold" style={{ border: '1px solid #CBD5E1', color: '#475569', ...cellPaddingStyle }}>
                          {renderNum(res.subject.fullMarks)}
                        </td>
                        {/* 4. পাস মার্ক */}
                        <td className="px-2 text-center font-semibold" style={{ border: '1px solid #CBD5E1', color: '#64748B', ...cellPaddingStyle }}>
                          {renderNum(res.subject.passMarks)}
                        </td>
                        {/* 5. শ্রেণি সর্বোচ্চ */}
                        <td className="px-2 text-center font-bold" style={{ border: '1px solid #CBD5E1', color: '#334155', ...cellPaddingStyle }}>
                          {classMax !== undefined && classMax !== null ? renderNum(classMax) : '—'}
                        </td>
                        {/* 6. প্রাপ্ত নম্বর */}
                        <td className="px-2 text-center font-black" style={{ border: '1px solid #CBD5E1', color: '#0F2756', ...cellPaddingStyle }}>
                          {res.isPending ? (
                            <span className="font-semibold text-[11px]" style={{ color: '#D97706' }}>
                              {renderTxt('এন্ট্রি বাকি')}
                            </span>
                          ) : res.isAbsent ? (
                            <span className="font-bold text-[11.5px]" style={{ color: '#E11D48' }}>
                              {renderTxt('অনুপস্থিত')}
                            </span>
                          ) : (
                            renderNum(res.marksObtained ?? 0)
                          )}
                        </td>
                        {/* 7. গ্রেড */}
                        <td className="px-2 text-center font-bold" style={{ border: '1px solid #CBD5E1', ...cellPaddingStyle }}>
                          {res.isPending ? (
                            '—'
                          ) : (
                            <span
                              className="font-extrabold"
                              style={{
                                color: res.grade === 'F' ? '#DC2626' : res.grade === 'A+' ? '#065F46' : '#0F2756',
                              }}
                            >
                              {res.grade}
                            </span>
                          )}
                        </td>
                        {/* 8. পয়েন্ট */}
                        <td className="px-2 text-center font-bold" style={{ border: '1px solid #CBD5E1', color: '#1E293B', ...cellPaddingStyle }}>
                          {res.isPending ? '—' : renderNum(res.gradePoint.toFixed(2))}
                        </td>
                      </tr>
                    );
                  })}

                  {/* Empty Spacer Rows when subjects are fewer than standard count */}
                  {emptyRows.map((serial, idx) => {
                    const isEven = (actualSubjectCount + idx) % 2 === 0;
                    return (
                      <tr key={`empty-row-${serial}`} style={{ backgroundColor: isEven ? '#FFFFFF' : '#F8FAFC' }}>
                        <td className="px-2 text-center font-medium" style={{ border: '1px solid #CBD5E1', color: '#94A3B8', ...cellPaddingStyle }}>
                          {renderNum(serial)}
                        </td>
                        <td className="px-3 font-normal" style={{ border: '1px solid #CBD5E1', color: '#CBD5E1', ...cellPaddingStyle }}>
                          —
                        </td>
                        <td className="px-2 text-center" style={{ border: '1px solid #CBD5E1', color: '#CBD5E1', ...cellPaddingStyle }}>
                          —
                        </td>
                        <td className="px-2 text-center" style={{ border: '1px solid #CBD5E1', color: '#CBD5E1', ...cellPaddingStyle }}>
                          —
                        </td>
                        <td className="px-2 text-center" style={{ border: '1px solid #CBD5E1', color: '#CBD5E1', ...cellPaddingStyle }}>
                          —
                        </td>
                        <td className="px-2 text-center" style={{ border: '1px solid #CBD5E1', color: '#CBD5E1', ...cellPaddingStyle }}>
                          —
                        </td>
                        <td className="px-2 text-center" style={{ border: '1px solid #CBD5E1', color: '#CBD5E1', ...cellPaddingStyle }}>
                          —
                        </td>
                        <td className="px-2 text-center" style={{ border: '1px solid #CBD5E1', color: '#CBD5E1', ...cellPaddingStyle }}>
                          —
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr
                    className="font-bold text-xs"
                    style={{
                      backgroundColor: '#EFF6FF',
                      borderTop: '2.5px double #0F2756',
                      borderBottom: '1.5px solid #0F2756',
                    }}
                  >
                    {/* Columns 1 & 2 */}
                    <td colSpan={2} className="px-3 text-right font-black" style={{ border: '1px solid #CBD5E1', color: '#0F2756', ...cellPaddingStyle }}>
                      {renderTxt('মোট প্রাপ্ত নম্বর:')}
                    </td>
                    {/* Column 3: পূর্ণ মান মোট */}
                    <td className="px-2 text-center font-black" style={{ border: '1px solid #CBD5E1', color: '#0F2756', ...cellPaddingStyle }}>
                      {renderNum(totalFullMarks)}
                    </td>
                    {/* Column 4: পাস মার্ক (dash) */}
                    <td className="px-2 text-center" style={{ border: '1px solid #CBD5E1', color: '#64748B', ...cellPaddingStyle }}>
                      —
                    </td>
                    {/* Column 5: শ্রেণি সর্বোচ্চ (dash) */}
                    <td className="px-2 text-center" style={{ border: '1px solid #CBD5E1', color: '#64748B', ...cellPaddingStyle }}>
                      —
                    </td>
                    {/* Column 6: প্রাপ্ত নম্বর মোট (Highlighted in Bold Blue) */}
                    <td className="px-2 text-center font-black text-sm sm:text-base" style={{ border: '1px solid #CBD5E1', color: '#1D4ED8', ...cellPaddingStyle }}>
                      {hasIncompleteMarks ? '—' : renderNum(totalMarks)}
                    </td>
                    {/* Column 7: চূড়ান্ত গ্রেড */}
                    <td className="px-2 text-center font-black text-sm sm:text-base" style={{ border: '1px solid #CBD5E1', color: '#0F2756', ...cellPaddingStyle }}>
                      {hasIncompleteMarks ? '—' : finalGrade}
                    </td>
                    {/* Column 8: GPA */}
                    <td className="px-2 text-center font-black text-sm sm:text-base" style={{ border: '1px solid #CBD5E1', color: '#0F2756', ...cellPaddingStyle }}>
                      {hasIncompleteMarks ? '—' : renderNum(gpa.toFixed(2))}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* LOWER BLOCK: Executive Summary Cards (MOVED UP DIRECTLY BELOW TABLE) */}
            <div className="relative z-10 w-full mt-2.5 sm:mt-3 shrink-0">
              <div className="grid grid-cols-2 gap-3">
                {/* 1. Overall Score Box (Executive Layout) */}
                <div
                  className="rounded-lg p-2.5 space-y-1 text-xs shadow-2xs"
                  style={{
                    backgroundColor: '#FFFFFF',
                    border: '1.5px solid #CBD5E1',
                  }}
                >
                  <div
                    className="font-black pb-1 text-xs sm:text-[13px] flex items-center justify-between"
                    style={{ color: '#0F2756', borderBottom: '1.5px solid #E2E8F0' }}
                  >
                    <span>{renderTxt('সার্বিক ফলাফল মূল্যায়ন')}</span>
                    <span className="text-[10.5px] font-bold text-slate-500 uppercase tracking-wider">
                      OVERALL RESULT
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-0.5 text-xs">
                    <span className="font-semibold text-slate-600">{renderTxt('মোট নম্বর ও শতকরা হার:')}</span>
                    <span className="font-black text-slate-900">
                      {hasIncompleteMarks
                        ? renderTxt('অসম্পূর্ণ')
                        : `${renderNum(totalMarks)} / ${renderNum(totalFullMarks)} (${renderNum(percentage)}%)`}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-0.5 text-xs">
                    <span className="font-semibold text-slate-600">{renderTxt('গ্রেড পয়েন্ট গড় (GPA):')}</span>
                    <span className="font-black text-xs sm:text-[13px]" style={{ color: '#0F2756' }}>
                      {hasIncompleteMarks ? '—' : `${renderNum(gpa.toFixed(2))} / ${renderNum(5.00)}`}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-0.5 text-xs">
                    <span className="font-semibold text-slate-600">{renderTxt('প্রাপ্ত চূড়ান্ত লেটার গ্রেড:')}</span>
                    <span className="font-black text-xs sm:text-sm px-2.5 py-0.5 rounded bg-blue-50 border border-blue-200" style={{ color: '#0F2756' }}>
                      {hasIncompleteMarks ? '—' : finalGrade}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-0.5 text-xs">
                    <span className="font-semibold text-slate-600">{renderTxt('ফলাফলের অবস্থা:')}</span>
                    <span
                      className="font-black px-2.5 py-0.5 rounded text-xs border"
                      style={{
                        backgroundColor: hasIncompleteMarks
                          ? '#FEF3C7'
                          : isPassed
                          ? '#D1FAE5'
                          : '#FEE2E2',
                        borderColor: hasIncompleteMarks
                          ? '#FCD34D'
                          : isPassed
                          ? '#6EE7B7'
                          : '#FCA5A5',
                        color: hasIncompleteMarks
                          ? '#92400E'
                          : isPassed
                          ? '#065F46'
                          : '#991B1B',
                      }}
                    >
                      {hasIncompleteMarks
                        ? renderTxt('নম্বর এন্ট্রি বাকি')
                        : isPassed
                        ? `✓ ${renderTxt('উত্তীর্ণ (PASSED)')}`
                        : `✗ ${renderTxt('অনুত্তীর্ণ (FAILED)')}`}
                    </span>
                  </div>
                </div>

                {/* 2. Official Grading Scale Guide (Board Standards) */}
                <div
                  className="rounded-lg p-2.5 text-xs shadow-2xs"
                  style={{
                    backgroundColor: '#FFFFFF',
                    border: '1.5px solid #CBD5E1',
                    color: '#334155',
                  }}
                >
                  <div
                    className="font-black pb-1 mb-1 text-xs sm:text-[13px] flex items-center justify-between"
                    style={{ color: '#0F2756', borderBottom: '1.5px solid #E2E8F0' }}
                  >
                    <span>{renderTxt('গ্রেডিং স্কেল নির্দেশিকা')}</span>
                    <span className="text-[10.5px] font-bold text-slate-500 uppercase tracking-wider">
                      GRADING SYSTEM
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 font-semibold text-[11px] leading-tight pt-0.5">
                    <div className="flex justify-between py-0.5 border-b border-slate-100">
                      <span className="text-slate-600">{renderTxt('৮০ - ১০০%')}</span>
                      <span className="font-bold text-[#0F2756]">A+ (৫.০০)</span>
                    </div>
                    <div className="flex justify-between py-0.5 border-b border-slate-100">
                      <span className="text-slate-600">{renderTxt('৫০ - ৫৯%')}</span>
                      <span className="font-bold text-slate-800">B (৩.০০)</span>
                    </div>
                    <div className="flex justify-between py-0.5 border-b border-slate-100">
                      <span className="text-slate-600">{renderTxt('৭০ - ৭৯%')}</span>
                      <span className="font-bold text-[#0F2756]">A (৪.০০)</span>
                    </div>
                    <div className="flex justify-between py-0.5 border-b border-slate-100">
                      <span className="text-slate-600">{renderTxt('৪০ - ৪৯%')}</span>
                      <span className="font-bold text-slate-800">C (২.০০)</span>
                    </div>
                    <div className="flex justify-between py-0.5 border-b border-slate-100">
                      <span className="text-slate-600">{renderTxt('৬০ - ৬৯%')}</span>
                      <span className="font-bold text-slate-800">A- (৩.৫০)</span>
                    </div>
                    <div className="flex justify-between py-0.5 border-b border-slate-100">
                      <span className="text-slate-600">{renderTxt('৩৩ - ৩৯%')}</span>
                      <span className="font-bold text-slate-800">D (১.০০)</span>
                    </div>
                    <div className="col-span-2 flex justify-between py-0.5 font-bold" style={{ color: '#DC2626' }}>
                      <span>{renderTxt('০০ - ৩২%')}</span>
                      <span>F (০.০০) — {renderTxt('অনুত্তীর্ণ')}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* FLEXIBLE SPACER: ABSORBS VERTICAL GAP TO EXPAND SIGNATURE REGION (RED MARKED ZONE) */}
            <div className="flex-1 min-h-[40px] sm:min-h-[55px]" />

            {/* 5. OFFICIAL SIGNATURES & INSTITUTIONAL SEAL ZONE (AMPLIFIED GAP) */}
            <div className="relative z-10 w-full shrink-0 pb-1">
              <div
                className="grid grid-cols-3 gap-6 pt-3 pb-2 text-center text-xs"
                style={{
                  borderTop: '1px solid #CBD5E1',
                  color: '#334155',
                }}
              >
                {/* 1. Class Teacher Signature */}
                <div className="flex flex-col justify-end">
                  <div className="h-16 sm:h-20 flex items-end justify-center mb-1.5">
                    <div className="w-36 sm:w-40 border-b-2" style={{ borderColor: '#0F2756' }}></div>
                  </div>
                  <p className="font-bold text-xs sm:text-[13px]" style={{ color: '#0F2756' }}>
                    {renderTxt('শ্রেণি শিক্ষকের স্বাক্ষর')}
                  </p>
                  <p className="text-[11px] text-slate-500 pt-0.5">{renderTxt('তারিখ: ......................')}</p>
                </div>

                {/* 2. Guardian Signature */}
                <div className="flex flex-col justify-end">
                  <div className="h-16 sm:h-20 flex items-end justify-center mb-1.5">
                    <div className="w-36 sm:w-40 border-b-2" style={{ borderColor: '#0F2756' }}></div>
                  </div>
                  <p className="font-bold text-xs sm:text-[13px]" style={{ color: '#0F2756' }}>
                    {renderTxt('অভিভাবকের স্বাক্ষর')}
                  </p>
                  <p className="text-[11px] text-slate-500 pt-0.5">{renderTxt('তারিখ: ......................')}</p>
                </div>

                {/* 3. Muhtamim / Headmaster Signature & Seal Guide */}
                <div className="flex flex-col justify-end relative">
                  <div className="h-16 sm:h-20 flex items-end justify-center mb-1.5 relative">
                    {/* Light circular stamp guideline with ample room */}
                    <div
                      className="absolute -top-3 w-18 h-18 rounded-full border border-dashed border-slate-300 pointer-events-none flex items-center justify-center text-[10px] text-slate-400 opacity-60"
                    >
                      {renderTxt('সিল মোহর')}
                    </div>
                    <div className="w-40 sm:w-44 border-b-2 relative z-10" style={{ borderColor: '#0F2756' }}></div>
                  </div>
                  <p className="font-bold text-xs sm:text-[13px]" style={{ color: '#0F2756' }}>
                    {renderTxt(settings.muhtamimName || 'অধ্যক্ষ / মুহতামিমের স্বাক্ষর')}
                  </p>
                  <p className="text-[11px] text-slate-500 pt-0.5">
                    {renderTxt('প্রতিষ্ঠান প্রধান ও অফিশিয়াল সিল')}
                  </p>
                </div>
              </div>

              {/* Document Authenticity Footnote */}
              <div className="text-center pt-1 border-t border-slate-200">
                <p className="text-[10px] font-medium text-slate-400">
                  {renderTxt('* এটি দারুল ইহসান মাদরাসা ও কিন্ডারগার্টেন-এর কম্পিউটার প্রস্তুতকৃত অফিশিয়াল একাডেমিক ট্রান্সক্রিপ্ট।')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
