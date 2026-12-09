import React, { useState, useEffect, useMemo } from 'react';
import {
  Student,
  SchoolSettings,
  FeeTransaction,
  PaymentMethod,
} from '../types';
import {
  toBanglaNumber,
  formatCurrency,
  getCurrentMonthYear,
  getPreviousMonthYear,
  formatMonthYearLabel,
  getTodayDateString,
  generateReceiptNumber,
} from '../utils/formatters';
import { BanglaNumberInput } from './BanglaNumberInput';
import {
  Receipt,
  X,
  Search,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  User,
  CreditCard,
  Calendar,
  Sparkles,
  ArrowRight,
  Printer,
} from 'lucide-react';

interface QuickFeePaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (transaction: FeeTransaction) => void;
  students: Student[];
  settings: SchoolSettings;
  fees: FeeTransaction[];
  recordFeeAction: (fee: FeeTransaction) => Promise<void>;
  currentUserName?: string;
}

export const QuickFeePaymentModal: React.FC<QuickFeePaymentModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  students,
  settings,
  fees,
  recordFeeAction,
  currentUserName,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [modalClassFilter, setModalClassFilter] = useState<string>('all');
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);

  // Form Fields
  const [feeMonthYear, setFeeMonthYear] = useState<string>(getPreviousMonthYear());
  const [feeType, setFeeType] = useState<FeeTransaction['feeType']>('tuition');
  const [feeTypeName, setFeeTypeName] = useState<string>('মাসিক বেতন');
  const [amountDue, setAmountDue] = useState<number>(1200);
  const [amountPaid, setAmountPaid] = useState<number>(1200);
  const [discount, setDiscount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [paymentDate, setPaymentDate] = useState<string>(getTodayDateString());
  const [receiptNo, setReceiptNo] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reset & initialize when modal opens
  useEffect(() => {
    if (isOpen) {
      setSearchQuery('');
      setModalClassFilter('all');
      setSelectedStudent(null);
      setFeeMonthYear(getPreviousMonthYear());
      setFeeType('tuition');
      setFeeTypeName('মাসিক বেতন');
      setReceiptNo(generateReceiptNumber());
      setPaymentMethod('cash');
      setPaymentDate(getTodayDateString());
      setDiscount(0);
      setNotes('');
      setFormError(null);
      setIsSubmitting(false);
    }
  }, [isOpen]);

  // When a student is chosen, initialize default amounts
  const handleSelectStudent = (student: Student) => {
    setSelectedStudent(student);
    setSearchQuery('');
    setModalClassFilter(student.classId);
    const defaultMonthly = student.monthlyFee || settings.classes.find(c => c.id === student.classId)?.defaultFee || 1200;
    setAmountDue(defaultMonthly);
    setAmountPaid(defaultMonthly);
    setDiscount(0);
    setFormError(null);
  };

  const handleFeeTypeChange = (type: FeeTransaction['feeType']) => {
    setFeeType(type);
    if (type === 'tuition') {
      setFeeTypeName('মাসিক বেতন');
      const val = selectedStudent?.monthlyFee || 1200;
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

  // Filter students based on search query and class filter
  const matchingStudents = useMemo(() => {
    let pool = students.filter(s => s.status === 'active');
    if (modalClassFilter !== 'all') {
      pool = pool.filter(s => s.classId === modalClassFilter);
    }
    const q = searchQuery.trim().toLowerCase();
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
  }, [students, searchQuery, modalClassFilter]);

  // Check if student has already paid for the selected month/type
  const existingPaymentsForMonth = useMemo(() => {
    if (!selectedStudent) return [];
    return fees.filter(
      (f) => f.studentId === selectedStudent.id && f.feeMonthYear === feeMonthYear
    );
  }, [fees, selectedStudent, feeMonthYear]);

  const calculatedRemaining = Math.max(0, amountDue - amountPaid - discount);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!selectedStudent) {
      setFormError('অনুগ্রহ করে নাম বা রোল নম্বর দিয়ে একজন শিক্ষার্থী নির্বাচন করুন।');
      return;
    }

    if (amountPaid <= 0 && discount <= 0) {
      setFormError('পরিশোধিত টাকা অথবা ছাড়ের পরিমাণ ০-এর বেশি হতে হবে।');
      return;
    }

    if (!receiptNo.trim()) {
      setFormError('রশিদ নম্বর আবশ্যক।');
      return;
    }

    const dup = fees.find((f) => f.receiptNo.toLowerCase() === receiptNo.trim().toLowerCase());
    if (dup) {
      setFormError(`রশিদ নম্বর "${receiptNo}" ইতিপূর্বেই ব্যবহৃত হয়েছে! নতুন নম্বর তৈরি করুন।`);
      return;
    }

    setIsSubmitting(true);
    try {
      const transaction: FeeTransaction = {
        id: `fee_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        receiptNo: receiptNo.trim(),
        studentId: selectedStudent.id,
        studentName: selectedStudent.name,
        classId: selectedStudent.classId,
        roll: selectedStudent.roll,
        feeMonthYear,
        feeType,
        feeTypeName,
        amountDue: Number(amountDue) || 0,
        amountPaid: Number(amountPaid) || 0,
        discount: Number(discount) || 0,
        balanceRemaining: calculatedRemaining,
        paymentMethod,
        paymentDate,
        collectorName: currentUserName || 'হিসাব শাখা',
        notes: notes.trim(),
        timestamp: Date.now(),
      };

      await recordFeeAction(transaction);
      onSuccess(transaction);
      onClose();
    } catch (err: any) {
      setFormError(err.message || 'ফি রেকর্ড করতে সমস্যা হয়েছে। অনুগ্রহ করে পুনরায় চেষ্টা করুন।');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Generate month options (past 6 months + next 6 months)
  const monthOptions = useMemo(() => {
    const list: string[] = [];
    const now = new Date();
    for (let i = -4; i <= 3; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      list.push(`${y}-${m}`);
    }
    return list;
  }, []);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in">
      <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden border border-slate-100 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-700 via-teal-700 to-emerald-800 text-white p-4 sm:p-5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-white/15 backdrop-blur-md text-emerald-200 border border-white/20">
              <Receipt className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white">দ্রুত ফি পরিশোধ</h3>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/40 text-emerald-100 text-[10px] font-bold border border-emerald-400/30">
                  কুইক পেমেন্ট
                </span>
              </div>
              <p className="text-xs text-emerald-100/90 mt-0.5">
                শিক্ষার্থী নির্বাচন করে সরাসরি ফি জমা নিন ও রশিদ তৈরি করুন
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            title="বন্ধ করুন"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1 text-xs sm:text-sm">
          {formError && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold animate-in shake">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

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
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="নাম বা রোল নম্বর (যেমন: ১) দিয়ে খুঁজুন..."
                      autoFocus
                      className="w-full pl-9 pr-14 py-2.5 rounded-xl border border-slate-300 focus:outline-emerald-600 focus:border-emerald-600 text-xs sm:text-sm font-medium bg-white"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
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
                        setSelectedStudent(null);
                        setSearchQuery('');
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
                      setSelectedStudent(null);
                      setSearchQuery('');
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
                    const clsName = settings.classes.find((c) => c.id === s.classId)?.name || s.classId;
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
                          <div className="text-[10px] text-slate-400">বেতন</div>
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

          {/* 2. Fee Type & Month Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">ফি এর খাত</label>
              <select
                value={feeType}
                onChange={(e) => handleFeeTypeChange(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-emerald-600 font-medium text-xs sm:text-sm"
              >
                <option value="tuition">মাসিক বেতন</option>
                <option value="admission">ভর্তি ফি</option>
                <option value="exam">পরীক্ষার ফি</option>
                <option value="boarding">খাবার ও বোর্ডিং খরচ</option>
                <option value="other">অন্যান্য ফি</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center justify-between">
                <span>কোন মাসের ফি</span>
                <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                  বিগত মাস (ডিফল্ট)
                </span>
              </label>
              <select
                value={feeMonthYear}
                onChange={(e) => setFeeMonthYear(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-emerald-600 font-medium text-xs sm:text-sm bg-white"
              >
                {monthOptions.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthYearLabel(m)} {m === getPreviousMonthYear() ? '(বিগত মাস - ডিফল্ট)' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 3. Amounts: Due, Paid, Discount Row */}
          <div className="grid grid-cols-3 gap-2.5 bg-slate-50 p-3 rounded-2xl border border-slate-200">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">ধার্যকৃত ফি*</label>
              <BanglaNumberInput
                min={0}
                required
                value={amountDue || 0}
                onChange={(val) => setAmountDue(val)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 focus:outline-emerald-600 font-bold text-xs sm:text-sm bg-white"
                placeholder="০"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-emerald-800 mb-1">পরিশোধিত*</label>
              <BanglaNumberInput
                min={0}
                required
                value={amountPaid || 0}
                onChange={(val) => setAmountPaid(val)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-emerald-300 focus:outline-emerald-600 font-bold text-emerald-700 text-xs sm:text-sm bg-white"
                placeholder="০"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">ছাড় / মওকুফ</label>
              <BanglaNumberInput
                min={0}
                value={discount || 0}
                onChange={(val) => setDiscount(val)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 focus:outline-emerald-600 font-semibold text-xs sm:text-sm bg-white"
                placeholder="০"
              />
            </div>
          </div>

          {/* Live Remaining Balance Badge */}
          <div className="flex items-center justify-between px-3 py-2 bg-emerald-50/50 rounded-xl border border-emerald-100 text-xs">
            <span className="text-slate-600 font-medium">অবশিষ্ট বকেয়া (যদি থাকে):</span>
            <span className={`font-extrabold ${calculatedRemaining > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
              {calculatedRemaining > 0 ? `${formatCurrency(calculatedRemaining)} (বকেয়া)` : 'সম্পূর্ণ পরিশোধিত (০ ৳)'}
            </span>
          </div>

          {/* 4. Payment Method & Date & Receipt No */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">পেমেন্ট মাধ্যম</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-300 focus:outline-emerald-600 font-medium text-xs sm:text-sm"
              >
                <option value="cash">নগদ (Cash)</option>
                <option value="bkash">বিকাশ (bKash)</option>
                <option value="nagad">নগদ / রকেট</option>
                <option value="bank">ব্যাংক ট্রান্সফার</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">পেমেন্টের তারিখ</label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-300 focus:outline-emerald-600 text-xs sm:text-sm font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">রশিদ নম্বর</label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={receiptNo}
                  onChange={(e) => setReceiptNo(e.target.value)}
                  className="w-full px-2.5 py-2 pr-8 rounded-xl border border-slate-300 focus:outline-emerald-600 text-xs font-mono font-bold"
                />
                <button
                  type="button"
                  onClick={() => setReceiptNo(generateReceiptNumber())}
                  className="absolute right-2 top-2.5 text-slate-400 hover:text-emerald-700"
                  title="নতুন নম্বর তৈরি করুন"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* 5. Notes */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">মন্তব্য (ঐচ্ছিক)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="যেমন: অভিভাবক এসে নগদ জমা দিয়ে গেছেন"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-emerald-600 text-xs sm:text-sm"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 transition cursor-pointer text-xs sm:text-sm"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !selectedStudent}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-white text-xs sm:text-sm shadow-md transition cursor-pointer ${
                isSubmitting || !selectedStudent
                  ? 'bg-slate-400 cursor-not-allowed opacity-70'
                  : 'bg-emerald-600 hover:bg-emerald-700 active:scale-95'
              }`}
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>জমা হচ্ছে...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>ফি জমা দিন ও রশিদ তৈরি করুন</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
