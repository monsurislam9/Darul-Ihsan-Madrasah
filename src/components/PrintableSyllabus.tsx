import React, { useRef, useState } from 'react';
import { SyllabusItem, SchoolSettings } from '../types';
import { toBanglaNumber, getRunningAcademicYear } from '../utils/formatters';
import { Printer, Download, X, BookOpen, Loader2 } from 'lucide-react';
import { InstitutionLogo } from './InstitutionLogo';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { sanitizeClonedDocumentForPdf, getSafeHtml2CanvasScale, downloadJsPdfReliably } from '../utils/pdfColorCompat';
import { waitForElementImagesReady } from '../utils/offlineBrandingAssets';
import { isAbortError } from '../utils/errorHelpers';

interface PrintableSyllabusProps {
  syllabusList: SyllabusItem[];
  settings: SchoolSettings;
  classNameText: string;
  examNameText: string;
  onClose: () => void;
}

export const PrintableSyllabus: React.FC<PrintableSyllabusProps> = ({
  syllabusList,
  settings,
  classNameText,
  examNameText,
  onClose,
}) => {
  const statementRef = useRef<HTMLDivElement>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfStatusMessage, setPdfStatusMessage] = useState<string | null>(null);

  const runningYear = getRunningAcademicYear(settings.academicYear || '২০২৬');

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    if (!statementRef.current) return;
    setIsExportingPdf(true);
    setPdfStatusMessage('সিলেবাস পিডিএফ তৈরি হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন...');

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

      const safeClass = classNameText.replace(/\s+/g, '_');
      const safeExam = examNameText.replace(/\s+/g, '_');
      downloadJsPdfReliably(pdf, `Syllabus_${safeClass}_${safeExam}_${runningYear}.pdf`);
      setPdfStatusMessage('সিলেবাস পিডিএফ সফলভাবে ডাউনলোড হয়েছে!');
      setTimeout(() => setPdfStatusMessage(null), 3000);
    } catch (err) {
      if (!isAbortError(err)) {
        console.error('PDF export error:', err);
        setPdfStatusMessage('পিডিএফ তৈরিতে সমস্যা হয়েছে। অনুগ্রহ করে সরাসরি প্রিন্ট অপশন ব্যবহার করুন।');
        setTimeout(() => setPdfStatusMessage(null), 4000);
      } else {
        setPdfStatusMessage(null);
      }
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto print:p-0 print:bg-white print:static">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl my-auto overflow-hidden border border-slate-200 flex flex-col max-h-[95vh] print:max-h-none print:border-none print:shadow-none print:w-full">
        {/* Modal Top Action Header */}
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between gap-3 shrink-0 print:hidden">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-emerald-400" />
            <h3 className="font-bold text-sm sm:text-base">
              সিলেবাস ও নম্বর বণ্টন প্রিন্ট ভিউ ({classNameText} • {examNameText})
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              disabled={isExportingPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition cursor-pointer shadow-xs disabled:opacity-50"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>প্রিন্ট করুন</span>
            </button>
            <button
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition cursor-pointer shadow-xs disabled:opacity-50"
            >
              {isExportingPdf ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              <span>পিডিএফ ডাউনলোড</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {pdfStatusMessage && (
          <div className="bg-blue-50 text-blue-800 text-xs py-2 px-4 border-b border-blue-200 text-center font-bold print:hidden">
            {pdfStatusMessage}
          </div>
        )}

        {/* Printable Paper Area */}
        <div className="p-6 sm:p-8 overflow-y-auto flex-1 font-solaiman bg-white print:p-0" ref={statementRef}>
          {/* Institutional Letterhead */}
          <div className="text-center border-b-2 border-emerald-900 pb-4 mb-5">
            <div className="flex items-center justify-center gap-3.5 mb-2">
              <InstitutionLogo src={settings.logoUrl} size="lg" className="border-2 border-emerald-700" />
              <div className="text-center sm:text-left">
                <h1 className="text-xl sm:text-2xl font-black text-emerald-950 font-solaiman leading-tight">
                  {settings.name}
                </h1>
                <p className="text-xs text-slate-600 font-medium">
                  {settings.tagline || 'দ্বীনি ও আধুনিক শিক্ষার এক অনন্য সমন্বয়'}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {settings.address} • ফোন: {settings.phone}
                </p>
              </div>
            </div>

            <div className="mt-3 inline-block px-5 py-1 rounded-full bg-emerald-900 text-white text-xs font-black tracking-wide">
              {examNameText} - পাঠ্যসূচি ও নম্বর বণ্টন কাঠামো ({runningYear})
            </div>
          </div>

          {/* Metadata Meta Badge */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 mb-5 flex flex-wrap items-center justify-between text-xs gap-3 font-semibold">
            <div>
              <span className="text-slate-500">শ্রেণি: </span>
              <strong className="text-slate-900 font-black">{classNameText}</strong>
            </div>
            <div>
              <span className="text-slate-500">মূল্যায়ন পরীক্ষা: </span>
              <strong className="text-emerald-800 font-black">{examNameText}</strong>
            </div>
            <div>
              <span className="text-slate-500">শিক্ষাবর্ষ: </span>
              <strong className="text-slate-900">{runningYear}</strong>
            </div>
            <div>
              <span className="text-slate-500">মোট অন্তর্ভুক্ত বিষয়: </span>
              <strong className="text-blue-900">{toBanglaNumber(syllabusList.length)} টি</strong>
            </div>
          </div>

          {/* Table of Subjects and Syllabus */}
          {syllabusList.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs border border-dashed border-slate-300 rounded-xl">
              এই শ্রেণি ও পরীক্ষার জন্য কোনো সিলেবাস অন্তর্ভুক্ত করা হয়নি।
            </div>
          ) : (
            <div className="space-y-4">
              {syllabusList.map((item, index) => (
                <div
                  key={item.id || index}
                  className="border border-slate-200 rounded-xl p-4 bg-white break-inside-avoid text-xs space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-emerald-800 text-white font-bold flex items-center justify-center text-[11px]">
                        {toBanglaNumber(index + 1)}
                      </span>
                      <h4 className="text-sm font-black text-slate-900">{item.subjectName}</h4>
                      {item.bookName && (
                        <span className="text-[11px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md font-medium">
                          পাঠ্যবই: {item.bookName}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-bold text-slate-700 bg-emerald-50 text-emerald-900 px-2.5 py-1 rounded-lg border border-emerald-200">
                      পূর্ণমান: {toBanglaNumber(item.marksDistribution?.totalMarks || 100)} | পাস: {toBanglaNumber(item.marksDistribution?.passMarks || 33)}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                    {/* Left: Syllabus Coverage & Topics */}
                    <div className="md:col-span-6 space-y-1.5">
                      <div className="bg-blue-50/80 p-2 rounded-lg border border-blue-100">
                        <span className="font-bold text-blue-900 block text-[11px]">নির্ধারিত পাঠ্যসূচি (অধ্যায়/পৃষ্ঠা):</span>
                        <p className="text-slate-800 font-semibold mt-0.5">{item.syllabusCoverage}</p>
                      </div>

                      {item.topics && item.topics.length > 0 && (
                        <div>
                          <span className="font-bold text-slate-700 block text-[11px] mb-1">মূল আলোচ্য সূচি:</span>
                          <ul className="list-disc list-inside space-y-0.5 text-slate-700 text-[11px]">
                            {item.topics.map((t, idx) => (
                              <li key={idx}>{t}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    {/* Right: Question Pattern & Marks Distribution */}
                    <div className="md:col-span-6 space-y-2">
                      <div className="border border-slate-200 rounded-lg overflow-hidden">
                        <div className="bg-slate-100 px-2.5 py-1 font-bold text-slate-700 text-[11px] border-b border-slate-200">
                          প্রশ্নের ধরণ ও নম্বর কাঠামো
                        </div>
                        <div className="divide-y divide-slate-100 p-1">
                          {item.questionPatterns && item.questionPatterns.length > 0 ? (
                            item.questionPatterns.map((qp, qIdx) => (
                              <div key={qIdx} className="flex items-center justify-between py-1 px-1.5 text-[11px]">
                                <span className="text-slate-800 font-medium">{qp.type}</span>
                                <div className="flex items-center gap-2">
                                  {qp.count && <span className="text-slate-500 text-[10px]">({qp.count})</span>}
                                  <strong className="text-emerald-900 font-bold">{toBanglaNumber(qp.marks)} নম্বর</strong>
                                </div>
                              </div>
                            ))
                          ) : (
                            <div className="p-2 text-center text-slate-400 text-[10px]">কাঠামো নির্ধারিত হয়নি</div>
                          )}
                        </div>
                      </div>

                      {/* Marks distribution summary row */}
                      <div className="flex items-center justify-between bg-slate-50 p-2 rounded-lg border border-slate-200 text-[11px] font-bold">
                        <span className="text-slate-600">নম্বর বিভাজন:</span>
                        <span className="text-slate-800">
                          লিখিত: {toBanglaNumber(item.marksDistribution?.written || 0)} • মৌখিক: {toBanglaNumber(item.marksDistribution?.oral || 0)} • ক্লাস টেস্ট: {toBanglaNumber(item.marksDistribution?.practicalOrAssignment || 0)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {item.specialInstructions && (
                    <div className="text-[11px] text-amber-900 bg-amber-50/70 p-2 rounded-lg border border-amber-200">
                      <strong>বিশেষ নির্দেশনা:</strong> {item.specialInstructions}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Official Signatures */}
          <div className="mt-12 pt-6 border-t border-slate-300 flex justify-between items-end text-xs text-slate-700 px-4">
            <div className="text-center">
              <div className="w-36 border-b border-dashed border-slate-400 mb-1" />
              <p className="font-bold">শ্রেণি শিক্ষক</p>
              <p className="text-[10px] text-slate-400">{classNameText}</p>
            </div>
            <div className="text-center">
              <div className="w-44 border-b border-dashed border-slate-400 mb-1" />
              <p className="font-bold">{settings.muhtamimName || 'মুহতামিম / প্রধান শিক্ষক'}</p>
              <p className="text-[10px] text-slate-400">{settings.name}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
