import React, { useRef, useState } from 'react';
import { Student, FeeTransaction, SchoolSettings } from '../types';
import {
  toBanglaNumber,
  formatCurrency,
  formatBanglaDate,
  getRunningAcademicYear,
} from '../utils/formatters';
import { Printer, Download, X, CheckCircle2, AlertTriangle, Calendar, Receipt, FileText, Loader2 } from 'lucide-react';
import { InstitutionLogo } from './InstitutionLogo';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { sanitizeClonedDocumentForPdf, getSafeHtml2CanvasScale, downloadJsPdfReliably } from '../utils/pdfColorCompat';
import { waitForElementImagesReady } from '../utils/offlineBrandingAssets';
import { isAbortError } from '../utils/errorHelpers';

export interface MonthFeeRow {
  monthName: string;
  monthIndex: number;
  expectedFee: number;
  paidAmount: number;
  discount: number;
  dueAmount: number;
  status: 'paid' | 'partial' | 'due' | 'upcoming';
  paymentDate?: string;
  paymentMethod?: string;
  receiptNo?: string;
  transaction?: FeeTransaction;
}

interface PrintableAnnualFeeStatementProps {
  student: Student;
  settings: SchoolSettings;
  monthlyRows: MonthFeeRow[];
  totalExpected: number;
  totalPaid: number;
  totalDiscount: number;
  totalDue: number;
  onClose: () => void;
  onViewReceipt?: (transaction: FeeTransaction) => void;
}

