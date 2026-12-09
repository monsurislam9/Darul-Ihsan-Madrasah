import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { FeeTransaction, PaymentMethod, Student } from '../types';
import {
  toBanglaNumber,
  formatCurrency,
  formatBanglaDate,
  getCurrentMonthYear,
  getPreviousMonthYear,
  getTodayDateString,
  generateReceiptNumber,
  formatMonthYearLabel,
  exportToCSV,
  sortClassesByPedagogicalOrder,
} from '../utils/formatters';
import { BanglaNumberInput } from '../components/BanglaNumberInput';
import {
  Receipt,
  Plus,
  Search,
  Filter,
  Download,
  Printer,
  Trash2,
  AlertCircle,
  CheckCircle2,
  X,
  Calendar,
  FileSpreadsheet,
  Wallet,
  Percent,
  Clock,
  Phone,
  Eye,
  Info,
} from 'lucide-react';
import { PrintableReceipt } from '../components/PrintableReceipt';
import { PrintableAnnualFeeSheet, FeeCategoryFilter } from '../components/PrintableAnnualFeeSheet';

export const FeeCollectionView: React.FC = () => {
  const {
    students,
    fees,
    settings,
    recordFeeAction,
    deleteFeeAction,
    userRole,
    currentUserName,
    hasPermission,
  } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMonth, setSelectedMonth] = useState<string>(getPreviousMonthYear());
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('all');
  const [selectedFeeTypeFilter, setSelectedFeeTypeFilter] = useState<FeeCategoryFilter>('all');
  const [selectedReceipt, setSelectedReceipt] = useState<FeeTransaction | null>(null);
  const [isAnnualSheetOpen, setIsAnnualSheetOpen] = useState(false);

  const [isCollectModalOpen, setIsCollectModalOpen] = useState(false);
  const [deleteCandidate, setDeleteCandidate] = useState<FeeTransaction | null>(null);

  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [studentSearchQuery, setStudentSearchQuery] = useState<string>('');
  const [modalClassFilter, setModalClassFilter] = useState<string>('all');
  const [feeMonthYear, setFeeMonthYear] = useState<string>(getPreviousMonthYear());
  const [feeType, setFeeType] = useState<FeeTransaction['feeType']>('tuition');
  const [feeTypeName, setFeeTypeName] = useState<string>('মাসিক বেতন');
  const [amountDue, setAmountDue] = useState<number>(1200);
  const [amountPaid, setAmountPaid] = useState<number>(1200);
  const [discount, setDiscount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [paymentDate, setPaymentDate] = useState<string>(getTodayDateString());
  const [receiptNo, setReceiptNo] = useState<string>(generateReceiptNumber());
  const [collectorName, setCollectorName] = useState<string>(currentUserName || 'হিসাব শাখা');
  const [notes, setNotes] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);

  const selectedStudent = useMemo(() => {
    return students.find((s) => s.id === selectedStudentId) || null;
  }, [students, selectedStudentId]);

  const matchingStudents = useMemo(() => {
    let pool = students.filter((s) => s.status === 'active');
    if (modalClassFilter !== 'all') {
      pool = pool.filter((s) => s.classId === modalClassFilter);
    }
    const q = studentSearchQuery.trim().toLowerCase();
    if (!q) {
      return pool.slice(0, 6);
    }
    const banglaToEnglishMap: Record<string, string> = {
      '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
      '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9',
    };
    const normalizedQ = q.replace(/[০-৯]/g, (d) => banglaToEnglishMap[d] || d);

    return pool.filter((s) => {
      const rollStr = String(s.roll);
      const banglaRoll = toBanglaNumber(s.roll);
      return (
        s.name.toLowerCase().includes(q) ||
        (s.nameEn && s.nameEn.toLowerCase().includes(q)) ||
        s.id.toLowerCase().includes(q) ||
        rollStr.includes(normalizedQ) ||
        rollStr.includes(q) ||
        banglaRoll.includes(q) ||
        (s.guardianPhone && s.guardianPhone.includes(q))
      );
    }).slice(0, 8);
  }, [students, studentSearchQuery, modalClassFilter]);

  const existingPaymentsForMonth = useMemo(() => {
    if (!selectedStudentId) return [];
    return fees.filter(
      (f) => f.studentId === selectedStudentId && f.feeMonthYear === feeMonthYear
    );
  }, [fees, selectedStudentId, feeMonthYear]);

  const handleSelectStudent = (student: Student) => {
    setSelectedStudentId(student.id);
    setStudentSearchQuery('');
    setModalClassFilter(student.classId);
    const defaultMonthly =
      student.monthlyFee ||
      settings.classes.find((c) => c.id === student.classId)?.defaultFee ||
      1200;
    if (feeType === 'tuition') {
      setAmountDue(defaultMonthly);
      setAmountPaid(defaultMonthly);
    }
    setDiscount(0);
    setFormError(null);
  };

  const handleStudentChange = (stdId: string) => {
    setSelectedStudentId(stdId);
    const std = students.find((s) => s.id === stdId);
    if (std) {
      const defaultFee = std.monthlyFee || 1200;
      setAmountDue(defaultFee);
      setAmountPaid(defaultFee);
      setDiscount(0);
    }
  };

  const handleFeeTypeChange = (type: FeeTransaction['feeType']) => {
    setFeeType(type);
    const std = students.find((s) => s.id === selectedStudentId);
    if (type === 'tuition') {
      setFeeTypeName('মাসিক বেতন');
      const val = std?.monthlyFee || 1200;
      setAmountDue(val);
      setAmountPaid(val);
    } else if (type === 'admission') {
      setFeeTypeName('ভর্তি ফি');
      setAmountDue(2000);
      setAmountPaid(2000);
    } else if (type === 'exam') {
      setFeeTypeName('পরীক্ষার ফি');
      setAmountDue(500);
      setAmountPaid(500);
    } else if (type === 'boarding') {
      setFeeTypeName('খাবার ও বোর্ডিং খরচ');
      setAmountDue(3500);
      setAmountPaid(3500);
    } else {
      setFeeTypeName('অন্যান্য ফি');
      setAmountDue(500);
      setAmountPaid(500);
    }
  };

  const handleOpenCollectModal = () => {
    setSelectedStudentId('');
    setStudentSearchQuery('');
    setModalClassFilter('all');
    setReceiptNo(generateReceiptNumber());
    setFeeMonthYear(getPreviousMonthYear());
    setFeeType('tuition');
    setFeeTypeName('মাসিক বেতন');
    setAmountDue(1200);
    setAmountPaid(1200);
    setDiscount(0);
    setPaymentMethod('cash');
    setPaymentDate(getTodayDateString());
    setCollectorName(currentUserName || 'হিসাব শাখা');
    setNotes('');
    setFormError(null);
    setIsCollectModalOpen(true);
  };

  const calculatedRemaining = Math.max(0, amountDue - amountPaid - discount);

  const handleSaveFee = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const student = students.find((s) => s.id === selectedStudentId);
    if (!student) {
      setFormError('শিক্ষার্থী নির্বাচন করুন।');
      return;
    }
    if (amountPaid <= 0 && discount <= 0) {
      setFormError('পরিশোধিত টাকা অথবা ছাড়ের পরিমাণ দিতে হবে।');
      return;
    }
    if (!receiptNo.trim()) {
      setFormError('রশিদ নম্বর আবশ্যক।');
      return;
    }

    const dup = fees.find((f) => f.receiptNo.toLowerCase() === receiptNo.trim().toLowerCase());
    if (dup) {
      setFormError(`রশিদ নম্বর "${receiptNo}" ইতিমধ্যেই ব্যবহৃত হয়েছে! নতুন নম্বর তৈরি করুন।`);
      return;
    }

    try {
      const transaction: FeeTransaction = {
        id: `fee_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        receiptNo: receiptNo.trim(),
        studentId: student.id,
        studentName: student.name,
        classId: student.classId,
        roll: student.roll,
        feeMonthYear,
        feeType,
        feeTypeName,
        amountDue,
        amountPaid,
        discount,
        balanceRemaining: calculatedRemaining,
        paymentMethod,
        paymentDate,
        collectorName,
        notes,
        timestamp: Date.now(),
      };

      await recordFeeAction(transaction);
      setIsCollectModalOpen(false);
      setSelectedReceipt(transaction);
    } catch (err: any) {
      setFormError(err.message || 'ফি রেকর্ড করতে সমস্যা হয়েছে');
    }
  };

  const filteredFees = useMemo(() => {
    return fees.filter((f) => {
      const matchSearch =
        f.studentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        f.studentId.toLowerCase().includes(searchTerm.toLowerCase()) ||
        f.receiptNo.toLowerCase().includes(searchTerm.toLowerCase());

      const matchMonth = selectedMonth === 'all' || f.feeMonthYear === selectedMonth;
      const matchClass = selectedClassFilter === 'all' || f.classId === selectedClassFilter;
      const matchFeeType =
        selectedFeeTypeFilter === 'all' ||
        (selectedFeeTypeFilter === 'other'
          ? f.feeType === 'other' || f.feeType === 'boarding'
          : f.feeType === selectedFeeTypeFilter);

      return matchSearch && matchMonth && matchClass && matchFeeType;
    });
  }, [fees, searchTerm, selectedMonth, selectedClassFilter, selectedFeeTypeFilter]);

  const totalCollected = filteredFees.reduce((acc, f) => acc + f.amountPaid, 0);
  const totalDiscount = filteredFees.reduce((acc, f) => acc + f.discount, 0);
  const totalRemainingDue = filteredFees.reduce((acc, f) => acc + f.balanceRemaining, 0);

  const handleExportCSV = () => {
    const headers = [
      'রশিদ নং',
      'শিক্ষার্থীর নাম',
      'শ্রেণি',
      'রোল',
      'মাসের নাম',
      'ফি বিবরণ',
      'নির্ধারিত ফি',
      'পরিশোধ',
      'ছাড়',
      'বকেয়া',
      'মাধ্যম',
      'তারিখ',
      'আদায়কারী',
    ];

    const rows = filteredFees.map((f) => {
      const clsName = settings.classes.find((c) => c.id === f.classId)?.name || f.classId;
      return [
        f.receiptNo,
        f.studentName,
        clsName,
        f.roll,
        f.feeMonthYear,
        f.feeTypeName,
        f.amountDue,
        f.amountPaid,
        f.discount,
        f.balanceRemaining,
        f.paymentMethod,
        f.paymentDate,
        f.collectorName,
      ];
    });

    exportToCSV(`fee_transactions_${getTodayDateString()}`, headers, rows);
  };

  return (
    <div className="space-y-2">
      {/* Unified Executive Fee Collection Card (Header + KPI Metrics in ONE Single White Card) */}
      <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200/90 shadow-2xs space-y-2.5">
        {/* Top Row: Title, Month Badge & Primary Action "ফি গ্রহণ" */}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2.5 flex-wrap">
              <h2 className="page-heading text-lg sm:text-2xl font-black text-slate-950 tracking-tight font-solaiman truncate">
                হিসাব ও ফি কালেকশন
              </h2>
              <span className="text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
                {selectedMonth === 'all' ? 'সকল সময়' : formatMonthYearLabel(selectedMonth)}
              </span>
            </div>
          </div>

          {/* Primary Action Button: ফি গ্রহণ (Top Right) */}
          {hasPermission('collect_fees') && (
            <button
              onClick={handleOpenCollectModal}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-sm transition active:scale-95 cursor-pointer shadow-emerald-600/25 shrink-0 whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>ফি গ্রহণ</span>
            </button>
          )}
        </div>

        {/* Action Buttons: ১২ মাসের ফি শিট + এক্সেল / CSV */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setIsAnnualSheetOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 text-xs sm:text-sm font-bold shadow-2xs transition active:scale-95 cursor-pointer"
            title="১২ মাসের বেতন ও বকেয়া রেজিস্টার শিট দেখুন ও প্রিন্ট করুন"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-600 shrink-0" />
            <span>১২ মাসের ফি শিট</span>
          </button>

          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs sm:text-sm font-bold shadow-2xs transition active:scale-95 cursor-pointer"
            title="এক্সেল ফাইল ডাউনলোড করুন"
          >
            <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-500 shrink-0" />
            <span>এক্সেল / CSV</span>
          </button>
        </div>

        {/* Subtle Divider */}
        <div className="border-t border-slate-100" />

        {/* 3 KPI Metrics inside the Same White Card (Icons removed & Typography enlarged for maximum clarity) */}
        <div className="grid grid-cols-3 gap-1.5 sm:gap-3 pt-0.5">
          {/* Metric 1: সংগৃহীত ফি */}
          <div className="relative overflow-hidden bg-gradient-to-br from-emerald-50/80 via-white to-teal-50/50 rounded-xl sm:rounded-2xl p-2.5 sm:p-3.5 border border-emerald-200/90 hover:border-emerald-300 transition duration-150 flex flex-col justify-between">
            <div>
              <span className="text-xs sm:text-sm md:text-base font-black text-emerald-900 tracking-tight font-solaiman block truncate">
                সংগৃহীত ফি
              </span>
              <div className="text-base min-[390px]:text-lg sm:text-2xl md:text-3xl font-black text-slate-950 tracking-tight mt-1 sm:mt-1.5 font-mono tabular-nums truncate">
                {formatCurrency(totalCollected)}
              </div>
            </div>
            <div className="flex items-center gap-1 mt-1.5 sm:mt-2 text-slate-600 truncate">
              <span className="inline-flex items-center gap-0.5 px-1.5 sm:px-2 py-0.5 rounded-md font-bold text-emerald-900 bg-emerald-100 border border-emerald-200 text-[10px] sm:text-xs truncate">
                <CheckCircle2 className="w-3 h-3 text-emerald-700 shrink-0" />
                {toBanglaNumber(filteredFees.length)} রশিদ
              </span>
            </div>
          </div>

          {/* Metric 2: মোট ছাড় */}
          <div className="relative overflow-hidden bg-gradient-to-br from-amber-50/80 via-white to-orange-50/50 rounded-xl sm:rounded-2xl p-2.5 sm:p-3.5 border border-amber-200/90 hover:border-amber-300 transition duration-150 flex flex-col justify-between">
            <div>
              <span className="text-xs sm:text-sm md:text-base font-black text-amber-900 tracking-tight font-solaiman block truncate">
                মোট ছাড়
              </span>
              <div className="text-base min-[390px]:text-lg sm:text-2xl md:text-3xl font-black text-slate-950 tracking-tight mt-1 sm:mt-1.5 font-mono tabular-nums truncate">
                {formatCurrency(totalDiscount)}
              </div>
            </div>
            <div className="flex items-center gap-1 mt-1.5 sm:mt-2 text-slate-600 truncate">
              <span className="inline-flex items-center px-1.5 sm:px-2 py-0.5 rounded-md font-bold text-amber-900 bg-amber-100 border border-amber-200 text-[10px] sm:text-xs truncate">
                বৃত্তি / ছাড়
              </span>
            </div>
          </div>

          {/* Metric 3: অবশিষ্ট বকেয়া */}
          <div className="relative overflow-hidden bg-gradient-to-br from-rose-50/80 via-white to-red-50/50 rounded-xl sm:rounded-2xl p-2.5 sm:p-3.5 border border-rose-200/90 hover:border-rose-300 transition duration-150 flex flex-col justify-between">
            <div>
              <span className="text-xs sm:text-sm md:text-base font-black text-rose-900 tracking-tight font-solaiman block truncate">
                অবশিষ্ট বকেয়া
              </span>
              <div className="text-base min-[390px]:text-lg sm:text-2xl md:text-3xl font-black text-rose-700 tracking-tight mt-1 sm:mt-1.5 font-mono tabular-nums truncate">
                {formatCurrency(totalRemainingDue)}
              </div>
            </div>
            <div className="flex items-center gap-1 mt-1.5 sm:mt-2 text-slate-600 truncate">
              <span className="inline-flex items-center gap-0.5 px-1.5 sm:px-2 py-0.5 rounded-md font-bold text-rose-900 bg-rose-100 border border-rose-200 text-[10px] sm:text-xs truncate">
                <AlertCircle className="w-3 h-3 text-rose-700 shrink-0" />
                বকেয়া ফি
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Search & Month Filter Toolbar */}
      <div className="bg-white p-2.5 sm:p-3 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col gap-2">
        <div className="flex flex-col md:flex-row items-center gap-3">
          <div className="relative w-full md:flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="রশিদ নম্বর, শিক্ষার্থীর নাম বা রোল দিয়ে খুঁজুন..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9.5 pr-8 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium placeholder-slate-400 transition"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>

          {/* Class & Fee Type Filters in the same row */}
          <div className="grid grid-cols-2 gap-2 w-full md:w-auto md:flex md:items-center shrink-0">
            {/* Class Filter Dropdown */}
            <div className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50/70 min-w-0">
              <Filter className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span className="text-xs text-slate-500 font-medium shrink-0">শ্রেণি:</span>
              <select
                value={selectedClassFilter}
                onChange={(e) => setSelectedClassFilter(e.target.value)}
                className="text-xs font-bold text-slate-700 bg-transparent cursor-pointer focus:outline-none w-full truncate"
              >
                <option value="all">সকল শ্রেণি</option>
                {sortClassesByPedagogicalOrder(settings.classes).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Fee Type Filter Dropdown */}
            <div className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50/70 min-w-0">
              <Receipt className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span className="text-xs text-slate-500 font-medium shrink-0">ফি ধরন:</span>
              <select
                value={selectedFeeTypeFilter}
                onChange={(e) => setSelectedFeeTypeFilter(e.target.value as FeeCategoryFilter)}
                className="text-xs font-bold text-slate-700 bg-transparent cursor-pointer focus:outline-none w-full truncate"
              >
                <option value="all">সকল ফি</option>
                <option value="tuition">মাসিক বেতন</option>
                <option value="exam">পরীক্ষা ফি</option>
                <option value="admission">ভর্তি ফি</option>
                <option value="other">অন্যান্য ফি</option>
              </select>
            </div>
          </div>
        </div>

        {/* Month Selection Buttons */}
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5 pt-1 border-t border-slate-100">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50/70 shrink-0">
            <Calendar className="w-4 h-4 text-slate-500 shrink-0" />
            <input
              type="month"
              value={selectedMonth === 'all' ? '' : selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value || 'all')}
              className="text-xs font-bold text-slate-700 bg-transparent cursor-pointer focus:outline-none"
            />
          </div>

          <button
            onClick={() => setSelectedMonth(getPreviousMonthYear())}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              selectedMonth === getPreviousMonthYear()
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
            title="বিগত মাসের হিসাব দেখুন"
          >
            <span>বিগত মাস ({formatMonthYearLabel(getPreviousMonthYear())})</span>
          </button>

          <button
            onClick={() => setSelectedMonth(getCurrentMonthYear())}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
              selectedMonth === getCurrentMonthYear()
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
            title="চলতি মাসের হিসাব দেখুন"
          >
            চলতি মাস
          </button>

          <button
            onClick={() => setSelectedMonth('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
              selectedMonth === 'all'
                ? 'bg-slate-800 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
            title="সকল মাসের হিসাব"
          >
            সকল মাস
          </button>

          {(selectedClassFilter !== 'all' || selectedFeeTypeFilter !== 'all' || selectedMonth !== getPreviousMonthYear() || searchTerm) && (
            <button
              onClick={() => {
                setSelectedClassFilter('all');
                setSelectedFeeTypeFilter('all');
                setSelectedMonth(getPreviousMonthYear());
                setSearchTerm('');
              }}
              className="text-xs font-semibold text-rose-600 hover:text-rose-700 ml-auto px-2 py-1 hover:bg-rose-50 rounded-lg cursor-pointer transition shrink-0"
            >
              ফিল্টার রিসেট
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {filteredFees.length === 0 ? (
          <div className="py-14 text-center text-slate-400 space-y-2">
            <Receipt className="w-10 h-10 mx-auto text-slate-300" />
            <p className="text-sm font-semibold text-slate-600">কোনো ফি আদায়ের রেকর্ড পাওয়া যায়নি</p>
            <p className="text-xs text-slate-400">নতুন ফি গ্রহণ করতে উপরের বাটনে চাপুন।</p>
          </div>
        ) : (
          <div>
            {/* Mobile & Tablet Card List (Deenora-inspired Smart & Modern Design) */}
            <div className="divide-y divide-slate-100 md:hidden">
              {filteredFees.map((f) => {
                const cls = settings.classes.find((c) => c.id === f.classId)?.name || f.classId;
                const student = students.find((s) => s.id === f.studentId);

                return (
                  <div
                    key={f.id}
                    className="p-3.5 hover:bg-slate-50/80 transition flex items-center justify-between gap-3"
                  >
                    {/* Left: Roll badge & Student Information */}
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 font-bold flex items-center justify-center text-xs shrink-0 font-mono border border-slate-200/70 shadow-2xs">
                        {toBanglaNumber(f.roll)}
                      </div>
                      <div className="min-w-0 flex-1">
                        {/* Student Name: Clickable to view receipt and collection details */}
                        <button
                          onClick={() => setSelectedReceipt(f)}
                          className="font-bold text-slate-900 text-sm hover:text-emerald-700 transition flex items-center gap-1.5 text-left cursor-pointer truncate group"
                          title="রশিদ নম্বর ও সম্পূর্ণ বিবরণ দেখতে ক্লিক করুন"
                        >
                          <span className="truncate group-hover:underline">{f.studentName}</span>
                          <Eye className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 shrink-0" />
                        </button>

                        {/* Class & Roll */}
                        <div className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
                          {cls} | রোল: {toBanglaNumber(f.roll)}
                        </div>

                        {/* Fee Type & Month */}
                        <div className="text-[11px] text-emerald-800 font-semibold truncate mt-0.5">
                          {f.feeTypeName} • {formatMonthYearLabel(f.feeMonthYear)}
                        </div>
                      </div>
                    </div>

                    {/* Right: Paid Amount, Due/Paid Status, Action Buttons */}
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <div className="font-mono font-black text-slate-900 text-sm sm:text-base">
                        {formatCurrency(f.amountPaid)}
                      </div>

                      {f.balanceRemaining > 0 ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200/80 text-rose-700 font-bold text-[10px]">
                          বকেয়া: {formatCurrency(f.balanceRemaining)}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-800 font-bold text-[10px]">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> পরিশোধ
                        </span>
                      )}

                      <div className="flex items-center gap-1.5 mt-0.5">
                        {student?.guardianPhone && (
                          <a
                            href={`tel:${student.guardianPhone}`}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-emerald-50 text-slate-600 hover:text-emerald-700 border border-slate-200/60 transition shadow-2xs"
                            title="অভিভাবককে ফোন করুন"
                          >
                            <Phone className="w-3.5 h-3.5 text-emerald-600" />
                          </a>
                        )}
                        <button
                          onClick={() => setSelectedReceipt(f)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs border border-emerald-200/80 transition shadow-2xs cursor-pointer"
                          title="মানিসিপ্ট প্রিন্ট ও বিস্তারিত দেখুন"
                        >
                          <Printer className="w-3 h-3 text-emerald-700" />
                          <span>রশিদ</span>
                        </button>
                        {hasPermission('edit_delete_fees') && (
                          <button
                            onClick={() => setDeleteCandidate(f)}
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                            title="রশিদ বাতিল করুন"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop View (Spacious Table without crowded receipt no column) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">শিক্ষার্থী ও শ্রেণি</th>
                    <th className="py-3 px-4">ফি বিবরণ ও মাস</th>
                    <th className="py-3 px-4">পরিশোধ</th>
                    <th className="py-3 px-4">বকেয়া</th>
                    <th className="py-3 px-4">মাধ্যম ও তারিখ</th>
                    <th className="py-3 px-4 text-right">পদক্ষেপ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredFees.map((f) => {
                    const cls = settings.classes.find((c) => c.id === f.classId)?.name || f.classId;

                    return (
                      <tr key={f.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3 px-4">
                          <button
                            onClick={() => setSelectedReceipt(f)}
                            className="font-bold text-slate-900 hover:text-emerald-700 transition flex items-center gap-1.5 text-left cursor-pointer group"
                            title="রশিদ নম্বর ও সম্পূর্ণ বিবরণ দেখতে ক্লিক করুন"
                          >
                            <span className="group-hover:underline">{f.studentName}</span>
                            <Eye className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600" />
                          </button>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {cls} | রোল: {toBanglaNumber(f.roll)}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-800">{f.feeTypeName}</div>
                          <div className="text-[11px] text-emerald-800 font-semibold">
                            {formatMonthYearLabel(f.feeMonthYear)}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-bold text-emerald-700">
                          {formatCurrency(f.amountPaid)}
                          {f.discount > 0 && (
                            <span className="block text-[10px] text-amber-600 font-normal">
                              ছাড়: {formatCurrency(f.discount)}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {f.balanceRemaining > 0 ? (
                            <span className="inline-block px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 font-bold text-[11px]">
                              {formatCurrency(f.balanceRemaining)}
                            </span>
                          ) : (
                            <span className="text-emerald-700 font-semibold text-xs flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" /> পরিশোধ
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold uppercase">
                            {f.paymentMethod}
                          </span>
                          <div className="text-[11px] text-slate-500 mt-0.5">{formatBanglaDate(f.paymentDate)}</div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => setSelectedReceipt(f)}
                              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold text-xs transition cursor-pointer"
                              title="মানিসিপ্ট প্রিন্ট ও বিস্তারিত দেখুন"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>রশিদ</span>
                            </button>
                            {hasPermission('edit_delete_fees') && (
                              <button
                                onClick={() => setDeleteCandidate(f)}
                                className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                                title="রশিদ বাতিল করুন"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {isCollectModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-xl rounded-2xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 my-6 flex flex-col max-h-[92vh]">
            <div className="bg-emerald-800 text-white px-6 py-4 flex items-center justify-between shrink-0">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Receipt className="w-5 h-5 text-amber-300" />
                <span>ফি আদায় ফরম (নতুন রশিদ)</span>
              </h3>
              <button
                onClick={() => setIsCollectModalOpen(false)}
                className="text-emerald-200 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveFee} className="p-6 space-y-4 text-xs sm:text-sm overflow-y-auto">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2 text-xs">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div>
                  <label className="block text-slate-500 text-[11px] font-semibold mb-1">স্বয়ংক্রিয় রশিদ নং</label>
                  <input
                    type="text"
                    required
                    value={receiptNo}
                    onChange={(e) => setReceiptNo(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono font-bold text-slate-800 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 text-[11px] font-semibold mb-1">আদায়ের তারিখ</label>
                  <input
                    type="date"
                    required
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-semibold bg-white"
                  />
                </div>
              </div>

              {/* 1. Student Selection / Search & Class Select in the Same Row */}
              <div className="space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  {/* Left: শিক্ষার্থী খুঁজুন ও নির্বাচন করুন (sm:col-span-8 - ডান থেকে একটু ছোট) */}
                  <div className="sm:col-span-8">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      শিক্ষার্থী খুঁজুন ও নির্বাচন করুন (নাম / রোল নম্বর)*
                    </label>

                    {!selectedStudent ? (
                      <div className="relative">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                        <input
                          type="text"
                          value={studentSearchQuery}
                          onChange={(e) => setStudentSearchQuery(e.target.value)}
                          placeholder="নাম বা রোল নম্বর (যেমন: ১) দিয়ে খুঁজুন..."
                          autoFocus
                          className="w-full pl-9 pr-14 py-2.5 rounded-xl border border-slate-300 focus:outline-emerald-600 focus:border-emerald-600 text-xs sm:text-sm font-medium bg-white"
                        />
                        {studentSearchQuery && (
                          <button
                            type="button"
                            onClick={() => setStudentSearchQuery('')}
                            className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 text-xs font-bold cursor-pointer"
                          >
                            মুছুন
                          </button>
                        )}
                      </div>
                    ) : (
                      // Selected Student Card
                      <div className="min-h-[42px] px-3 py-1.5 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-center justify-between">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="relative shrink-0">
                            {selectedStudent.photo ? (
                              <img
                                src={selectedStudent.photo}
                                alt={selectedStudent.name}
                                className="w-7 h-7 rounded-lg object-cover border border-emerald-200"
                              />
                            ) : (
                              <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white font-bold text-xs flex items-center justify-center shadow-xs">
                                {selectedStudent.name.charAt(0)}
                              </div>
                            )}
                            <span className="absolute -bottom-1 -right-1 bg-emerald-900 text-white text-[8px] font-bold px-1 rounded border border-white">
                              #{toBanglaNumber(selectedStudent.roll)}
                            </span>
                          </div>

                          <div className="min-w-0">
                            <h4 className="font-bold text-slate-900 truncate text-xs sm:text-sm leading-tight">
                              {selectedStudent.name}
                            </h4>
                            <p className="text-[10px] text-emerald-800 font-medium truncate leading-tight">
                              শ্রেণি: {settings.classes.find((c) => c.id === selectedStudent.classId)?.name || selectedStudent.classId} | রোল: {toBanglaNumber(selectedStudent.roll)}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedStudentId('');
                            setStudentSearchQuery('');
                          }}
                          className="px-2.5 py-1 text-xs font-bold text-emerald-700 hover:text-emerald-900 bg-white hover:bg-emerald-100 rounded-lg border border-emerald-200 transition cursor-pointer shrink-0 ml-2 shadow-xs"
                        >
                          পরিবর্তন
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Right: শ্রেণি সিলেক্ট (sm:col-span-4 - একই রো তে) */}
                  <div className="sm:col-span-4">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      শ্রেণি সিলেক্ট
                    </label>
                    <select
                      value={modalClassFilter}
                      onChange={(e) => {
                        const newClass = e.target.value;
                        setModalClassFilter(newClass);
                        if (selectedStudent && newClass !== 'all' && selectedStudent.classId !== newClass) {
                          setSelectedStudentId('');
                          setStudentSearchQuery('');
                        }
                      }}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-medium text-xs sm:text-sm focus:outline-emerald-600 bg-white"
                    >
                      <option value="all">সকল শ্রেণি</option>
                      {settings.classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Search suggestions list (when no student selected) */}
                {!selectedStudent && (
                  <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-48 overflow-y-auto bg-slate-50/50 shadow-inner">
                    {matchingStudents.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-400">
                        {modalClassFilter !== 'all'
                          ? 'এই শ্রেণিতে কোনো শিক্ষার্থী পাওয়া যায়নি'
                          : 'কোনো শিক্ষার্থী পাওয়া যায়নি'}
                      </div>
                    ) : (
                      matchingStudents.map((s) => {
                        const clsName =
                          settings.classes.find((c) => c.id === s.classId)?.name || s.classId;
                        return (
                          <div
                            key={s.id}
                            onClick={() => handleSelectStudent(s)}
                            className="p-2.5 flex items-center justify-between hover:bg-emerald-50 cursor-pointer transition group"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {/* Roll */}
                              <span className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-800 font-extrabold text-xs flex items-center justify-center shrink-0">
                                {toBanglaNumber(s.roll)}
                              </span>

                              {/* Avatar */}
                              <div className="w-7 h-7 rounded-full bg-slate-200 overflow-hidden shrink-0 flex items-center justify-center text-xs font-bold text-slate-600">
                                {s.photo ? (
                                  <img src={s.photo} alt={s.name} className="w-full h-full object-cover" />
                                ) : (
                                  s.name.charAt(0)
                                )}
                              </div>

                              {/* Name & Class */}
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900 group-hover:text-emerald-800 truncate text-xs sm:text-sm">
                                  {s.name}
                                </div>
                                <div className="text-[11px] text-slate-500 font-medium">
                                  শ্রেণি: {clsName}
                                </div>
                              </div>
                            </div>

                            <div className="text-right shrink-0 pl-2">
                              <span className="font-bold text-emerald-700 text-xs">
                                {formatCurrency(s.monthlyFee || 1200)}
                              </span>
                              <div className="text-[10px] text-slate-400">মাসিক বেতন</div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              {/* Notice if student already has payments for this month */}
              {selectedStudent && existingPaymentsForMonth.length > 0 && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    সতর্কতা: এই শিক্ষার্থীর {formatMonthYearLabel(feeMonthYear)} এ ইতিমধ্যে{' '}
                    <strong>{toBanglaNumber(existingPaymentsForMonth.length)}টি রসিদে মোট {formatCurrency(existingPaymentsForMonth.reduce((a, b) => a + b.amountPaid, 0))}</strong> ফি জমা রয়েছে।
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">যে মাসের ফি*</label>
                  <input
                    type="month"
                    required
                    value={feeMonthYear}
                    onChange={(e) => setFeeMonthYear(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold focus:outline-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">ফি ক্যাটাগরি</label>
                  <select
                    value={feeType}
                    onChange={(e) => handleFeeTypeChange(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-medium focus:outline-emerald-600 bg-white"
                  >
                    <option value="tuition">মাসিক বেতন</option>
                    <option value="admission">ভর্তি ফি</option>
                    <option value="exam">পরীক্ষার ফি</option>
                    <option value="boarding">খাবার ও বোর্ডিং খরচ</option>
                    <option value="other">অন্যান্য ফি</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 p-3.5 bg-emerald-50/50 rounded-xl border border-emerald-100">
                <div>
                  <label className="block text-slate-600 text-[11px] font-semibold mb-1">নির্ধারিত ফি (৳)</label>
                  <BanglaNumberInput
                    min={0}
                    value={amountDue}
                    onChange={(val) => setAmountDue(val)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold bg-white"
                    placeholder="০"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 text-[11px] font-semibold mb-1">পরিশোধিত টাকা (৳)*</label>
                  <BanglaNumberInput
                    min={0}
                    required
                    value={amountPaid}
                    onChange={(val) => setAmountPaid(val)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-emerald-500 font-bold text-emerald-800 bg-white focus:outline-emerald-600"
                    placeholder="০"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 text-[11px] font-semibold mb-1">ছাড় / মওকুফ (৳)</label>
                  <BanglaNumberInput
                    min={0}
                    value={discount}
                    onChange={(val) => setDiscount(val)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold text-amber-700 bg-white"
                    placeholder="০"
                  />
                </div>
              </div>

              <div className="flex justify-between items-center text-xs px-2">
                <span className="text-slate-600">অবশিষ্ট বকেয়া ব্যালেন্স:</span>
                <span className={`font-bold text-sm ${calculatedRemaining > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                  {formatCurrency(calculatedRemaining)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">পরিশোধ মাধ্যম</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold focus:outline-emerald-600 bg-white"
                  >
                    <option value="cash">নগদ ক্যাশ (Cash)</option>
                    <option value="bkash">বিকাশ (bKash)</option>
                    <option value="nagad">নগদ (Nagad)</option>
                    <option value="rocket">রকেট (Rocket)</option>
                    <option value="bank">ব্যাংক ট্রান্সফার (Bank)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">আদায়কারী</label>
                  <input
                    type="text"
                    value={collectorName}
                    onChange={(e) => setCollectorName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-emerald-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">মন্তব্য (TrxID বা বিশেষ নোট)</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="যেমন: বিকাশ ট্রানজেকশন আইডি..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-emerald-600"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsCollectModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer font-semibold"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md shadow-emerald-700/20 cursor-pointer"
                >
                  ফি গ্রহণ ও রশিদ প্রস্তুত করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteCandidate && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="p-2.5 rounded-xl bg-rose-50">
                <AlertCircle className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900">রশিদ নিশ্চিত বাতিল করবেন?</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              আপনি কি নিশ্চিতভাবে রশিদ নং <strong>{deleteCandidate.receiptNo}</strong> (টাকা: {formatCurrency(deleteCandidate.amountPaid)}) ডাটাবেজ থেকে মুছে ফেলতে চান?
            </p>
            <div className="pt-2 flex justify-end gap-3 text-xs">
              <button
                onClick={() => setDeleteCandidate(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 font-semibold hover:bg-slate-50 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                onClick={async () => {
                  await deleteFeeAction(deleteCandidate.id);
                  setDeleteCandidate(null);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
              >
                হ্যাঁ, বাতিল করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {isAnnualSheetOpen && (
        <PrintableAnnualFeeSheet
          students={students}
          fees={fees}
          settings={settings}
          initialClassId={selectedClassFilter}
          initialFeeType={selectedFeeTypeFilter}
          onClose={() => setIsAnnualSheetOpen(false)}
          onSelectStudentMonth={(student, monthStr, feeTypeSelected) => {
            setIsAnnualSheetOpen(false);
            setSelectedStudentId(student.id);
            setStudentSearchQuery('');
            setModalClassFilter(student.classId);
            setFeeMonthYear(monthStr);
            const targetFeeType = feeTypeSelected || 'tuition';
            handleFeeTypeChange(targetFeeType);
            setPaymentMethod('cash');
            setPaymentDate(getTodayDateString());
            setReceiptNo(generateReceiptNumber());
            setCollectorName(currentUserName || 'হিসাব শাখা');
            setNotes('');
            setFormError(null);
            setIsCollectModalOpen(true);
          }}
        />
      )}

      {selectedReceipt && (
        <PrintableReceipt
          transaction={selectedReceipt}
          settings={settings}
          onClose={() => setSelectedReceipt(null)}
        />
      )}
    </div>
  );
};
