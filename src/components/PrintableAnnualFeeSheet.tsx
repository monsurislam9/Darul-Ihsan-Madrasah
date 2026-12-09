import React, { useState, useMemo } from 'react';
import { SchoolSettings, Student, FeeTransaction } from '../types';
import {
  toBanglaNumber,
  formatCurrency,
  formatBanglaDate,
  getTodayDateString,
  getCurrentMonthYear,
  getRunningAcademicYear,
  sortClassesByPedagogicalOrder,
  BANGLA_MONTHS,
  BANGLA_MONTHS_SHORT,
  exportToCSV,
} from '../utils/formatters';
import { InstitutionLogo } from './InstitutionLogo';
import { Printer, Download, X, FileSpreadsheet, Search, Filter, CheckCircle2, ChevronDown } from 'lucide-react';

export type FeeCategoryFilter = 'all' | 'tuition' | 'exam' | 'admission' | 'other';

interface PrintableAnnualFeeSheetProps {
  students: Student[];
  fees: FeeTransaction[];
  settings: SchoolSettings;
  initialClassId?: string;
  initialYear?: string;
  initialFeeType?: FeeCategoryFilter;
  onClose: () => void;
  onSelectStudentMonth?: (
    student: Student,
    monthStr: string,
    feeType?: FeeTransaction['feeType']
  ) => void;
}

