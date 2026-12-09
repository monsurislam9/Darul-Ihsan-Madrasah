import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  toBanglaNumber,
  formatCurrency,
  formatBanglaDate,
  getCurrentMonthYear,
  getPreviousMonthYear,
  formatMonthYearLabel,
  exportToCSV,
  sortClassesByPedagogicalOrder,
} from '../utils/formatters';
import {
  BarChart3,
  Calendar,
  Download,
  Printer,
  Filter,
  Search,
  AlertCircle,
  CheckCircle2,
  FileText,
  TrendingUp,
  Receipt,
  Users2,
  GraduationCap,
  ChevronDown,
  Layers,
  ArrowUpDown,
} from 'lucide-react';

export const ReportsView: React.FC = () => {
  const { students, teachers, fees, todayAttendance, settings } = useApp();

  const [activeReportTab, setActiveReportTab] = useState<'due_list' | 'fee_summary' | 'class_summary'>('due_list');
  const [selectedMonthYear, setSelectedMonthYear] = useState<string>(getPreviousMonthYear());
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // 1. STUDENT-WISE DUE REPORT
  const activeStudents = useMemo(() => {
    return students.filter((s) => s.status === 'active');
  }, [students]);

  const studentDueData = useMemo(() => {
    return activeStudents.map((std) => {
      // Find fee record for selected month
      const feeTx = fees.find((f) => f.studentId === std.id && f.feeMonthYear === selectedMonthYear);
      const paid = feeTx ? feeTx.amountPaid : 0;
      const discount = feeTx ? feeTx.discount : 0;
      const expected = std.monthlyFee || 0;
      const due = Math.max(0, expected - paid - discount);
      const isPaid = feeTx ? feeTx.balanceRemaining === 0 || due === 0 : false;

      return {
        student: std,
        className: settings.classes.find((c) => c.id === std.classId)?.name || std.classId,
        expectedFee: expected,
        paidFee: paid,
        discount,
        due,
        isPaid,
        receiptNo: feeTx?.receiptNo || '-',
        paymentDate: feeTx?.paymentDate || '-',
        paymentMethod: feeTx?.paymentMethod || '-',
      };
    });
  }, [activeStudents, fees, selectedMonthYear, settings.classes]);

  const filteredDueList = useMemo(() => {
    return studentDueData.filter((item) => {
      const matchClass = selectedClass === 'all' || item.student.classId === selectedClass;
      const matchSearch =
        !searchQuery ||
        item.student.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.student.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        String(item.student.roll).includes(searchQuery) ||
        item.student.guardianPhone.includes(searchQuery);

      return matchClass && matchSearch;
    });
  }, [studentDueData, selectedClass, searchQuery]);

  const totalDuesCalculated = useMemo(() => {
    return filteredDueList.reduce((acc, curr) => acc + curr.due, 0);
  }, [filteredDueList]);

  const totalExpectedCalculated = useMemo(() => {
    return filteredDueList.reduce((acc, curr) => acc + curr.expectedFee, 0);
  }, [filteredDueList]);

  const totalPaidCalculated = useMemo(() => {
    return filteredDueList.reduce((acc, curr) => acc + curr.paidFee, 0);
  }, [filteredDueList]);

  // Export Dues CSV
  const handleExportDuesCSV = () => {
    const headers = [
      'নাম',
      'শ্রেণি',
      'রোল',
      'অভিভাবকের মোবাইল',
      'নির্ধারিত ফি',
      'পরিশোধিত',
      'ছাড়',
      'বকেয়া',
      'অবস্থা',
    ];

    const rows = filteredDueList.map((item) => [
      item.student.name,
      item.className,
      item.student.roll,
      item.student.guardianPhone,
      item.expectedFee,
      item.paidFee,
      item.discount,
      item.due,
      item.due === 0 ? 'পরিশোধিত' : 'বকেয়া',
    ]);

    exportToCSV(`due_report_${selectedMonthYear}_${selectedClass}.csv`, headers, rows);
  };

  // 2. CLASS-WISE SUMMARY REPORT
  const classSummaryData = useMemo(() => {
    return sortClassesByPedagogicalOrder(settings.classes).map((cls) => {
      const classStd = activeStudents.filter((s) => s.classId === cls.id);
      const totalStd = classStd.length;
      const expectedTotal = classStd.reduce((sum, s) => sum + (s.monthlyFee || 0), 0);

      // Fees for this class in selected month
      const classFees = fees.filter(
        (f) => f.classId === cls.id && f.feeMonthYear === selectedMonthYear
      );
      const collectedTotal = classFees.reduce((sum, f) => sum + f.amountPaid, 0);
      const discountTotal = classFees.reduce((sum, f) => sum + f.discount, 0);
      const dueTotal = Math.max(0, expectedTotal - collectedTotal - discountTotal);
      const collectionRate = expectedTotal > 0 ? Math.round((collectedTotal / expectedTotal) * 100) : 0;

      return {
        classId: cls.id,
        className: cls.name,
        totalStudents: totalStd,
        expectedTotal,
        collectedTotal,
        discountTotal,
        dueTotal,
        collectionRate,
        receiptCount: classFees.length,
      };
    });
  }, [settings.classes, activeStudents, fees, selectedMonthYear]);

  // 3. FEE COLLECTION BY METHOD & MONTH
  const feeTransactionsThisMonth = useMemo(() => {
    return fees.filter((f) => f.feeMonthYear === selectedMonthYear);
  }, [fees, selectedMonthYear]);

  const paymentMethodSummary = useMemo(() => {
    const methods: { [key: string]: { count: number; total: number; name: string } } = {
      cash: { count: 0, total: 0, name: 'নগদ ক্যাশ' },
      bkash: { count: 0, total: 0, name: 'বিকাশ (bKash)' },
      nagad: { count: 0, total: 0, name: 'নগদ (Nagad)' },
      rocket: { count: 0, total: 0, name: 'রকেট (Rocket)' },
      bank: { count: 0, total: 0, name: 'ব্যাংক স্থানান্তর' },
    };

    feeTransactionsThisMonth.forEach((tx) => {
      if (methods[tx.paymentMethod]) {
        methods[tx.paymentMethod].count += 1;
        methods[tx.paymentMethod].total += tx.amountPaid;
      }
    });

    return methods;
  }, [feeTransactionsThisMonth]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Executive Clean Header (No Giant Banner) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 pb-1 print:hidden">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-200/80 text-blue-700 flex items-center justify-center shadow-xs shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="page-heading text-xl sm:text-2xl font-black text-slate-950 tracking-tight font-solaiman">
                রিপোর্ট ও আর্থিক খতিয়ান
              </h2>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                {formatMonthYearLabel(selectedMonthYear)}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
              মাদ্রাসার বকেয়া ফি তালিকা, শ্রেণিভিত্তিক খতিয়ান ও সামগ্রিক হিসাব বিবরণী
            </p>
          </div>
        </div>

        {/* Right: Clean action buttons */}
        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0 flex-wrap">
          <button
            onClick={handleExportDuesCSV}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs sm:text-sm font-bold shadow-2xs transition active:scale-95 cursor-pointer"
            title="CSV ডাউনলোড করুন"
          >
            <Download className="w-4 h-4 text-slate-500 shrink-0" />
            <span>CSV এক্সপোর্ট</span>
          </button>
          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-sm transition active:scale-95 cursor-pointer shadow-blue-600/25"
          >
            <Printer className="w-4 h-4 shrink-0" />
            <span>প্রিন্ট করুন</span>
          </button>
        </div>
      </div>

      {/* Filter and Tab Navigation */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-4 print:hidden">
        {/* Report Sub-Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-100 pb-3">
          <button
            onClick={() => setActiveReportTab('due_list')}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition flex items-center gap-2 ${
              activeReportTab === 'due_list'
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <AlertCircle className="w-4 h-4" />
            <span>শিক্ষার্থী-ভিত্তিক বকেয়া তালিকা</span>
          </button>
          <button
            onClick={() => setActiveReportTab('class_summary')}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition flex items-center gap-2 ${
              activeReportTab === 'class_summary'
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>শ্রেণিভিত্তিক সারসংক্ষেপ ও আদায় হার</span>
          </button>
          <button
            onClick={() => setActiveReportTab('fee_summary')}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition flex items-center gap-2 ${
              activeReportTab === 'fee_summary'
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Receipt className="w-4 h-4" />
            <span>পেমেন্ট মাধ্যম ও মাসিক আদায় বিবরণী</span>
          </button>
        </div>

        {/* Global Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              হিসাবের মাস ও বছর
            </label>
            <input
              type="month"
              value={selectedMonthYear}
              onChange={(e) => setSelectedMonthYear(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-semibold text-slate-800 focus:outline-emerald-600 cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              শ্রেণি ফিল্টার
            </label>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-semibold text-slate-800 focus:outline-emerald-600 cursor-pointer"
            >
              <option value="all">সকল শ্রেণি ({toBanglaNumber(activeStudents.length)} জন)</option>
              {sortClassesByPedagogicalOrder(settings.classes).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {activeReportTab === 'due_list' && (
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                শিক্ষার্থী খুঁজুন
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="নাম, রোল বা মোবাইল..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-emerald-600"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* KPI Cards for the filtered report */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 mb-1">মোট প্রত্যাশিত ফি</div>
          <div className="text-2xl font-extrabold text-slate-800">
            {formatCurrency(totalExpectedCalculated)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            নির্বাচিত ফিল্টারে মোট শিক্ষার্থী: {toBanglaNumber(filteredDueList.length)} জন
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-emerald-200/80 shadow-xs bg-emerald-50/20">
          <div className="text-xs font-semibold text-emerald-800 mb-1">আদায়কৃত ফি</div>
          <div className="text-2xl font-extrabold text-emerald-700">
            {formatCurrency(totalPaidCalculated)}
          </div>
          <div className="text-[11px] text-emerald-600 font-semibold mt-1">
            আদায় হার: {toBanglaNumber(
              totalExpectedCalculated > 0
                ? Math.round((totalPaidCalculated / totalExpectedCalculated) * 100)
                : 0
            )}%
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-amber-200/80 shadow-xs bg-amber-50/20">
          <div className="text-xs font-semibold text-amber-800 mb-1">মোট অপরিশোধিত বকেয়া</div>
          <div className="text-2xl font-extrabold text-amber-700">
            {formatCurrency(totalDuesCalculated)}
          </div>
          <div className="text-[11px] text-amber-800 font-semibold mt-1">
            বকেয়াদার শিক্ষার্থী: {toBanglaNumber(filteredDueList.filter((d) => d.due > 0).length)} জন
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 1. STUDENT-WISE DUE LIST TAB */}
      {/* ============================================================== */}
      {activeReportTab === 'due_list' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 bg-slate-50/80 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-800">
                {formatMonthYearLabel(selectedMonthYear)} - শিক্ষার্থীভিত্তিক বকেয়া তালিকা
              </h2>
              <p className="text-[11px] text-slate-500">
                সর্বমোট {toBanglaNumber(filteredDueList.length)} জন শিক্ষার্থীর তথ্য প্রদর্শিত হচ্ছে
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-100 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">রোল</th>
                  <th className="px-4 py-3">শিক্ষার্থীর নাম</th>
                  <th className="px-4 py-3">শ্রেণি</th>
                  <th className="px-4 py-3">অভিভাবকের মোবাইল</th>
                  <th className="px-4 py-3 text-right">মাসিক ফি</th>
                  <th className="px-4 py-3 text-right">পরিশোধ</th>
                  <th className="px-4 py-3 text-right">বকেয়া</th>
                  <th className="px-4 py-3 text-center">অবস্থা</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDueList.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-500">
                      কোনো রেকর্ড পাওয়া যায়নি
                    </td>
                  </tr>
                ) : (
                  filteredDueList.map((item) => (
                    <tr key={item.student.id} className="hover:bg-slate-50/80 transition">
                      <td className="px-4 py-3 font-bold text-slate-900 whitespace-nowrap">
                        {toBanglaNumber(item.student.roll)}
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-900">
                        {item.student.name}
                        <div className="text-[10px] text-slate-400 font-normal">পিতা: {item.student.fatherName}</div>
                      </td>
                      <td className="px-4 py-3">{item.className}</td>
                      <td className="px-4 py-3 font-mono">
                        <a
                          href={`tel:${item.student.guardianPhone}`}
                          className="text-emerald-700 hover:underline font-semibold"
                        >
                          {item.student.guardianPhone}
                        </a>
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-slate-700">
                        {formatCurrency(item.expectedFee)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-emerald-700">
                        {formatCurrency(item.paidFee)}
                      </td>
                      <td className="px-4 py-3 text-right font-extrabold text-amber-700">
                        {item.due > 0 ? formatCurrency(item.due) : '—'}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {item.due === 0 && item.paidFee > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                            <CheckCircle2 className="w-3 h-3" /> পরিশোধিত
                          </span>
                        ) : item.due > 0 && item.paidFee > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800">
                            আংশিক বকেয়া
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800">
                            বকেয়া রয়েছে
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 2. CLASS-WISE SUMMARY TAB */}
      {/* ============================================================== */}
      {activeReportTab === 'class_summary' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 bg-slate-50/80 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-800">
              {formatMonthYearLabel(selectedMonthYear)} - শ্রেণিভিত্তিক আর্থিক খতিয়ান ও আদায় হার
            </h2>
            <p className="text-[11px] text-slate-500">
              প্রতিটি শ্রেণির মোট সম্ভাব্য ফি, আদায় এবং বকেয়ার তুলনামূলক বিশ্লেষণ
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-100 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">শ্রেণির নাম</th>
                  <th className="px-4 py-3 text-center">শিক্ষার্থী সংখ্যা</th>
                  <th className="px-4 py-3 text-right">প্রত্যাশিত ফি</th>
                  <th className="px-4 py-3 text-right">আদায়কৃত ফি</th>
                  <th className="px-4 py-3 text-right">বিশেষ ছাড়</th>
                  <th className="px-4 py-3 text-right">বকেয়া পরিমাণ</th>
                  <th className="px-4 py-3 text-center">আদায় অগ্রগতি</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {classSummaryData.map((cls) => (
                  <tr key={cls.classId} className="hover:bg-slate-50/80 transition">
                    <td className="px-4 py-3.5 font-bold text-slate-900">{cls.className}</td>
                    <td className="px-4 py-3.5 text-center font-semibold text-slate-700">
                      {toBanglaNumber(cls.totalStudents)} জন
                    </td>
                    <td className="px-4 py-3.5 text-right font-medium text-slate-800">
                      {formatCurrency(cls.expectedTotal)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-bold text-emerald-700">
                      {formatCurrency(cls.collectedTotal)}
                    </td>
                    <td className="px-4 py-3.5 text-right text-slate-500">
                      {cls.discountTotal > 0 ? formatCurrency(cls.discountTotal) : '০'}
                    </td>
                    <td className="px-4 py-3.5 text-right font-extrabold text-amber-700">
                      {formatCurrency(cls.dueTotal)}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <div className="w-16 bg-slate-200 rounded-full h-2 overflow-hidden">
                          <div
                            className="bg-emerald-600 h-2 rounded-full"
                            style={{ width: `${Math.min(100, cls.collectionRate)}%` }}
                          />
                        </div>
                        <span className="font-bold text-slate-700 text-[11px]">
                          {toBanglaNumber(cls.collectionRate)}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 3. PAYMENT METHOD SUMMARY TAB */}
      {/* ============================================================== */}
      {activeReportTab === 'fee_summary' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Receipt className="w-4 h-4 text-emerald-700" />
              পেমেন্ট মাধ্যমভিত্তিক আদায়
            </h2>
            <div className="space-y-3">
              {Object.entries(paymentMethodSummary).map(([key, data]) => (
                <div
                  key={key}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100"
                >
                  <div>
                    <div className="text-xs font-bold text-slate-800">{data.name}</div>
                    <div className="text-[11px] text-slate-500">
                      মোট রসিদ: {toBanglaNumber(data.count)} টি
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-extrabold text-emerald-700">
                      {formatCurrency(data.total)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <FileText className="w-4 h-4 text-emerald-700" />
              মাসিক ফি পরিসংখ্যান
            </h2>
            <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-100 space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-emerald-100">
                <span className="text-slate-600">হিসাবের মাস:</span>
                <span className="font-bold text-slate-800">{formatMonthYearLabel(selectedMonthYear)}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-emerald-100">
                <span className="text-slate-600">মোট লেনদেন সম্পন্ন:</span>
                <span className="font-bold text-slate-800">{toBanglaNumber(feeTransactionsThisMonth.length)} টি</span>
              </div>
              <div className="flex justify-between py-1 border-b border-emerald-100">
                <span className="text-slate-600">সর্বমোট আদায়:</span>
                <span className="font-bold text-emerald-700">
                  {formatCurrency(feeTransactionsThisMonth.reduce((s, f) => s + f.amountPaid, 0))}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-600">গড় আদায় প্রতি লেনদেনে:</span>
                <span className="font-bold text-slate-800">
                  {formatCurrency(
                    feeTransactionsThisMonth.length > 0
                      ? Math.round(
                          feeTransactionsThisMonth.reduce((s, f) => s + f.amountPaid, 0) /
                            feeTransactionsThisMonth.length
                        )
                      : 0
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
