import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  toBanglaNumber,
  formatCurrency,
  formatBanglaDate,
  getCurrentMonthYear,
  getPreviousMonthYear,
  formatMonthYearLabel,
  getTodayDateString,
  isFriday,
  getDayOfWeekBangla,
  sortClassesByPedagogicalOrder,
} from '../utils/formatters';
import {
  Sun,
  Sunset,
  PlusCircle,
  CalendarCheck,
  Receipt,
  Printer,
  Clock,
  Phone,
  MessageSquare,
  FileText,
  CheckCircle2,
  Copy,
  ExternalLink,
  X,
  User,
  Send,
} from 'lucide-react';
import { PrintableReceipt } from '../components/PrintableReceipt';
import { QuickFeePaymentModal } from '../components/QuickFeePaymentModal';
import { FeeTransaction, AttendanceRecord, Student } from '../types';
import { getAttendanceForMonth, subscribeToDBChanges } from '../db/indexedDB';
import { isAbortError } from '../utils/errorHelpers';

interface DashboardViewProps {
  onNavigate: (tab: string) => void;
}

interface StudentAttendanceAlert {
  student: Student;
  totalMarked: number;
  present: number;
  late: number;
  leave: number;
  absent: number;
  rate: number;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate }) => {
  const {
    students,
    teachers,
    todayAttendance,
    fees,
    settings,
    saveStudentAction,
    recordFeeAction,
    currentUserName,
    userRole,
  } = useApp();
  const [selectedReceipt, setSelectedReceipt] = useState<FeeTransaction | null>(null);
  const [isQuickFeeModalOpen, setIsQuickFeeModalOpen] = useState(false);
  const [feeSuccessToast, setFeeSuccessToast] = useState<{
    studentName: string;
    amount: number;
    receiptNo: string;
  } | null>(null);

  // Active students
  const activeStudents = students.filter((s) => s.status === 'active');
  const totalStudents = students.length;

  // Attendance metrics for today
  const morningRecords = todayAttendance.filter((r) => r.session === 'morning');
  const afternoonRecords = todayAttendance.filter((r) => r.session === 'afternoon');

  const morningPresent = morningRecords.filter((r) => r.status === 'present').length;
  const morningLate = morningRecords.filter((r) => r.status === 'late').length;
  const morningLeave = morningRecords.filter((r) => r.status === 'leave').length;
  const morningAbsent = morningRecords.filter((r) => r.status === 'absent').length;

  const morningRate = morningRecords.length > 0
    ? Math.round(((morningPresent + morningLate) / morningRecords.length) * 100)
    : 0;

  const afternoonPresent = afternoonRecords.filter((r) => r.status === 'present').length;
  const afternoonLate = afternoonRecords.filter((r) => r.status === 'late').length;
  const afternoonRate = afternoonRecords.length > 0
    ? Math.round(((afternoonPresent + afternoonLate) / afternoonRecords.length) * 100)
    : 0;

  // Fees calculation: Madrasah collects fees post-month (গত মাসের বেতন চলতি মাসে আদায় করা হয়)
  // Default billing month is previous month (e.g., September 2026 when in October 2026)
  const [dashboardFeeMonth, setDashboardFeeMonth] = useState<string>(getPreviousMonthYear());
  const currentMonth = getCurrentMonthYear();

  const dashboardMonthFees = useMemo(() => {
    return fees.filter((f) => f.feeMonthYear === dashboardFeeMonth);
  }, [fees, dashboardFeeMonth]);

  const totalCollectedDashboardMonth = useMemo(() => {
    return dashboardMonthFees.reduce((acc, f) => acc + f.amountPaid, 0);
  }, [dashboardMonthFees]);

  // Total student monthly expected fees for the billing cycle
  const totalExpectedTuition = useMemo(() => {
    return activeStudents.reduce((acc, s) => acc + (s.monthlyFee || 0), 0);
  }, [activeStudents]);

  const totalOutstandingDue = useMemo(() => {
    return Math.max(0, totalExpectedTuition - totalCollectedDashboardMonth);
  }, [totalExpectedTuition, totalCollectedDashboardMonth]);

  // Recent 5 transactions
  const recentTransactions = fees.slice(0, 5);

  // --- MONTHLY ATTENDANCE & LOW ATTENDANCE (<75%) MONITORING ---
  const [monthlyAttendance, setMonthlyAttendance] = useState<AttendanceRecord[]>([]);
  const [alertClassFilter, setAlertClassFilter] = useState<string>('all');
  const [alertSearchTerm, setAlertSearchTerm] = useState<string>('');

  // Modals for prompt action
  const [selectedNoticeStudent, setSelectedNoticeStudent] = useState<StudentAttendanceAlert | null>(null);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [selectedFollowUpStudent, setSelectedFollowUpStudent] = useState<StudentAttendanceAlert | null>(null);
  const [followUpNote, setFollowUpNote] = useState('');
  const [selectedProfileStudent, setSelectedProfileStudent] = useState<Student | null>(null);
  const [actionSuccessToast, setActionSuccessToast] = useState<string | null>(null);

  useEffect(() => {
    let isCurrent = true;
    const fetchMonthly = async () => {
      try {
        const records = await getAttendanceForMonth(currentMonth);
        if (isCurrent) {
          setMonthlyAttendance(records);
        }
      } catch (err) {
        if (!isAbortError(err)) {
          console.error('Error fetching monthly attendance for dashboard:', err);
        }
      }
    };

    fetchMonthly();
    const unsubscribe = subscribeToDBChanges(() => {
      fetchMonthly();
    });

    return () => {
      isCurrent = false;
      unsubscribe();
    };
  }, [currentMonth]);

  // Compute students below 75% attendance for current month
  const lowAttendanceAlerts = useMemo<StudentAttendanceAlert[]>(() => {
    const alerts: StudentAttendanceAlert[] = [];

    activeStudents.forEach((std) => {
      const records = monthlyAttendance.filter((r) => r.studentId === std.id);
      if (records.length === 0) return;

      const present = records.filter((r) => r.status === 'present').length;
      const late = records.filter((r) => r.status === 'late').length;
      const leave = records.filter((r) => r.status === 'leave').length;
      const absent = records.filter((r) => r.status === 'absent').length;

      // Filter out Friday holiday records: Friday is auto-holiday, not counted as absent/penalized
      const workingMarked = present + late + absent;
      const rate = workingMarked > 0 ? Math.round(((present + late) / workingMarked) * 100) : (present + late > 0 ? 100 : 0);

      if (rate < 75 && workingMarked > 0) {
        alerts.push({
          student: std,
          totalMarked: workingMarked,
          present,
          late,
          leave,
          absent,
          rate,
        });
      }
    });

    // Sort by lowest attendance rate first (highest urgency)
    return alerts.sort((a, b) => a.rate - b.rate);
  }, [activeStudents, monthlyAttendance]);

  // Filtered alerts by class and search
  const filteredAlerts = useMemo(() => {
    return lowAttendanceAlerts.filter((alert) => {
      const matchClass = alertClassFilter === 'all' || alert.student.classId === alertClassFilter;
      const matchSearch =
        !alertSearchTerm ||
        alert.student.name.toLowerCase().includes(alertSearchTerm.toLowerCase()) ||
        alert.student.id.toLowerCase().includes(alertSearchTerm.toLowerCase()) ||
        String(alert.student.roll).includes(alertSearchTerm) ||
        alert.student.guardianPhone.includes(alertSearchTerm);

      return matchClass && matchSearch;
    });
  }, [lowAttendanceAlerts, alertClassFilter, alertSearchTerm]);

  // Notice Text Builder
  const getNoticeMessage = (alert: StudentAttendanceAlert) => {
    const cls = settings.classes.find((c) => c.id === alert.student.classId)?.name || alert.student.classId;
    return `আস-সালামু আলাইকুম। ${settings.name} থেকে জানানো যাচ্ছে যে, আপনার সন্তান ${alert.student.name} (রোল: ${toBanglaNumber(alert.student.roll)}, শ্রেণি: ${cls})-এর চলতি মাসে উপস্থিতি মাত্র ${toBanglaNumber(alert.rate)}% (মোট ${toBanglaNumber(alert.totalMarked)} সেশনের মধ্যে ${toBanglaNumber(alert.absent)} সেশন অনুপস্থিত)। নির্ধারিত ন্যূনতম উপস্থিতি ৭৫% আবশ্যক। শিক্ষার স্বার্থে অনতিবিলম্বে মাদ্রাসার অফিসে যোগাযোগ করুন। ফোন: ${settings.phone}`;
  };

  const handleCopyNotice = (alert: StudentAttendanceAlert) => {
    const text = getNoticeMessage(alert);
    navigator.clipboard.writeText(text);
    setCopiedNotice(true);
    setTimeout(() => setCopiedNotice(false), 3000);
  };

  const handleOpenFollowUp = (alert: StudentAttendanceAlert) => {
    setSelectedFollowUpStudent(alert);
    setFollowUpNote(alert.student.notes || '');
  };

  const handleSaveFollowUpNote = async () => {
    if (!selectedFollowUpStudent) return;
    try {
      const std = selectedFollowUpStudent.student;
      const today = getTodayDateString();
      const updatedNotes = followUpNote.trim()
        ? `${std.notes ? std.notes + ' | ' : ''}[${formatBanglaDate(today)} হাজিরা সতর্কতা]: ${followUpNote.trim()}`
        : std.notes;

      await saveStudentAction({
        ...std,
        notes: updatedNotes,
        updatedAt: Date.now(),
      });

      setSelectedFollowUpStudent(null);
      setActionSuccessToast(`শিক্ষার্থী ${std.name} এর জন্য ফলো-আপ নোট সংরক্ষিত হয়েছে!`);
      setTimeout(() => setActionSuccessToast(null), 4000);
    } catch (err: any) {
      alert(`সংরক্ষণ করতে সমস্যা হয়েছে: ${err.message}`);
    }
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Welcome Banner - #006045 Background */}
      <div
        style={{ backgroundColor: '#006045' }}
        className="relative overflow-hidden rounded-3xl bg-[#006045] bg-gradient-to-r from-[#006045] via-[#00523b] to-[#00422f] border border-emerald-300/30 p-4 sm:p-7 md:p-8 text-white shadow-md shadow-emerald-950/15 text-center"
      >
        {/* Subtle decorative glassmorphic ambient blurs */}
        <div className="absolute right-1/4 top-0 -translate-y-8 w-72 h-72 bg-white/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute left-1/4 bottom-0 translate-y-12 w-64 h-64 bg-emerald-300/20 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col items-center justify-center">
          {/* Top Row: Left Admin | Center Assalamu Alaikum | Right Date (একই রো তে) */}
          <div className="w-full flex items-center justify-between gap-1.5 sm:gap-3 mb-0.5 sm:mb-1">
            {/* Left: Admin Badge */}
            <div className="flex-1 flex justify-start">
              {userRole && (
                <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-white/15 text-white border border-white/25 backdrop-blur-md shadow-xs whitespace-nowrap">
                  <span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse" />
                  <span>
                    {userRole === 'admin' ? 'অ্যাডমিন' : 'শিক্ষক'}
                  </span>
                </span>
              )}
            </div>

            {/* Middle: আসসালামু আলাইকুম ! */}
            <div className="shrink-0 text-center font-solaiman px-1">
              <span className="inline-block text-[1rem] min-[390px]:text-[1.15rem] sm:text-[1.35rem] md:text-[1.55rem] lg:text-[1.75rem] font-black text-yellow-300 tracking-wide font-solaiman leading-tight whitespace-nowrap">
                আসসালামু আলাইকুম !
              </span>
            </div>

            {/* Right: Date Badge */}
            <div className="flex-1 flex justify-end">
              <span className="inline-flex items-center px-2.5 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-[11px] font-black bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-300 text-amber-950 border border-yellow-100 shadow-md shadow-amber-500/25 whitespace-nowrap">
                {formatBanglaDate(getTodayDateString())}
              </span>
            </div>
          </div>

          {/* Main Welcome Headline with Tighter Line Spacing & Centered Alignment */}
          <div className="space-y-0.5 max-w-4xl text-center mx-auto font-solaiman mt-0 pt-0">
            <h1 className="space-y-0 font-solaiman leading-tight">
              <span className="block text-xl min-[400px]:text-2xl sm:text-3xl font-black text-white tracking-tight leading-tight font-solaiman">
                আমাদের{' '}
                <span className="inline-block text-amber-300 font-black font-solaiman">
                  ডিজিটাল প্যানেলে
                </span>{' '}
                আপনাকে স্বাগতম !
              </span>
            </h1>
            <div className="text-[13px] min-[390px]:text-[14px] sm:text-sm md:text-[15px] font-bold text-white tracking-wide text-center pt-1 leading-snug font-solaiman">
              <span className="block sm:inline text-yellow-200 font-black text-[14px] min-[390px]:text-[15px] sm:text-sm md:text-[15px]">
                {settings.name || 'দারুল ইহসান মাদরাসা ও কিন্ডারগার্টেন'}
              </span>
              <span className="hidden sm:inline text-amber-300 mx-1.5 font-bold">—</span>
              <span className="block sm:inline text-white/95 text-xs sm:text-sm md:text-[15px] font-medium sm:font-bold mt-0.5 sm:mt-0">
                সকল শিক্ষা ও প্রশাসনিক ব্যবস্থাপনা এক নজরে
              </span>
            </div>
          </div>

          {/* তিনটি বাটন একই লাইনে/রোতে সেন্টারে (Mobile, Tab, Computer All Views - Overflow Free) */}
          <div className="grid grid-cols-3 gap-1.5 sm:gap-3 w-full max-w-xl mx-auto mt-2 sm:mt-2.5">
            <button
              onClick={() => onNavigate('students')}
              className="flex items-center justify-center gap-1 sm:gap-1.5 py-2 px-1 sm:py-2.5 sm:px-3.5 rounded-xl bg-white text-[#006045] hover:bg-emerald-50 text-[10px] min-[390px]:text-[11px] sm:text-xs font-bold transition shadow-sm cursor-pointer active:scale-95 leading-normal"
            >
              <PlusCircle className="w-3 h-3 sm:w-4 sm:h-4 text-[#006045] shrink-0" />
              <span className="whitespace-nowrap inline-block leading-normal pt-0.5">
                নতুন শিক্ষার্থী
              </span>
            </button>
            <button
              onClick={() => onNavigate('attendance')}
              className="flex items-center justify-center gap-1 sm:gap-1.5 py-2 px-1 sm:py-2.5 sm:px-3.5 rounded-xl bg-emerald-950/60 hover:bg-emerald-950 text-white border border-emerald-300/40 text-[10px] min-[390px]:text-[11px] sm:text-xs font-bold transition cursor-pointer active:scale-95 leading-normal"
            >
              <CalendarCheck className="w-3 h-3 sm:w-4 sm:h-4 text-amber-300 shrink-0" />
              <span className="whitespace-nowrap inline-block leading-normal pt-0.5">
                হাজিরা নিন
              </span>
            </button>
            <button
              onClick={() => setIsQuickFeeModalOpen(true)}
              className="flex items-center justify-center gap-1 sm:gap-1.5 py-2 px-1 sm:py-2.5 sm:px-3.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-black text-[10px] min-[390px]:text-[11px] sm:text-xs transition shadow-lg shadow-amber-500/30 cursor-pointer active:scale-95 leading-normal"
              title="ড্যাশবোর্ড থেকেই সরাসরি শিক্ষার্থীর নাম বা রোল দিয়ে ফি জমা দিন"
            >
              <Receipt className="w-3 h-3 sm:w-4 sm:h-4 shrink-0" />
              <span className="whitespace-nowrap inline-block leading-normal pt-0.5">
                দ্রুত ফি আদায়
              </span>
            </button>
          </div>
        </div>
      </div>


      {/* Top 6 KPI & Quick Filter Metric Cards - Compact Gaps & Padding */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-2 sm:gap-2.5">
        {/* Total Students */}
        <div className="bg-white p-3 sm:p-3.5 rounded-xl border border-emerald-100/90 shadow-2xs flex flex-col justify-between hover:border-emerald-300 transition group">
          <div className="flex items-center justify-between mb-1.5 min-h-[26px]">
            <span className="text-xs font-bold text-slate-700 truncate">মোট শিক্ষার্থী</span>
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight font-solaiman">
              {toBanglaNumber(totalStudents)} <span className="text-xs font-bold text-slate-500">জন</span>
            </div>
            <div className="text-[10.5px] text-emerald-700 font-semibold mt-0.5 truncate">
              সক্রিয়: {toBanglaNumber(activeStudents.length)} জন শিক্ষার্থী
            </div>
          </div>
        </div>

        {/* Teachers */}
        <div className="bg-white p-3 sm:p-3.5 rounded-xl border border-emerald-100/90 shadow-2xs flex flex-col justify-between hover:border-emerald-300 transition group">
          <div className="flex items-center justify-between mb-1.5 min-h-[26px]">
            <span className="text-xs font-bold text-slate-700 truncate">শিক্ষক ও স্টাফ</span>
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight font-solaiman">
              {toBanglaNumber(teachers.length)} <span className="text-xs font-bold text-slate-500">জন</span>
            </div>
            <div className="text-[10.5px] text-teal-700 font-semibold mt-0.5 truncate">
              সক্রিয় দায়িত্বে নিয়োজিত
            </div>
          </div>
        </div>

        {/* Low Attendance Alert Counter (<75%) */}
        <div
          onClick={() => {
            const el = document.getElementById('low-attendance-alert-section');
            el?.scrollIntoView({ behavior: 'smooth' });
          }}
          className={`p-3 sm:p-3.5 rounded-xl border shadow-2xs flex flex-col justify-between cursor-pointer transition ${
            lowAttendanceAlerts.length > 0
              ? 'bg-rose-50/70 border-rose-300 hover:bg-rose-100/70'
              : 'bg-emerald-50/70 border-emerald-200 hover:bg-emerald-100/50'
          }`}
          title="৭৫% এর নিচে উপস্থিত শিক্ষার্থীদের তালিকা দেখতে ক্লিক করুন"
        >
          <div className="flex items-center justify-between mb-1.5 min-h-[26px]">
            <span className="text-xs font-bold text-slate-700 truncate">৭৫% এর নিচে উপস্থিতি</span>
          </div>
          <div>
            <div className={`text-xl sm:text-2xl font-black tracking-tight font-solaiman ${lowAttendanceAlerts.length > 0 ? 'text-rose-700' : 'text-emerald-800'}`}>
              {toBanglaNumber(lowAttendanceAlerts.length)} <span className="text-xs font-bold text-slate-600">জন</span>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNavigate('attendance_reports');
              }}
              className={`text-[10.5px] font-bold underline cursor-pointer mt-0.5 truncate text-left block ${
                lowAttendanceAlerts.length > 0 ? 'text-rose-700 hover:text-rose-900' : 'text-emerald-700 hover:text-emerald-900'
              }`}
              title="মাসিক রেজিস্টার খাতা দেখুন"
            >
              মাসিক রেজিস্টার খাতা &rarr;
            </button>
          </div>
        </div>

        {/* Monthly Fees Collected (Defaults to Previous Month / সেপ্টেম্বর ২০২৬) */}
        <div className="bg-white p-3 sm:p-3.5 rounded-xl border border-emerald-100/90 shadow-2xs flex flex-col justify-between hover:border-emerald-300 transition group">
          <div className="flex items-center justify-between mb-1.5 min-h-[26px]">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-xs font-bold text-slate-700 truncate">
                {formatMonthYearLabel(dashboardFeeMonth)} ফি
              </span>
              {dashboardFeeMonth === getPreviousMonthYear() && (
                <span className="text-[9.5px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 shrink-0">
                  গত মাস
                </span>
              )}
            </div>
          </div>
          <div>
            <div className="text-lg sm:text-2xl font-black text-emerald-800 tracking-tight font-mono tabular-nums">
              {formatCurrency(totalCollectedDashboardMonth)}
            </div>
            <div className="flex items-center justify-between gap-1 text-[10.5px] text-slate-500 font-medium mt-0.5">
              <span className="truncate">আদায়: {toBanglaNumber(dashboardMonthFees.length)} রশিদ</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setDashboardFeeMonth(
                    dashboardFeeMonth === getPreviousMonthYear()
                      ? getCurrentMonthYear()
                      : getPreviousMonthYear()
                  );
                }}
                className="text-[10px] text-emerald-700 hover:text-emerald-900 font-bold underline cursor-pointer ml-auto shrink-0"
                title="হিসাবের মাস পরিবর্তন করুন"
              >
                {dashboardFeeMonth === getPreviousMonthYear() ? 'চলতি মাস' : 'গত মাস'}
              </button>
            </div>
          </div>
        </div>

        {/* Outstanding Dues (Defaults to Previous Month / সেপ্টেম্বর ২০২৬ বকেয়া) */}
        <div className="bg-white p-3 sm:p-3.5 rounded-xl border border-emerald-100/90 shadow-2xs flex flex-col justify-between hover:border-amber-300 transition group">
          <div className="flex items-center justify-between mb-1.5 min-h-[26px]">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-xs font-bold text-slate-700 truncate">
                {dashboardFeeMonth === getPreviousMonthYear() ? 'গত মাসের বকেয়া' : 'চলতি মাসের বকেয়া'}
              </span>
              <span className="text-[9.5px] font-bold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 shrink-0">
                {formatMonthYearLabel(dashboardFeeMonth)}
              </span>
            </div>
          </div>
          <div>
            <div className="text-lg sm:text-2xl font-black text-amber-700 tracking-tight font-mono tabular-nums">
              {formatCurrency(totalOutstandingDue)}
            </div>
            <div className="text-[10.5px] text-amber-800 font-semibold mt-0.5">
              সম্ভাব্য: {formatCurrency(totalExpectedTuition)}
            </div>
          </div>
        </div>

        {/* 6th Card: Class Filter & Search Bar - Full Height & Larger Text */}
        <div className="bg-white p-2.5 sm:p-3 rounded-xl border border-slate-200 shadow-2xs flex flex-col justify-between gap-1.5 sm:gap-2 h-full hover:border-slate-300 transition">
          <div className="w-full flex-1 flex items-center">
            <select
              value={alertClassFilter}
              onChange={(e) => setAlertClassFilter(e.target.value)}
              className="w-full h-9 sm:h-10 px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm rounded-lg border border-slate-300 bg-slate-50 font-bold text-slate-800 focus:outline-emerald-600 focus:bg-white cursor-pointer truncate shadow-2xs"
            >
              <option value="all">সকল শ্রেণি ({toBanglaNumber(lowAttendanceAlerts.length)})</option>
              {sortClassesByPedagogicalOrder(settings.classes).map((c) => {
                const cnt = lowAttendanceAlerts.filter((a) => a.student.classId === c.id).length;
                return (
                  <option key={c.id} value={c.id}>
                    {c.name} ({toBanglaNumber(cnt)} জন)
                  </option>
                );
              })}
            </select>
          </div>
          <div className="w-full flex-1 flex items-center">
            <input
              type="text"
              placeholder="নাম, রোল বা মোবাইল..."
              value={alertSearchTerm}
              onChange={(e) => setAlertSearchTerm(e.target.value)}
              className="w-full h-9 sm:h-10 px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm rounded-lg border border-slate-300 bg-slate-50 text-slate-800 font-medium focus:outline-emerald-600 focus:bg-white placeholder:text-slate-400 shadow-2xs"
            />
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* LOW ATTENDANCE ALERT & PROMPT ACTION SECTION (<75%) */}
      {/* ========================================================================= */}
      <section id="low-attendance-alert-section" className="scroll-mt-6">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          {/* Action Success Toast if any */}
          {actionSuccessToast && (
            <div className="bg-emerald-600 text-white px-5 py-2.5 text-xs sm:text-sm font-semibold flex items-center gap-2 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <span>{actionSuccessToast}</span>
            </div>
          )}

          {/* Alerts Content */}
          {filteredAlerts.length === 0 ? (
            <div className="py-12 px-6 text-center text-slate-500 space-y-2">
              <div className="w-12 h-12 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-slate-800">
                {lowAttendanceAlerts.length === 0
                  ? 'মাশাআল্লাহ! চলতি মাসে সকল শিক্ষার্থীর উপস্থিতি সন্তোষজনক (৭৫% বা তার ঊর্ধ্বে)।'
                  : 'নির্বাচিত ফিল্টারে কোনো ঝুঁকিপূর্ণ শিক্ষার্থী পাওয়া যায়নি।'}
              </h4>
              <p className="text-xs text-slate-400">
                নিয়মিত হাজিরা পর্যালোচনা করা হচ্ছে।
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredAlerts.map((alert) => {
                const cls = settings.classes.find((c) => c.id === alert.student.classId)?.name || alert.student.classId;
                const isCritical = alert.rate < 50; // Critical warning if <50%

                return (
                  <div
                    key={alert.student.id}
                    className="p-3.5 sm:p-4 hover:bg-slate-50/80 transition flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                  >
                    {/* Left: Student Profile & Attendance Rate Meter */}
                    <div className="flex items-start sm:items-center gap-3.5 flex-1 min-w-0">
                      {/* Attendance Percentage Badge */}
                      <div
                        className={`w-14 h-14 rounded-2xl flex flex-col items-center justify-center font-bold text-white shadow-sm flex-shrink-0 ${
                          isCritical
                            ? 'bg-gradient-to-br from-rose-600 to-rose-800 shadow-rose-600/30 ring-2 ring-rose-300'
                            : 'bg-gradient-to-br from-amber-500 to-amber-700 shadow-amber-500/30 ring-2 ring-amber-300'
                        }`}
                      >
                        <span className="text-lg leading-tight font-extrabold">
                          {toBanglaNumber(alert.rate)}%
                        </span>
                        <span className="text-[9px] uppercase tracking-wider font-semibold opacity-90">
                          উপস্থিতি
                        </span>
                      </div>

                      {/* Student Info */}
                      <div className="min-w-0 flex-1">
                        {/* Header Row: Student Name, Roll, Class & Arrow-Pointed Call Icon Button */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                            <h4 className="font-bold text-slate-900 text-sm sm:text-base leading-tight">
                              {alert.student.name}
                            </h4>
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold">
                              রোল: {toBanglaNumber(alert.student.roll)}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 text-[11px] font-semibold">
                              {cls}
                            </span>
                            {isCritical ? (
                              <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 text-[10px] font-extrabold flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-ping" />
                                মারাত্মক ঘাটতি (&lt;৫০%)
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold">
                                সতর্কতা (&lt;৭৫%)
                              </span>
                            )}
                          </div>

                          {/* তীর চিহ্নিত স্থানে সরাসরি কল আইকন বাটন */}
                          {alert.student.guardianPhone && (
                            <a
                              href={`tel:${alert.student.guardianPhone}`}
                              className="w-8 h-8 rounded-full bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white flex items-center justify-center shrink-0 shadow-sm transition hover:shadow-emerald-600/30"
                              title={`অভিভাবককে সরাসরি কল করুন (${alert.student.guardianPhone})`}
                              aria-label="অভিভাবককে সরাসরি কল করুন"
                            >
                              <Phone className="w-4 h-4" />
                            </a>
                          )}
                        </div>

                        {/* Attendance Progress Bar & Pills */}
                        <div className="mt-2 flex flex-col sm:flex-row sm:items-center gap-2 max-w-md">
                          <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden flex-1">
                            <div
                              className={`h-2 rounded-full transition-all ${
                                isCritical ? 'bg-rose-600' : 'bg-amber-500'
                              }`}
                              style={{ width: `${Math.max(alert.rate, 6)}%` }}
                            />
                          </div>

                          <div className="flex items-center gap-2 text-[11px] text-slate-600 whitespace-nowrap">
                            <span className="text-slate-500">
                              মোট: <strong>{toBanglaNumber(alert.totalMarked)}</strong> সেশন
                            </span>
                            <span>|</span>
                            <span className="text-emerald-700 font-semibold">
                              উপস্থিত: {toBanglaNumber(alert.present + alert.late)}
                            </span>
                            <span>|</span>
                            <span className="text-rose-600 font-bold">
                              অনুপস্থিত: {toBanglaNumber(alert.absent)}
                            </span>
                            {alert.leave > 0 && (
                              <span className="text-sky-600 font-medium">
                                (ছুটি: {toBanglaNumber(alert.leave)})
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Existing Student Note if any */}
                        {alert.student.notes && (
                          <div className="mt-2 text-[11px] text-slate-600 bg-amber-50/70 border border-amber-200/60 p-2 rounded-lg truncate max-w-lg">
                            <strong className="text-amber-800">নোট: </strong>{alert.student.notes}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Right: Action Buttons (নোটিশ পাঠান ও ফলো-আপ নোট) */}
                    <div className="flex flex-wrap items-center gap-2 pt-1 lg:pt-0 self-start lg:self-center">
                      {/* Send SMS / Notice Template */}
                      <button
                        onClick={() => setSelectedNoticeStudent(alert)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-semibold transition cursor-pointer"
                        title="অভিভাবকের জন্য সতর্কবার্তা নোটিশ প্রস্তুত করুন"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-amber-700" />
                        <span>নোটিশ পাঠান</span>
                      </button>

                      {/* Follow-up / Reason Note */}
                      <button
                        onClick={() => handleOpenFollowUp(alert)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition cursor-pointer"
                        title="অনুপস্থিতির কারণ বা কথোপকথনের নোট সংরক্ষণ করুন"
                      >
                        <FileText className="w-3.5 h-3.5 text-slate-600" />
                        <span>ফলো-আপ নোট</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Two-Session Attendance Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Morning Session Card */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-amber-50 text-amber-600">
                <Sun className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-800 text-sm sm:text-base">সকালের সেশনের হাজিরা</h3>
                <p className="text-[11px] text-slate-500">ফজর-পরবর্তী ও প্রাতঃকালীন পাঠদান</p>
              </div>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
              {toBanglaNumber(morningRate)}% উপস্থিতি
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2 mt-4 text-center">
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-100">
              <div className="text-lg font-bold text-emerald-800">{toBanglaNumber(morningPresent)}</div>
              <div className="text-[11px] text-emerald-700 font-medium">উপস্থিত</div>
            </div>
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-100">
              <div className="text-lg font-bold text-amber-800">{toBanglaNumber(morningLate)}</div>
              <div className="text-[11px] text-amber-700 font-medium">বিলম্ব</div>
            </div>
            <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-100">
              <div className="text-lg font-bold text-sky-800">{toBanglaNumber(morningLeave)}</div>
              <div className="text-[11px] text-sky-700 font-medium">ছুটি</div>
            </div>
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-100">
              <div className="text-lg font-bold text-rose-800">{toBanglaNumber(morningAbsent)}</div>
              <div className="text-[11px] text-rose-700 font-medium">অনুপস্থিত</div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              হাজিরা নথিভুক্ত: <strong>{toBanglaNumber(morningRecords.length)}</strong> জন
            </span>
            <button
              onClick={() => onNavigate('attendance')}
              className="text-emerald-700 hover:text-emerald-800 font-semibold cursor-pointer underline"
            >
              হাজিরা খাতা খুলুন &rarr;
            </button>
          </div>
        </div>

        {/* Afternoon Session Card */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-teal-50 text-teal-600">
                <Sunset className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-800 text-sm sm:text-base">বিকালের সেশনের হাজিরা</h3>
                <p className="text-[11px] text-slate-500">যোহর ও আসর-পরবর্তী পাঠদান</p>
              </div>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
              {toBanglaNumber(afternoonRate)}% উপস্থিতি
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2 mt-4 text-center">
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-100">
              <div className="text-lg font-bold text-emerald-800">{toBanglaNumber(afternoonPresent)}</div>
              <div className="text-[11px] text-emerald-700 font-medium">উপস্থিত</div>
            </div>
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-100">
              <div className="text-lg font-bold text-amber-800">{toBanglaNumber(afternoonLate)}</div>
              <div className="text-[11px] text-amber-700 font-medium">বিলম্ব</div>
            </div>
            <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-100">
              <div className="text-lg font-bold text-sky-800">
                {toBanglaNumber(afternoonRecords.filter((r) => r.status === 'leave').length)}
              </div>
              <div className="text-[11px] text-sky-700 font-medium">ছুটি</div>
            </div>
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-100">
              <div className="text-lg font-bold text-rose-800">
                {toBanglaNumber(afternoonRecords.filter((r) => r.status === 'absent').length)}
              </div>
              <div className="text-[11px] text-rose-700 font-medium">অনুপস্থিত</div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              হাজিরা নথিভুক্ত: <strong>{toBanglaNumber(afternoonRecords.length)}</strong> জন
            </span>
            <button
              onClick={() => onNavigate('attendance')}
              className="text-teal-700 hover:text-teal-800 font-semibold cursor-pointer underline"
            >
              হাজিরা খাতা খুলুন &rarr;
            </button>
          </div>
        </div>
      </div>

      {/* Class-wise Distribution & Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Class-wise student count */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs lg:col-span-1">
          <h3 className="font-bold text-slate-800 text-sm mb-3 flex items-center justify-between">
            <span>শ্রেণিভিত্তিক শিক্ষার্থী বণ্টন</span>
            <span className="text-xs font-normal text-slate-500">
              {toBanglaNumber(settings.classes.length)} টি বিভাগ
            </span>
          </h3>

          <div className="space-y-3">
            {sortClassesByPedagogicalOrder(settings.classes).map((cls) => {
              const count = students.filter((s) => s.classId === cls.id && s.status === 'active').length;
              const percent = totalStudents > 0 ? Math.round((count / totalStudents) * 100) : 0;

              return (
                <div key={cls.id} className="text-xs">
                  <div className="flex justify-between font-medium text-slate-700 mb-1">
                    <span>{cls.name}</span>
                    <span className="text-slate-500">
                      {toBanglaNumber(count)} জন ({toBanglaNumber(percent)}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-emerald-600 h-2 rounded-full transition-all"
                      style={{ width: `${Math.max(percent, 4)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Fee Transactions */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="font-bold text-slate-800 text-sm sm:text-base">সাম্প্রতিক ফি আদায়ের তালিকা</h3>
              <p className="text-[11px] text-slate-500">সর্বশেষ পরিশোধিত মানিসিপ্ট ও রশিদ</p>
            </div>
            <button
              onClick={() => onNavigate('fees')}
              className="text-xs text-emerald-700 hover:text-emerald-800 font-semibold cursor-pointer underline"
            >
              সকল লেনদেন দেখুন &rarr;
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-xs">
              এখনও কোনো লেনদেন লিপিবদ্ধ করা হয়নি।
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-y border-slate-100">
                  <tr>
                    <th className="py-2.5 px-3">রশিদ নং</th>
                    <th className="py-2.5 px-3">শিক্ষার্থী</th>
                    <th className="py-2.5 px-3">বিবরণ</th>
                    <th className="py-2.5 px-3">পরিশোধিত টাকা</th>
                    <th className="py-2.5 px-3">তারিখ</th>
                    <th className="py-2.5 px-3 text-right">রশিদ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/60 transition">
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-800">
                        {tx.receiptNo}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900">
                        {tx.studentName}
                        <span className="block text-[10px] text-slate-400">{tx.studentId}</span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">
                        {tx.feeTypeName}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-emerald-700">
                        {formatCurrency(tx.amountPaid)}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500">
                        {formatBanglaDate(tx.paymentDate)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          onClick={() => setSelectedReceipt(tx)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-slate-700 text-[11px] font-semibold transition cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>রশিদ</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MODAL 1: SMS / GUARDIAN NOTICE TEMPLATE */}
      {/* ========================================================================= */}
      {selectedNoticeStudent && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95">
            <div className="bg-gradient-to-r from-rose-800 to-amber-800 text-white p-5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-white/10">
                  <MessageSquare className="w-5 h-5 text-amber-300" />
                </div>
                <div>
                  <h3 className="font-bold text-base leading-tight">
                    অভিভাবক সতর্কবার্তা নোটিশ (SMS / বার্তা)
                  </h3>
                  <span className="text-xs text-rose-100">
                    শিক্ষার্থী: {selectedNoticeStudent.student.name} (উপস্থিতি: {toBanglaNumber(selectedNoticeStudent.rate)}%)
                  </span>
                </div>
              </div>
              <button
                onClick={() => setSelectedNoticeStudent(null)}
                className="text-white/80 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs sm:text-sm">
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1">
                <div className="flex justify-between text-xs text-slate-600">
                  <span>অভিভাবকের মোবাইল নম্বর:</span>
                  <strong className="font-mono text-emerald-800 text-sm">
                    {selectedNoticeStudent.student.guardianPhone}
                  </strong>
                </div>
                <div className="flex justify-between text-xs text-slate-600">
                  <span>চলতি মাসের মোট সেশন:</span>
                  <span>{toBanglaNumber(selectedNoticeStudent.totalMarked)} টির মধ্যে {toBanglaNumber(selectedNoticeStudent.absent)} টি অনুপস্থিত</span>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1.5 text-xs">
                  নোটিশের খসড়া পাঠ (প্রয়োজনে সম্পাদনা করতে পারেন):
                </label>
                <textarea
                  rows={5}
                  readOnly
                  value={getNoticeMessage(selectedNoticeStudent)}
                  className="w-full p-3 rounded-xl border border-slate-300 bg-slate-50 text-slate-800 text-xs sm:text-sm leading-relaxed focus:bg-white focus:outline-emerald-600 font-['Hind_Siliguri',sans-serif]"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center gap-2 pt-2">
                <button
                  onClick={() => handleCopyNotice(selectedNoticeStudent)}
                  className="w-full sm:flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs transition cursor-pointer"
                >
                  <Copy className="w-4 h-4" />
                  <span>{copiedNotice ? 'মেসেজ কপি করা হয়েছে!' : 'বার্তা কপি করুন (Copy)'}</span>
                </button>

                <a
                  href={`sms:${selectedNoticeStudent.student.guardianPhone}?body=${encodeURIComponent(
                    getNoticeMessage(selectedNoticeStudent)
                  )}`}
                  className="w-full sm:flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition text-center"
                >
                  <Send className="w-4 h-4" />
                  <span>সরাসরি SMS পাঠান</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: TEACHER FOLLOW-UP NOTE */}
      {/* ========================================================================= */}
      {selectedFollowUpStudent && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95">
            <div className="bg-slate-900 text-white p-5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-600 text-white">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base leading-tight">
                    হাজিরা ফলো-আপ ও পদক্ষেপের নোট
                  </h3>
                  <span className="text-xs text-slate-300">
                    শিক্ষার্থী: {selectedFollowUpStudent.student.name}
                  </span>
                </div>
              </div>
              <button
                onClick={() => setSelectedFollowUpStudent(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs sm:text-sm">
              <div>
                <label className="block text-slate-700 font-semibold mb-1 text-xs">
                  দ্রুত বাছাইকৃত কারণ / সিদ্ধান্ত:
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'অসুস্থতার কারণে সাময়িক অনুপস্থিত',
                    'পারিবারিক জরুরি কাজের কারণে ছুটি',
                    'অভিভাবকের সাথে কথা হয়েছে, আগামী রবিবার আসবে',
                    'অননুমোদিত অনুপস্থিতি — কড়া সতর্কবার্তা দেওয়া হলো',
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setFollowUpNote(preset)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 text-[11px] text-slate-700 border border-slate-200 transition cursor-pointer"
                    >
                      + {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1 text-xs">
                  বিস্তারিত মন্তব্য বা শিক্ষকের গৃহীত পদক্ষেপ:*
                </label>
                <textarea
                  rows={4}
                  value={followUpNote}
                  onChange={(e) => setFollowUpNote(e.target.value)}
                  placeholder="যেমন: অভিভাবক জনাব রফিক সাহেবের সাথে ফোনে কথা হয়েছে। তিনি আশ্বস্ত করেছেন যে ছাত্র কাল থেকে নিয়মিত ক্লাসে আসবে..."
                  className="w-full p-3 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-emerald-600"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedFollowUpStudent(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold text-xs cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="button"
                  onClick={handleSaveFollowUpNote}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-700/20 cursor-pointer"
                >
                  নোট সংরক্ষণ করুন
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: STUDENT PROFILE QUICK VIEW */}
      {/* ========================================================================= */}
      {selectedProfileStudent && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-xl overflow-hidden animate-in fade-in">
            <div className="bg-emerald-800 text-white p-5 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base leading-tight">{selectedProfileStudent.name}</h3>
                <span className="text-xs text-emerald-200">রোল: {toBanglaNumber(selectedProfileStudent.roll)}</span>
              </div>
              <button
                onClick={() => setSelectedProfileStudent(null)}
                className="text-emerald-200 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-3 text-xs sm:text-sm">
              <div className="flex justify-between border-b pb-2">
                <span className="text-slate-500">পিতার নাম:</span>
                <span className="font-bold text-slate-800">{selectedProfileStudent.fatherName || '—'}</span>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="text-slate-500">শ্রেণি:</span>
                <span className="font-bold text-slate-800">
                  {settings.classes.find((c) => c.id === selectedProfileStudent.classId)?.name || selectedProfileStudent.classId}
                </span>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="text-slate-500">রোল নম্বর:</span>
                <span className="font-bold text-emerald-700 text-base">{toBanglaNumber(selectedProfileStudent.roll)}</span>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="text-slate-500">অভিভাবকের মোবাইল:</span>
                <a
                  href={`tel:${selectedProfileStudent.guardianPhone}`}
                  className="font-bold text-emerald-700 font-mono flex items-center gap-1"
                >
                  <Phone className="w-3.5 h-3.5" />
                  {selectedProfileStudent.guardianPhone}
                </a>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="text-slate-500">ঠিকানা:</span>
                <span className="font-medium text-slate-800 text-right">{selectedProfileStudent.address || '—'}</span>
              </div>
              {selectedProfileStudent.notes && (
                <div className="bg-amber-50 p-2.5 rounded-lg border border-amber-200 text-amber-900 text-xs mt-2">
                  <strong>রেকর্ডকৃত নোট: </strong>{selectedProfileStudent.notes}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Printable Receipt Modal */}
      {selectedReceipt && (
        <PrintableReceipt
          transaction={selectedReceipt}
          settings={settings}
          onClose={() => setSelectedReceipt(null)}
        />
      )}

      {/* Quick Fee Payment Modal */}
      <QuickFeePaymentModal
        isOpen={isQuickFeeModalOpen}
        onClose={() => setIsQuickFeeModalOpen(false)}
        onSuccess={(transaction) => {
          setSelectedReceipt(transaction);
          setFeeSuccessToast({
            studentName: transaction.studentName,
            amount: transaction.amountPaid,
            receiptNo: transaction.receiptNo,
          });
          setTimeout(() => setFeeSuccessToast(null), 7000);
        }}
        students={students}
        settings={settings}
        fees={fees}
        recordFeeAction={recordFeeAction}
        currentUserName={currentUserName}
      />

      {/* Floating Success Toast Notification */}
      {feeSuccessToast && (
        <div className="fixed bottom-24 md:bottom-8 right-4 z-50 max-w-sm bg-slate-900 text-white p-4 rounded-2xl shadow-2xl border border-slate-700 flex items-center justify-between gap-3 animate-in slide-in-from-bottom-5">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400 shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-white">
                {feeSuccessToast.studentName} এর ফি জমা হয়েছে!
              </p>
              <p className="text-[11px] text-slate-300 mt-0.5">
                আদায়: <span className="text-emerald-400 font-bold">{formatCurrency(feeSuccessToast.amount)}</span> • রশিদ: <span className="font-mono">{feeSuccessToast.receiptNo}</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => {
                const tr = fees.find((f) => f.receiptNo === feeSuccessToast.receiptNo);
                if (tr) setSelectedReceipt(tr);
              }}
              className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer"
              title="রশিদ দেখুন"
            >
              <Printer className="w-4 h-4" />
            </button>
            <button
              onClick={() => setFeeSuccessToast(null)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