export const PrintableAnnualFeeStatement: React.FC<PrintableAnnualFeeStatementProps> = ({
  student,
  settings,
  monthlyRows,
  totalExpected,
  totalPaid,
  totalDiscount,
  totalDue,
  onClose,
}) => {
  const statementRef = useRef<HTMLDivElement>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfStatusMessage, setPdfStatusMessage] = useState<string | null>(null);

  const className = settings.classes.find((c) => c.id === student.classId)?.name || student.classId;
  const runningYear = getRunningAcademicYear(settings.academicYear || '২০২৬');

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    if (!statementRef.current) return;
    setIsExportingPdf(true);
    setPdfStatusMessage('পিডিএফ তৈরি হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন...');

    try {
      const element = statementRef.current;
      await waitForElementImagesReady(element, 4000);
      const canvas = await html2canvas(element, {
        scale: getSafeHtml2CanvasScale(element, 2),
        useCORS: true,
        allowTaint: true,
        scrollX: 0,
        scrollY: 0,
        logging: false,
        backgroundColor: '#ffffff',
        onclone: (clonedDoc, clonedElement) => {
          sanitizeClonedDocumentForPdf(clonedDoc, clonedElement);
          if (clonedElement) {
            clonedElement.style.width = '794px';
            clonedElement.style.minWidth = '794px';
            clonedElement.style.overflow = 'visible';
            clonedElement.style.height = 'auto';
            clonedElement.style.maxHeight = 'none';
            clonedElement.querySelectorAll('.overflow-x-auto').forEach((n) => {
              (n as HTMLElement).style.overflow = 'visible';
            });
          }
        },
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const imgWidth = 210;
      const pageHeight = 297;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      const fileName = `Fee_Statement_${student.roll}_${student.name.replace(/\s+/g, '_')}_${runningYear}.pdf`;
      downloadJsPdfReliably(pdf, fileName);
      setPdfStatusMessage('পিডিএফ সফলভাবে ডাউনলোড হয়েছে!');
      setTimeout(() => setPdfStatusMessage(null), 3000);
    } catch (err) {
      if (!isAbortError(err)) {
        console.error('PDF export error:', err);
        setPdfStatusMessage('পিডিএফ তৈরিতে সমস্যা হয়েছে। আপনি সরাসরি প্রিন্ট অপশনটি ব্যবহার করতে পারেন।');
        setTimeout(() => setPdfStatusMessage(null), 4000);
      } else {
        setPdfStatusMessage(null);
      }
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-xs flex flex-col items-center justify-start p-2 sm:p-4 md:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden my-auto print:shadow-none print:m-0 print:p-0 print:max-w-none print:w-full border border-slate-200">
        {/* Sticky Top Header Controls */}
        <div className="sticky top-0 z-30 bg-slate-900 text-white px-4 sm:px-6 py-3 flex items-center justify-between gap-3 border-b border-slate-800 shadow-md print:hidden">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-5 h-5 text-emerald-400 shrink-0" />
            <span className="font-bold text-sm sm:text-base truncate">
              সারা বছরের বাৎসরিক ফি ও বকেয়া খতিয়ান শিট
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-xs cursor-pointer active:scale-95"
            >
              <Printer className="w-4 h-4" />
              <span>প্রিন্ট</span>
            </button>

            <button
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-50 active:scale-95"
            >
              {isExportingPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>{isExportingPdf ? 'ডাউনলোড হচ্ছে...' : 'PDF ডাউনলোড'}</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-xl hover:bg-slate-800 text-slate-300 hover:text-white transition cursor-pointer"
              title="বন্ধ করুন"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {pdfStatusMessage && (
          <div className="bg-emerald-50 text-emerald-800 px-4 py-2 text-xs font-bold text-center border-b border-emerald-100 print:hidden flex items-center justify-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{pdfStatusMessage}</span>
          </div>
        )}

        {/* Printable Paper Canvas */}
        <div ref={statementRef} className="p-6 sm:p-10 bg-white text-slate-900 font-solaiman">
          {/* Institutional Header */}
          <div className="text-center pb-5 border-b-2 border-emerald-800">
            <div className="flex items-center justify-center gap-4 mb-2">
              <InstitutionLogo
                src={settings?.logoUrl}
                alt={settings?.name}
                size="md"
                className="print:w-16 print:h-16"
              />
              <div className="text-left">
                <h1 className="text-2xl sm:text-3xl font-black text-emerald-950 font-solaiman tracking-tight">
                  {settings.name}
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 font-semibold">{settings.tagline}</p>
                <p className="text-xs text-slate-500">
                  ঠিকানা: {settings.address} | মোবাইল: {settings.phone}
                </p>
              </div>
            </div>

            <div className="inline-block mt-3 px-6 py-1 bg-emerald-800 text-white text-xs sm:text-sm font-black rounded-full uppercase tracking-wider shadow-xs">
              সারা বছরের ফি আদায় ও বকেয়া বিবরণী শিট — শিক্ষাবর্ষ: {runningYear}
            </div>
          </div>

          {/* Student Bio Info Box */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4 my-5 text-xs">
            <div>
              <span className="text-slate-500 block">শিক্ষার্থীর নাম:</span>
              <strong className="text-slate-900 text-sm">{student.name}</strong>
            </div>
            <div>
              <span className="text-slate-500 block">শ্রেণি ও রোল:</span>
              <strong className="text-slate-900 text-sm">
                {className} | রোল: {toBanglaNumber(student.roll)}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">পিতার নাম:</span>
              <strong className="text-slate-800">{student.fatherName || '—'}</strong>
            </div>
            <div>
              <span className="text-slate-500 block">রেজিস্টার্ড অভিভাবক ফোন:</span>
              <strong className="text-slate-800 font-mono">{student.guardianPhone}</strong>
            </div>
          </div>

          {/* 12-Month Table */}
          <div className="overflow-x-auto my-4">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-emerald-900 text-white font-bold text-center">
                  <th className="border border-emerald-800 p-2 text-left">মাস</th>
                  <th className="border border-emerald-800 p-2 text-right">ধার্য ফি</th>
                  <th className="border border-emerald-800 p-2 text-right">পরিশোধ</th>
                  <th className="border border-emerald-800 p-2 text-right">ছাড়</th>
                  <th className="border border-emerald-800 p-2 text-right">বকেয়া</th>
                  <th className="border border-emerald-800 p-2">অবস্থা</th>
                  <th className="border border-emerald-800 p-2">রশিদ নং ও তারিখ</th>
                </tr>
              </thead>
              <tbody>
                {monthlyRows.map((row, idx) => {
                  const isPaid = row.status === 'paid';
                  const isPartial = row.status === 'partial';
                  const isDue = row.status === 'due';
                  const isUpcoming = row.status === 'upcoming';

                  return (
                    <tr
                      key={row.monthName}
                      className={`text-center border-b border-slate-200 ${
                        idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'
                      }`}
                    >
                      <td className="border border-slate-200 p-2.5 text-left font-bold text-slate-800">
                        {row.monthName}
                      </td>
                      <td className="border border-slate-200 p-2.5 text-right font-semibold text-slate-700">
                        {formatCurrency(row.expectedFee)}
                      </td>
                      <td className="border border-slate-200 p-2.5 text-right font-black text-emerald-800">
                        {row.paidAmount > 0 ? formatCurrency(row.paidAmount) : '—'}
                      </td>
                      <td className="border border-slate-200 p-2.5 text-right text-slate-500">
                        {row.discount > 0 ? formatCurrency(row.discount) : '—'}
                      </td>
                      <td
                        className={`border border-slate-200 p-2.5 text-right font-black ${
                          row.dueAmount > 0 && isDue
                            ? 'text-rose-700 bg-rose-50/50'
                            : row.dueAmount > 0 && isPartial
                            ? 'text-amber-700'
                            : 'text-slate-400'
                        }`}
                      >
                        {row.dueAmount > 0 ? formatCurrency(row.dueAmount) : 'পরিশোধিত'}
                      </td>
                      <td className="border border-slate-200 p-2.5">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            isPaid
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              : isPartial
                              ? 'bg-amber-100 text-amber-800 border border-amber-200'
                              : isDue
                              ? 'bg-rose-100 text-rose-800 border border-rose-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {isPaid
                            ? 'পরিশোধিত'
                            : isPartial
                            ? 'আংশিক পরিশোধ'
                            : isDue
                            ? 'বকেয়া'
                            : 'আসন্ন মাস'}
                        </span>
                      </td>
                      <td className="border border-slate-200 p-2.5 text-[11px] text-slate-600 font-mono">
                        {row.receiptNo ? (
                          <div>
                            <div className="font-bold text-slate-900">{row.receiptNo}</div>
                            {row.paymentDate && (
                              <div className="text-[10px] text-slate-500 font-sans">
                                {formatBanglaDate(row.paymentDate)} ({row.paymentMethod || 'নগদ'})
                              </div>
                            )}
                          </div>
                        ) : isUpcoming ? (
                          <span className="text-slate-400 font-sans">আসন্ন</span>
                        ) : (
                          <span className="text-rose-600 font-sans font-bold">অপরিশোধিত</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-slate-100 font-black text-slate-900 border-t-2 border-emerald-900 text-center">
                  <td className="border border-slate-300 p-3 text-left font-bold">
                    বাৎসরিক সর্বমোট (১২ মাস):
                  </td>
                  <td className="border border-slate-300 p-3 text-right text-slate-800">
                    {formatCurrency(totalExpected)}
                  </td>
                  <td className="border border-slate-300 p-3 text-right text-emerald-800 text-sm">
                    {formatCurrency(totalPaid)}
                  </td>
                  <td className="border border-slate-300 p-3 text-right text-slate-600">
                    {formatCurrency(totalDiscount)}
                  </td>
                  <td className="border border-slate-300 p-3 text-right text-rose-700 text-sm">
                    {formatCurrency(totalDue)}
                  </td>
                  <td colSpan={2} className="border border-slate-300 p-3 text-center text-xs font-semibold">
                    {totalDue === 0 ? (
                      <span className="text-emerald-700 font-bold">✓ সকল বকেয়া পরিশোধিত</span>
                    ) : (
                      <span className="text-rose-700 font-bold">
                        মোট বকেয়া: {formatCurrency(totalDue)}
                      </span>
                    )}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Bottom Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 my-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <div className="text-center p-2 rounded-lg bg-white border border-slate-200">
              <span className="text-slate-500 block">বাৎসরিক মোট ধার্য হাদিয়া:</span>
              <strong className="text-base text-slate-800 font-black">
                {formatCurrency(totalExpected)}
              </strong>
            </div>
            <div className="text-center p-2 rounded-lg bg-emerald-50 border border-emerald-200">
              <span className="text-emerald-700 block">মোট আদায় / পরিশোধিত:</span>
              <strong className="text-base text-emerald-800 font-black">
                {formatCurrency(totalPaid)}
              </strong>
            </div>
            <div
              className={`text-center p-2 rounded-lg border ${
                totalDue > 0
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              <span className="block">{totalDue > 0 ? 'মোট অবশিষ্ট বকেয়া:' : 'বকেয়া স্থিতি:'}</span>
              <strong className="text-base font-black">
                {totalDue > 0 ? formatCurrency(totalDue) : 'কোনো বকেয়া নেই'}
              </strong>
            </div>
          </div>

          {/* Signatures */}
          <div className="flex justify-between items-end pt-12 mt-8 text-center text-xs text-slate-600 border-t border-dashed border-slate-300">
            <div className="w-44 border-t border-slate-400 pt-1">
              <p className="font-bold text-slate-800">হিসাবরক্ষক / আদায়কারী</p>
              <p className="text-[10px] text-slate-500">দারুল ইহসান মাদরাসা</p>
            </div>
            <div className="w-44 border-t border-slate-400 pt-1">
              <p className="font-bold text-slate-800">{settings.muhtamimName || 'মুহতামিম'}</p>
              <p className="text-[10px] text-slate-500">প্রধান পরিচালক ও অধ্যক্ষ</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
