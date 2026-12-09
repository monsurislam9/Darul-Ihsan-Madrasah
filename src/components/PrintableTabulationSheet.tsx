import React from 'react';
import { SchoolSettings, Exam, Subject, StudentExamSummary } from '../types';
import { toBanglaNumber, exportToCSV, getRunningAcademicYear } from '../utils/formatters';
import { Printer, X, Download, FileSpreadsheet } from 'lucide-react';
import { InstitutionLogo } from './InstitutionLogo';

interface PrintableTabulationSheetProps {
  exam: Exam;
  className: string;
  subjects: Subject[];
  summaries: StudentExamSummary[];
  settings: SchoolSettings;
  onClose: () => void;
}

export const PrintableTabulationSheet: React.FC<PrintableTabulationSheetProps> = ({
  exam,
  className,
  subjects,
  summaries,
  settings,
  onClose,
}) => {
  const handlePrint = () => {
    window.print();
  };

  const handleExportCSV = () => {
    const headers = [
      'রোল',
      'শিক্ষার্থীর নাম',
      ...subjects.map((s) => `${s.name} (${s.fullMarks})`),
      'মোট নম্বর',
      'শতকরা (%)',
      'GPA',
      'গ্রেড',
      'মেধাক্রম',
      'অবস্থা',
    ];

    const rows = summaries.map((s) => [
      s.student.roll,
      s.student.name,
      ...subjects.map((sub) => {
        const res = s.subjectResults.find((r) => r.subject.id === sub.id);
        if (!res || res.isPending) return 'এন্ট্রি বাকি';
        if (res.isAbsent) return 'অনুপস্থিত';
        return res.marksObtained ?? 0;
      }),
      s.hasIncompleteMarks ? 'অসম্পূর্ণ' : s.totalMarks,
      s.hasIncompleteMarks ? 'অসম্পূর্ণ' : `${s.percentage}%`,
      s.hasIncompleteMarks ? 'অসম্পূর্ণ' : s.gpa.toFixed(2),
      s.hasIncompleteMarks ? 'অসম্পূর্ণ' : s.finalGrade,
      s.meritRank ? s.meritRank : '—',
      s.hasIncompleteMarks ? 'অসম্পূর্ণ' : s.isPassed ? 'উত্তীর্ণ' : 'অনুত্তীর্ণ',
    ]);

    exportToCSV(`tabulation_${exam.name}_${className}.csv`, headers, rows);
  };

  // Close on Escape key press
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-xs flex flex-col items-center justify-start p-2 sm:p-4 print:p-0 print:bg-white print:static print:inset-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="bg-white rounded-2xl shadow-2xl max-w-6xl w-full overflow-hidden flex flex-col my-auto print:shadow-none print:max-w-none print:w-full print:rounded-none border border-slate-200">
        {/* Sticky Action Header */}
        <div className="sticky top-0 z-30 bg-slate-900 text-white px-3 sm:px-5 py-2.5 sm:py-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 shadow-md print:hidden">
          <div className="flex items-center gap-2 min-w-0">
            <FileSpreadsheet className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400 shrink-0" />
            <span className="font-bold text-xs sm:text-sm truncate">
              শ্রেণির সামগ্রিক ফলাফল শিট ও ট্যাবুলেশন
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleExportCSV}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>CSV</span>
            </button>
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer shadow-xs"
            >
              <Printer className="w-4 h-4" />
              <span>প্রিন্ট</span>
            </button>
            <button
              onClick={onClose}
              className="flex items-center gap-1 bg-rose-600 hover:bg-rose-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition shadow-xs"
              title="বন্ধ করুন (Close)"
            >
              <X className="w-4 h-4 stroke-[2.5]" />
              <span>বন্ধ করুন</span>
            </button>
          </div>
        </div>

        {/* Print Content Area */}
        <div className="p-6 sm:p-8 font-sans text-slate-800 bg-white print:p-4" id="tabulation-print-area">
          <div className="text-center border-b border-slate-300 pb-3 mb-4">
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <InstitutionLogo
                src={settings.logoUrl}
                alt={settings.name}
                size="lg"
                className="border border-emerald-200 shadow-2xs"
              />
              <div>
                <h1 className="text-xl sm:text-2xl font-black text-emerald-900">{settings.name}</h1>
                <p className="text-xs text-slate-600">{settings.address} | যোগাযোগ: {settings.phone}</p>
              </div>
            </div>
            <div className="mt-2 inline-block px-4 py-1 rounded-full bg-emerald-50 border border-emerald-200">
              <span className="text-xs font-bold text-emerald-900">
                {exam.name} — ফলাফল তালিকা ও ট্যাবুলেশন শিট | শ্রেণি: {className} | শিক্ষাবর্ষ: {getRunningAcademicYear(exam.academicYear)}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11px] border-collapse border border-slate-300">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-bold uppercase text-[10px]">
                  <th className="border border-slate-300 px-2 py-2 text-center w-10">রোল</th>
                  <th className="border border-slate-300 px-3 py-2 w-36">শিক্ষার্থীর নাম</th>
                  {subjects.map((sub) => (
                    <th key={sub.id} className="border border-slate-300 px-2 py-2 text-center">
                      <div>{sub.name}</div>
                      <div className="text-[9px] text-slate-500 font-mono">({toBanglaNumber(sub.fullMarks)})</div>
                    </th>
                  ))}
                  <th className="border border-slate-300 px-2 py-2 text-center w-16">মোট</th>
                  <th className="border border-slate-300 px-2 py-2 text-center w-12">শতাংশ</th>
                  <th className="border border-slate-300 px-2 py-2 text-center w-12">GPA</th>
                  <th className="border border-slate-300 px-2 py-2 text-center w-12">গ্রেড</th>
                  <th className="border border-slate-300 px-2 py-2 text-center w-12">স্থান</th>
                  <th className="border border-slate-300 px-2 py-2 text-center w-16">অবস্থা</th>
                </tr>
              </thead>
              <tbody>
                {summaries.length === 0 ? (
                  <tr>
                    <td colSpan={subjects.length + 8} className="py-8 text-center text-slate-400">
                      কোনো শিক্ষার্থী পাওয়া যায়নি
                    </td>
                  </tr>
                ) : (
                  summaries.map((s) => (
                    <tr key={s.student.id} className="hover:bg-slate-50">
                      <td className="border border-slate-300 px-2 py-2 text-center font-bold">
                        {toBanglaNumber(s.student.roll)}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 font-bold text-slate-900 whitespace-nowrap">
                        {s.student.name}
                      </td>
                      {subjects.map((sub) => {
                        const res = s.subjectResults.find((r) => r.subject.id === sub.id);
                        if (!res || res.isPending) {
                          return (
                            <td key={sub.id} className="border border-slate-300 px-2 py-2 text-center text-amber-600 font-medium">
                              বাকি
                            </td>
                          );
                        }
                        if (res.isAbsent) {
                          return (
                            <td key={sub.id} className="border border-slate-300 px-2 py-2 text-center text-rose-600 font-bold">
                              অনুপস্থিত
                            </td>
                          );
                        }
                        return (
                          <td
                            key={sub.id}
                            className={`border border-slate-300 px-2 py-2 text-center font-semibold ${
                              !res.isPassed ? 'text-rose-600 font-bold bg-rose-50/50' : 'text-slate-800'
                            }`}
                          >
                            {toBanglaNumber(res.marksObtained ?? 0)}
                          </td>
                        );
                      })}
                      <td className="border border-slate-300 px-2 py-2 text-center font-black text-slate-900">
                        {s.hasIncompleteMarks ? '—' : toBanglaNumber(s.totalMarks)}
                      </td>
                      <td className="border border-slate-300 px-2 py-2 text-center font-medium">
                        {s.hasIncompleteMarks ? '—' : `${toBanglaNumber(s.percentage)}%`}
                      </td>
                      <td className="border border-slate-300 px-2 py-2 text-center font-mono font-bold">
                        {s.hasIncompleteMarks ? '—' : toBanglaNumber(s.gpa.toFixed(2))}
                      </td>
                      <td className="border border-slate-300 px-2 py-2 text-center font-bold">
                        {s.hasIncompleteMarks ? (
                          '—'
                        ) : (
                          <span className={s.finalGrade === 'F' ? 'text-rose-600' : 'text-emerald-800'}>
                            {s.finalGrade}
                          </span>
                        )}
                      </td>
                      <td className="border border-slate-300 px-2 py-2 text-center font-extrabold text-emerald-800">
                        {s.hasIncompleteMarks ? '—' : s.meritRank ? `${toBanglaNumber(s.meritRank)}ম` : '—'}
                      </td>
                      <td className="border border-slate-300 px-2 py-2 text-center text-[10px]">
                        {s.hasIncompleteMarks ? (
                          <span className="text-amber-700 font-bold">অসম্পূর্ণ</span>
                        ) : s.isPassed ? (
                          <span className="text-emerald-700 font-bold">উত্তীর্ণ</span>
                        ) : (
                          <span className="text-rose-700 font-bold">ফেল</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-2 gap-4 mt-8 pt-6 border-t border-slate-300 text-xs">
            <div className="text-center">
              <div className="w-32 border-b border-slate-400 mx-auto mb-1"></div>
              <p className="font-semibold">শ্রেণি শিক্ষকের স্বাক্ষর</p>
            </div>
            <div className="text-center">
              <div className="w-36 border-b border-slate-400 mx-auto mb-1"></div>
              <p className="font-bold">{settings.muhtamimName || 'মুহতামিম / প্রধান শিক্ষক'}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