export const PrintableAnnualFeeSheet: React.FC<PrintableAnnualFeeSheetProps> = ({
  students,
  fees,
  settings,
  initialClassId = 'all',
  initialYear,
  initialFeeType = 'tuition',
  onClose,
  onSelectStudentMonth,
}) => {
  const currentRunningYear = getRunningAcademicYear(initialYear || settings.academicYear);
  const currentSystemYear = new Date().getFullYear().toString(); // e.g. "2026"
  const currentMonthYear = getCurrentMonthYear(); // "YYYY-MM", e.g. "2026-10"

  const [selectedYear, setSelectedYear] = useState<string>(
    initialYear && initialYear.length === 4 ? initialYear : currentSystemYear
  );
  const [selectedClassId, setSelectedClassId] = useState<string>(initialClassId);
  const [selectedFeeType, setSelectedFeeType] = useState<FeeCategoryFilter>(initialFeeType);
  const [searchTerm, setSearchTerm] = useState<string>('');

  const availableClasses = useMemo(() => {
    return sortClassesByPedagogicalOrder(settings.classes);
  }, [settings.classes]);

  const activeClassName = useMemo(() => {
    if (selectedClassId === 'all') return 'সকল শ্রেণি';
    return settings.classes.find((c) => c.id === selectedClassId)?.name || selectedClassId;
  }, [selectedClassId, settings.classes]);

  const feeTypeLabels: Record<FeeCategoryFilter, string> = {
    all: 'সকল ফি',
    tuition: 'মাসিক বেতন',
    exam: 'পরীক্ষা ফি',
    admission: 'ভর্তি ফি',
    other: 'অন্যান্য ফি',
  };

  const activeFeeTypeName = feeTypeLabels[selectedFeeType];

  // Filter students
  const filteredStudents = useMemo(() => {
    let list = students.filter((s) => s.status === 'active');
    if (selectedClassId !== 'all') {
      list = list.filter((s) => s.classId === selectedClassId);
    }
    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase();
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.id.toLowerCase().includes(q) ||
          String(s.roll).includes(q) ||
          toBanglaNumber(s.roll).includes(q)
      );
    }
    return list.sort((a, b) => a.roll - b.roll);
  }, [students, selectedClassId, searchTerm]);

  // Generate 12 months array for selectedYear
  const monthsData = useMemo(() => {
    return BANGLA_MONTHS.map((name, index) => {
      const monthNumber = String(index + 1).padStart(2, '0');
      const monthYearStr = `${selectedYear}-${monthNumber}`;
      return {
        index,
        fullName: name,
        shortName: BANGLA_MONTHS_SHORT[index] || name.slice(0, 4),
        monthNumber,
        monthYearStr,
        isPastOrCurrent: monthYearStr <= currentMonthYear,
        isCurrent: monthYearStr === currentMonthYear,
      };
    });
  }, [selectedYear, currentMonthYear]);

  // Helper to compute a student's fee status for a month based on fee type
  const getStudentMonthFee = (student: Student, monthYearStr: string) => {
    let matchedFees = fees.filter(
      (f) => f.studentId === student.id && f.feeMonthYear === monthYearStr
    );

    if (selectedFeeType !== 'all') {
      if (selectedFeeType === 'other') {
        matchedFees = matchedFees.filter((f) => f.feeType === 'other' || f.feeType === 'boarding');
      } else {
        matchedFees = matchedFees.filter((f) => f.feeType === selectedFeeType);
      }
    }

    const defaultMonthlyTuition =
      student.monthlyFee ||
      settings.classes.find((c) => c.id === student.classId)?.defaultFee ||
      1200;

    let defaultExpected = 0;
    if (selectedFeeType === 'tuition' || selectedFeeType === 'all') {
      defaultExpected = defaultMonthlyTuition;
    } else if (matchedFees.length > 0) {
      defaultExpected = matchedFees.reduce((acc, f) => acc + f.amountDue, 0);
    }

    const amountPaid = matchedFees.reduce((acc, f) => acc + f.amountPaid, 0);
    const discount = matchedFees.reduce((acc, f) => acc + f.discount, 0);

    let isPaid = false;
    let isPartial = false;
    let due = 0;

    if (selectedFeeType === 'tuition' || selectedFeeType === 'all') {
      isPaid = amountPaid + discount >= defaultExpected && defaultExpected > 0;
      isPartial = amountPaid > 0 && amountPaid + discount < defaultExpected;
      due = Math.max(0, defaultExpected - amountPaid - discount);
    } else {
      const remainingDueReported = matchedFees.reduce((acc, f) => acc + f.balanceRemaining, 0);
      if (matchedFees.length > 0) {
        due = remainingDueReported;
        isPaid = amountPaid > 0 && remainingDueReported === 0;
        isPartial = amountPaid > 0 && remainingDueReported > 0;
      }
    }

    return {
      defaultExpected,
      amountPaid,
      discount,
      isPaid,
      isPartial,
      due,
      hasRecord: matchedFees.length > 0,
      recordsCount: matchedFees.length,
    };
  };

  // Pre-calculate per-student summary
  const studentRows = useMemo(() => {
    return filteredStudents.map((std) => {
      const defaultMonthly =
        std.monthlyFee ||
        settings.classes.find((c) => c.id === std.classId)?.defaultFee ||
        1200;

      let studentTotalPaid = 0;
      let studentTotalDueElapsed = 0;

      const months = monthsData.map((m) => {
        const feeInfo = getStudentMonthFee(std, m.monthYearStr);
        studentTotalPaid += feeInfo.amountPaid;
        if (m.isPastOrCurrent) {
          studentTotalDueElapsed += feeInfo.due;
        }
        return {
          ...m,
          ...feeInfo,
        };
      });

      return {
        student: std,
        defaultMonthly,
        months,
        studentTotalPaid,
        studentTotalDueElapsed,
      };
    });
  }, [filteredStudents, monthsData, fees, settings.classes, selectedFeeType]);

  // Monthly totals across filtered students
  const columnTotals = useMemo(() => {
    const monthTotals = monthsData.map((m) => {
      let totalPaidMonth = 0;
      let totalDueMonth = 0;
      studentRows.forEach((row) => {
        const mInfo = row.months[m.index];
        if (mInfo) {
          totalPaidMonth += mInfo.amountPaid;
          if (m.isPastOrCurrent) {
            totalDueMonth += mInfo.due;
          }
        }
      });
      return {
        totalPaidMonth,
        totalDueMonth,
      };
    });

    const grandTotalPaid = studentRows.reduce((acc, r) => acc + r.studentTotalPaid, 0);
    const grandTotalDue = studentRows.reduce((acc, r) => acc + r.studentTotalDueElapsed, 0);

    return {
      monthTotals,
      grandTotalPaid,
      grandTotalDue,
    };
  }, [studentRows, monthsData]);

  // Export to CSV
  const handleExportCSV = () => {
    const feeColName =
      selectedFeeType === 'exam'
        ? 'পরীক্ষা ফি'
        : selectedFeeType === 'admission'
        ? 'ভর্তি ফি'
        : selectedFeeType === 'other'
        ? 'অন্যান্য ফি'
        : 'মাসিক বেতন';

    const headers = [
      'রোল',
      'শিক্ষার্থীর নাম',
      'আইডি',
      'শ্রেণি',
      feeColName,
      ...monthsData.map((m) => m.fullName),
      'মোট আদায়',
      'মোট বকেয়া',
    ];

    const rows = studentRows.map((r) => {
      const clsName = settings.classes.find((c) => c.id === r.student.classId)?.name || r.student.classId;
      return [
        r.student.roll,
        r.student.name,
        r.student.id,
        clsName,
        r.defaultMonthly,
        ...r.months.map((m) => {
          if (m.amountPaid > 0) return m.amountPaid;
          if (m.due > 0 && m.isPastOrCurrent) return `বকেয়া: ${m.due}`;
          return '—';
        }),
        r.studentTotalPaid,
        r.studentTotalDueElapsed,
      ];
    });

    exportToCSV(`annual_${selectedFeeType}_sheet_${selectedYear}_${activeClassName}`, headers, rows);
  };

  const handlePrint = () => {
    window.print();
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
      <div className="bg-white rounded-2xl shadow-2xl max-w-7xl w-full overflow-hidden flex flex-col my-auto print:shadow-none print:max-w-none print:w-full print:rounded-none border border-slate-200">
        
        {/* Sticky Top Control Bar (Hidden in Print) */}
        <div className="sticky top-0 z-30 bg-slate-900 text-white px-3 sm:px-6 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2.5 print:hidden border-b border-slate-800 shadow-md">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30 shrink-0">
              <FileSpreadsheet className="w-4 h-4 shrink-0" />
            </div>
            <div className="min-w-0">
              <span className="font-black text-xs sm:text-sm block tracking-tight truncate">
                বাৎসরিক ১২ মাসের ফি রেজিস্টার শিট (Tabulation Sheet)
              </span>
              <span className="text-[10px] sm:text-[11px] text-slate-300 block truncate">
                শ্রেণি: <strong className="text-emerald-400">{activeClassName}</strong> • ফি: <strong className="text-amber-300">{activeFeeTypeName}</strong> • শিক্ষাবর্ষ: {toBanglaNumber(selectedYear)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap shrink-0">
            {/* Year Selector */}
            <div className="flex items-center gap-1 bg-slate-800 border border-slate-700 rounded-xl px-2 py-1">
              <span className="text-[10px] sm:text-[11px] text-slate-400 font-medium">সাল:</span>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="bg-transparent text-white text-xs font-bold focus:outline-none cursor-pointer"
              >
                <option value="2025" className="bg-slate-900 text-white">২০২৫</option>
                <option value="2026" className="bg-slate-900 text-white">২০২৬</option>
                <option value="2027" className="bg-slate-900 text-white">২০২৭</option>
              </select>
            </div>

            {/* Search Box */}
            <div className="relative">
              <input
                type="text"
                placeholder="রোল বা নাম..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="bg-slate-800 border border-slate-700 text-white text-xs rounded-xl pl-2.5 pr-6 py-1 w-24 sm:w-32 focus:outline-none focus:border-emerald-500 placeholder-slate-400"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Export CSV Button */}
            <button
              onClick={handleExportCSV}
              className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white text-xs font-semibold transition cursor-pointer border border-slate-700 active:scale-95"
              title="CSV ডাউনলোড"
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">CSV</span>
            </button>

            {/* Print Button */}
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition cursor-pointer shadow-sm active:scale-95"
              title="এ-৪ ল্যান্ডস্কেপ প্রিন্ট করুন"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>প্রিন্ট</span>
            </button>

            {/* Prominent Close Button */}
            <button
              onClick={onClose}
              className="flex items-center gap-1 bg-rose-600 hover:bg-rose-700 text-white px-2.5 sm:px-3 py-1 rounded-xl text-xs font-bold transition shadow-xs active:scale-95 cursor-pointer"
              title="বন্ধ করুন (Close)"
              aria-label="বন্ধ করুন"
            >
              <X className="w-4 h-4 stroke-[2.5]" />
              <span>বন্ধ</span>
            </button>
          </div>
        </div>

        {/* Clean, Smart 2-Column Dropdown Filter Bar (Zero Clutter, No Overlap) */}
        <div className="bg-slate-50 border-b border-slate-200/90 px-3 sm:px-6 py-2 sm:py-2.5 print:hidden">
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4 max-w-2xl">
            {/* 1. শ্রেণি ড্রপডাউন সিলেক্টর */}
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                শ্রেণি নির্বাচন
              </label>
              <div className="relative">
                <select
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="w-full pl-3 pr-8 py-1.5 sm:py-2 text-xs font-bold rounded-xl bg-white text-slate-800 border border-slate-300 shadow-2xs cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500 appearance-none truncate"
                >
                  <option value="all">সকল শ্রেণি (সম্মিলিত)</option>
                  {availableClasses.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* 2. বিভিন্ন ক্যাটাগরির ফি ড্রপডাউন সিলেক্টর */}
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                ফি ক্যাটাগরি
              </label>
              <div className="relative">
                <select
                  value={selectedFeeType}
                  onChange={(e) => setSelectedFeeType(e.target.value as FeeCategoryFilter)}
                  className="w-full pl-3 pr-8 py-1.5 sm:py-2 text-xs font-bold rounded-xl bg-white text-slate-800 border border-slate-300 shadow-2xs cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500 appearance-none truncate"
                >
                  <option value="tuition">মাসিক বেতন</option>
                  <option value="exam">পরীক্ষা ফি</option>
                  <option value="admission">ভর্তি ফি</option>
                  <option value="other">অন্যান্য ফি</option>
                  <option value="all">সকল ফি (একত্রে)</option>
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>
        </div>

        {/* Printable Sheet Viewport Wrapper */}
        <div className="p-3 sm:p-6 bg-slate-200/60 overflow-x-auto print:p-0 print:bg-white print:overflow-visible">
          
          {/* Exact Printable Sheet Document */}
          <div className="bg-white p-5 sm:p-7 min-w-[980px] mx-auto rounded-xl shadow-xs print:shadow-none print:p-2 print:rounded-none text-slate-900 border border-slate-200 print:border-none">
            
            {/* Header: Institution Branding */}
            <div className="flex items-center justify-between pb-3 border-b-2 border-emerald-800 mb-3">
              <div className="flex items-center gap-3">
                <InstitutionLogo
                  src={settings.logoUrl}
                  alt={settings.name}
                  size="md"
                  className="w-14 h-14 object-contain rounded-xl border border-emerald-200"
                />
                <div>
                  <h1 className="text-xl sm:text-2xl font-black text-emerald-950 font-solaiman tracking-tight">
                    {settings.name || 'দারুল ইহসান মাদরাসা'}
                  </h1>
                  <p className="text-xs text-slate-600 font-medium">
                    {settings.address || 'চেয়ারম্যানগলি, খালপাড়, পতেঙ্গা, চট্টগ্রাম'} {settings.phone ? ` • যোগাযোগ: ${toBanglaNumber(settings.phone)}` : ''}
                  </p>
                </div>
              </div>

              {/* Title Badge & Meta */}
              <div className="text-right">
                <div className="inline-block px-3.5 py-1 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-black shadow-2xs">
                  {selectedFeeType === 'tuition'
                    ? 'বাৎসরিক বেতন বিবরণী ও রেজিস্টার শিট'
                    : selectedFeeType === 'exam'
                    ? 'বাৎসরিক পরীক্ষা ফি বিবরণী ও রেজিস্টার শিট'
                    : selectedFeeType === 'admission'
                    ? 'বাৎসরিক ভর্তি ফি রেজিস্টার শিট'
                    : selectedFeeType === 'other'
                    ? 'বাৎসরিক অন্যান্য ও বিবিধ ফি রেজিস্টার শিট'
                    : 'বাৎসরিক ১২ মাসের সমন্বিত ফি রেজিস্টার শিট'}
                </div>
                <div className="text-[11px] font-bold text-slate-700 mt-1 flex items-center justify-end flex-wrap gap-x-2 gap-y-0.5">
                  <span>শ্রেণি: <strong className="text-emerald-800">{activeClassName}</strong></span>
                  <span>•</span>
                  <span>ফি বিবরণ: <strong className="text-emerald-800">{activeFeeTypeName}</strong></span>
                  <span>•</span>
                  <span>শিক্ষাবর্ষ: <strong className="text-emerald-800">{toBanglaNumber(selectedYear)}</strong></span>
                  <span>•</span>
                  <span>তারিখ: {formatBanglaDate(getTodayDateString())}</span>
                </div>
              </div>
            </div>

            {/* Summary Highlights */}
            <div className="grid grid-cols-4 gap-2.5 mb-3 text-xs print:grid-cols-4">
              <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center">
                <span className="text-slate-600 font-semibold">মোট শিক্ষার্থী:</span>
                <span className="font-black text-slate-900">{toBanglaNumber(filteredStudents.length)} জন</span>
              </div>
              <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 flex justify-between items-center">
                <span className="text-emerald-800 font-semibold">বাৎসরিক মোট আদায়:</span>
                <span className="font-black text-emerald-900">{formatCurrency(columnTotals.grandTotalPaid)}</span>
              </div>
              <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 flex justify-between items-center">
                <span className="text-rose-800 font-semibold">বিগত মাসসহ মোট বকেয়া:</span>
                <span className="font-black text-rose-900">{formatCurrency(columnTotals.grandTotalDue)}</span>
              </div>
              <div className="p-2 rounded-xl bg-blue-50 border border-blue-200 flex justify-between items-center">
                <span className="text-blue-800 font-semibold">চলতি মাস:</span>
                <span className="font-bold text-blue-900">{monthsData.find((m) => m.isCurrent)?.fullName || '—'}</span>
              </div>
            </div>

            {/* Main 12-Month Grid Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-[10.5px] border-collapse border border-slate-300 text-center">
                <thead>
                  <tr className="bg-emerald-900 text-white font-bold text-[10px]">
                    <th className="border border-emerald-800 px-1.5 py-1.5 w-8">রোল</th>
                    <th className="border border-emerald-800 px-2 py-1.5 text-left w-36">শিক্ষার্থীর নাম</th>
                    <th className="border border-emerald-800 px-1.5 py-1.5 w-16">
                      {selectedFeeType === 'exam'
                        ? 'পরীক্ষা ফি'
                        : selectedFeeType === 'admission'
                        ? 'ভর্তি ফি'
                        : selectedFeeType === 'other'
                        ? 'বিবিধ ফি'
                        : 'মাসিক ফি'}
                    </th>
                    {monthsData.map((m) => (
                      <th
                        key={m.monthYearStr}
                        className={`border border-emerald-800 px-1 py-1.5 min-w-[54px] ${
                          m.isCurrent ? 'bg-emerald-800 underline decoration-amber-300 decoration-2' : ''
                        }`}
                        title={m.fullName}
                      >
                        {m.shortName}
                      </th>
                    ))}
                    <th className="border border-emerald-800 px-1.5 py-1.5 w-20 bg-emerald-950">মোট আদায়</th>
                    <th className="border border-emerald-800 px-1.5 py-1.5 w-20 bg-rose-950 text-rose-200">বকেয়া</th>
                  </tr>
                </thead>
                <tbody>
                  {studentRows.length === 0 ? (
                    <tr>
                      <td colSpan={17} className="border border-slate-200 py-8 text-center text-slate-400 font-medium text-xs">
                        কোনো শিক্ষার্থীর তথ্য পাওয়া যায়নি
                      </td>
                    </tr>
                  ) : (
                    studentRows.map((row, idx) => {
                      const isEven = idx % 2 === 0;
                      return (
                        <tr
                          key={row.student.id}
                          className={`${isEven ? 'bg-white' : 'bg-slate-50/60'} hover:bg-blue-50/50 transition`}
                        >
                          {/* Roll */}
                          <td className="border border-slate-200 px-1 py-1 font-bold text-slate-800">
                            {toBanglaNumber(row.student.roll)}
                          </td>
                          {/* Student Name */}
                          <td className="border border-slate-200 px-2 py-1 text-left font-bold text-slate-900 truncate max-w-[150px]">
                            {row.student.name}
                          </td>
                          {/* Default Monthly / Expected Fee */}
                          <td className="border border-slate-200 px-1 py-1 font-mono text-slate-600">
                            ৳{toBanglaNumber(row.defaultMonthly)}
                          </td>

                          {/* 12 Months Cells */}
                          {row.months.map((m) => {
                            const isPaid = m.isPaid;
                            const isPartial = m.isPartial;
                            const isPast = m.isPastOrCurrent;
                            const clickedType: FeeTransaction['feeType'] =
                              selectedFeeType === 'all'
                                ? 'tuition'
                                : (selectedFeeType as FeeTransaction['feeType']);

                            return (
                              <td
                                key={m.monthYearStr}
                                onClick={() => onSelectStudentMonth?.(row.student, m.monthYearStr, clickedType)}
                                className={`border border-slate-200 px-1 py-1 font-mono transition select-none ${
                                  onSelectStudentMonth ? 'cursor-pointer hover:ring-1 hover:ring-emerald-500' : ''
                                } ${
                                  isPaid
                                    ? 'bg-emerald-50 text-emerald-800 font-bold'
                                    : isPartial
                                    ? 'bg-amber-50 text-amber-800 font-semibold'
                                    : isPast && (selectedFeeType === 'tuition' || selectedFeeType === 'all' || m.due > 0)
                                    ? 'bg-rose-50/70 text-rose-700'
                                    : 'text-slate-300'
                                }`}
                                title={`${row.student.name} - ${m.fullName}: ${
                                  isPaid
                                    ? `পরিশোধিত (৳${m.amountPaid})`
                                    : isPartial
                                    ? `আংশিক আদায় ৳${m.amountPaid} (বাকি ৳${m.due})`
                                    : isPast && (selectedFeeType === 'tuition' || selectedFeeType === 'all' || m.due > 0)
                                    ? `বকেয়া (৳${m.due || row.defaultMonthly})`
                                    : 'লেনদেন নেই'
                                }`}
                              >
                                {isPaid ? (
                                  <span className="inline-flex items-center gap-0.5 text-[9.5px]">
                                    <span>✓</span>
                                    <span>{toBanglaNumber(m.amountPaid)}</span>
                                  </span>
                                ) : isPartial ? (
                                  <span className="text-[9px] font-bold text-amber-700">
                                    {toBanglaNumber(m.amountPaid)}
                                  </span>
                                ) : isPast && (selectedFeeType === 'tuition' || selectedFeeType === 'all' || m.due > 0) ? (
                                  <span className="text-[9px] font-semibold text-rose-600">
                                    বকেয়া
                                  </span>
                                ) : (
                                  <span className="text-slate-300">—</span>
                                )}
                              </td>
                            );
                          })}

                          {/* Total Paid */}
                          <td className="border border-slate-200 px-1 py-1 font-black text-emerald-700 font-mono bg-emerald-50/30">
                            {formatCurrency(row.studentTotalPaid)}
                          </td>

                          {/* Total Due */}
                          <td className="border border-slate-200 px-1 py-1 font-black text-rose-700 font-mono bg-rose-50/30">
                            {row.studentTotalDueElapsed > 0 ? formatCurrency(row.studentTotalDueElapsed) : '—'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {/* Footer Totals */}
                <tfoot>
                  <tr className="bg-slate-100 font-black text-[10px] text-slate-800 border-t-2 border-emerald-800">
                    <td colSpan={2} className="border border-slate-300 px-2 py-1.5 text-right font-black">
                      সর্বমোট আদায়:
                    </td>
                    <td className="border border-slate-300 px-1 py-1.5 text-center text-slate-600 font-mono">
                      —
                    </td>
                    {columnTotals.monthTotals.map((mt, idx) => (
                      <td key={`tot-${idx}`} className="border border-slate-300 px-1 py-1.5 text-emerald-800 font-mono">
                        {mt.totalPaidMonth > 0 ? `৳${toBanglaNumber(mt.totalPaidMonth)}` : '—'}
                      </td>
                    ))}
                    <td className="border border-slate-300 px-1.5 py-1.5 text-emerald-900 font-black font-mono bg-emerald-100">
                      {formatCurrency(columnTotals.grandTotalPaid)}
                    </td>
                    <td className="border border-slate-300 px-1.5 py-1.5 text-rose-900 font-black font-mono bg-rose-100">
                      {formatCurrency(columnTotals.grandTotalDue)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Official Signatures Row */}
            <div className="grid grid-cols-3 gap-6 pt-8 pb-2 text-center text-xs mt-4">
              <div>
                <div className="w-36 mx-auto mb-1 border-b-2 border-slate-700"></div>
                <p className="font-bold text-xs text-slate-800">হিসাবরক্ষক / আদায়কারীর স্বাক্ষর</p>
                <p className="text-[10px] text-slate-500">তারিখসহ স্বাক্ষর</p>
              </div>

              <div>
                <div className="w-36 mx-auto mb-1 border-b-2 border-slate-700"></div>
                <p className="font-bold text-xs text-slate-800">শ্রেণি শিক্ষকের স্বাক্ষর</p>
                <p className="text-[10px] text-slate-500">যাচাইকারী শিক্ষক</p>
              </div>

              <div>
                <div className="w-40 mx-auto mb-1 border-b-2 border-slate-700"></div>
                <p className="font-bold text-xs text-slate-800">
                  {settings.muhtamimName || 'মুহতামিম / প্রধান পরিচালক'}
                </p>
                <p className="text-[10px] text-slate-500">মাদরাসার অফিসিয়াল সিল</p>
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};
