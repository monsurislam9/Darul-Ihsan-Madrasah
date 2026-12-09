import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Student, ExamMark, GuardianCorrectionRequest, FeeTransaction, StudentExamSummary, AttendanceRecord, SyllabusItem } from '../types';
import {
  toBanglaNumber,
  formatCurrency,
  formatBanglaDate,
  getCurrentMonthYear,
  getPreviousMonthYear,
  formatMonthYearLabel,
  getRunningAcademicYear,
  BANGLA_DAYS_SHORT,
  sortExamsCanonicalOrder,
} from '../utils/formatters';
import { getExamMarks, getAttendanceForMonth, subscribeToDBChanges } from '../db/indexedDB';
import { PrintableMarksheet } from '../components/PrintableMarksheet';
import { PrintableReceipt } from '../components/PrintableReceipt';
import { PrintableAnnualFeeStatement, MonthFeeRow } from '../components/PrintableAnnualFeeStatement';
import { PrintableSyllabus } from '../components/PrintableSyllabus';
import { getDefaultSyllabus } from '../utils/defaultSyllabus';
import { isMatchingPhoneNumber, normalizePhoneNumberForMatching } from '../utils/phoneUtils';
import {
  Users,
  ShieldAlert,
  GraduationCap,
  CalendarCheck,
  Receipt,
  Award,
  Send,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Phone,
  MapPin,
  UserCheck,
  Printer,
  ChevronRight,
  Info,
  Lock,
  Sparkles,
  ShieldCheck,
  LogOut,
  Download,
  FileSpreadsheet,
  FileText,
  AlertCircle,
  Eye,
  Check,
  Calendar,
  Sun,
  Sunset,
  BookOpen,
} from 'lucide-react';

const BANGLA_MONTHS = [
  { name: 'জানুয়ারি', num: 1, key: '01' },
  { name: 'ফেব্রুয়ারি', num: 2, key: '02' },
  { name: 'মার্চ', num: 3, key: '03' },
  { name: 'এপ্রিল', num: 4, key: '04' },
  { name: 'মে', num: 5, key: '05' },
  { name: 'জুন', num: 6, key: '06' },
  { name: 'জুলাই', num: 7, key: '07' },
  { name: 'আগস্ট', num: 8, key: '08' },
  { name: 'সেপ্টেম্বর', num: 9, key: '09' },
  { name: 'অক্টোবর', num: 10, key: '10' },
  { name: 'নভেম্বর', num: 11, key: '11' },
  { name: 'ডিসেম্বর', num: 12, key: '12' },
];

const BANGLA_SHORT_MONTHS: { [key: string]: string } = {
  '01': 'জানু',
  '02': 'ফেব্রু',
  '03': 'মার্চ',
  '04': 'এপ্রিল',
  '05': 'মে',
  '06': 'জুন',
  '07': 'জুলাই',
  '08': 'আগস্ট',
  '09': 'সেপ্টে',
  '10': 'অক্টো',
  '11': 'নভে',
  '12': 'ডিসে',
};

// Compact single-line date formatter: e.g. "২৩ অক্টো" with optional short day "শুক্র"
const formatShortBanglaDateWithDay = (dateStr: string) => {
  if (!dateStr) return { dateText: '', dayText: '', isFriday: false };
  const parts = dateStr.split('-');
  if (parts.length !== 3) return { dateText: dateStr, dayText: '', isFriday: false };
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const d = parseInt(parts[2], 10);
  const mm = parts[1].padStart(2, '0');
  const shortMonth = BANGLA_SHORT_MONTHS[mm] || BANGLA_MONTHS[m - 1]?.name || parts[1];
  const dateObj = new Date(y, m - 1, d, 12, 0, 0);
  const dayIdx = dateObj.getDay();
  const dayName = BANGLA_DAYS_SHORT[dayIdx] || '';

  return {
    dateText: `${toBanglaNumber(d)} ${shortMonth}`,
    dayText: dayName,
    isFriday: dayIdx === 5,
  };
};

const renderAttendanceBadge = (rec?: AttendanceRecord) => {
  if (!rec) {
    return <span className="text-slate-300 font-bold text-xs select-none">—</span>;
  }
  switch (rec.status as string) {
    case 'present':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200/80 shadow-2xs whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>
          উপস্থিত
        </span>
      );
    case 'absent':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-rose-50 text-rose-800 border border-rose-200/80 shadow-2xs whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0"></span>
          অনুপস্থিত
        </span>
      );
    case 'late':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200/80 shadow-2xs whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"></span>
          দেরি
        </span>
      );
    case 'leave':
    case 'holiday':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200/80 shadow-2xs whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"></span>
          ছুটি
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 text-slate-700 whitespace-nowrap">
          {rec.status}
        </span>
      );
  }
};

export const GuardianPanelView: React.FC = () => {
  const {
    students,
    fees,
    exams,
    subjects,
    settings,
    guardianRequests,
    submitGuardianRequestAction,
  } = useApp();

  // Active verified guardian phone number from localStorage
  const [activeGuardianPhone, setActiveGuardianPhone] = useState<string>(() => {
    return localStorage.getItem('guardian_active_phone') || '';
  });

  // Phone input for verification if not verified
  const [phoneInput, setPhoneInput] = useState<string>('');
  const [authError, setAuthError] = useState<string | null>(null);

  // Active child index among linked children
  const [selectedChildId, setSelectedChildId] = useState<string>('');
  const [activeChildTab, setActiveChildTab] = useState<'overview' | 'attendance' | 'fees' | 'results' | 'syllabus' | 'request'>('overview');

  // Selected exam for results viewing
  const [selectedExamId, setSelectedExamId] = useState<string>('');

  // Selected exam for syllabus viewing
  const [guardianSyllabusExamId, setGuardianSyllabusExamId] = useState<string>('exam_term_1');
  const [isSyllabusPrintOpen, setIsSyllabusPrintOpen] = useState<boolean>(false);

  // Reactive syllabus data that updates when admin/teacher saves in SyllabusView
  const [guardianSyllabusList, setGuardianSyllabusList] = useState<SyllabusItem[]>(() => {
    try {
      const saved = localStorage.getItem('darul_ihsan_syllabus_data');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.error(e);
    }
    return getDefaultSyllabus();
  });

  useEffect(() => {
    const handleSyllabusUpdate = () => {
      try {
        const saved = localStorage.getItem('darul_ihsan_syllabus_data');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setGuardianSyllabusList(parsed);
            return;
          }
        }
      } catch (e) {
        console.error(e);
      }
      setGuardianSyllabusList(getDefaultSyllabus());
    };

    window.addEventListener('storage', handleSyllabusUpdate);
    window.addEventListener('syllabus_updated', handleSyllabusUpdate);
    return () => {
      window.removeEventListener('storage', handleSyllabusUpdate);
      window.removeEventListener('syllabus_updated', handleSyllabusUpdate);
    };
  }, []);

  // Modals
  const [selectedSummaryForMarksheet, setSelectedSummaryForMarksheet] = useState<StudentExamSummary | null>(null);
  const [selectedReceiptForPrint, setSelectedReceiptForPrint] = useState<FeeTransaction | null>(null);
  const [isAnnualStatementOpen, setIsAnnualStatementOpen] = useState<boolean>(false);

  // STRICT GUARDIAN ISOLATION:
  // Only students linked to THIS specific phone number are ever returned.
  // No other students or phone numbers are exposed.
  const linkedStudents = useMemo(() => {
    if (!activeGuardianPhone || !activeGuardianPhone.trim()) return [];
    return students.filter((s) => {
      return (
        isMatchingPhoneNumber(s.guardianPhone, activeGuardianPhone) ||
        isMatchingPhoneNumber(s.emergencyContact, activeGuardianPhone) ||
        isMatchingPhoneNumber((s as any).phone, activeGuardianPhone)
      );
    });
  }, [students, activeGuardianPhone]);

  // Handle phone verification form submit
  const handleVerifyPhone = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const trimmed = phoneInput.trim();
    if (!trimmed) {
      setAuthError('অনুগ্রহ করে আপনার মাদরাসায় নিবন্ধিত মোবাইল নম্বরটি লিখুন।');
      return;
    }

    const matches = students.filter((s) => {
      return (
        isMatchingPhoneNumber(s.guardianPhone, trimmed) ||
        isMatchingPhoneNumber(s.emergencyContact, trimmed) ||
        isMatchingPhoneNumber((s as any).phone, trimmed)
      );
    });

    if (matches.length === 0) {
      setAuthError(
        '❌ দুঃখিত! এই মোবাইল নম্বরটি দিয়ে কোনো শিক্ষার্থী নিবন্ধিত পাওয়া যায়নি। আপনার সন্তানের তথ্য পেতে মাদরাসায় সংরক্ষিত মোবাইল নম্বরটি সঠিকভাবে লিখুন।'
      );
      return;
    }

    // Successfully verified
    localStorage.setItem('guardian_active_phone', trimmed);
    setActiveGuardianPhone(trimmed);
    setSelectedChildId(matches[0].id);
    setPhoneInput('');
    setAuthError(null);
  };

  const handleLogoutGuardian = () => {
    localStorage.removeItem('guardian_active_phone');
    setActiveGuardianPhone('');
    setSelectedChildId('');
    setPhoneInput('');
    setAuthError(null);
  };

  // Active student object
  const activeStudent = useMemo(() => {
    if (selectedChildId) {
      const found = linkedStudents.find((s) => s.id === selectedChildId);
      if (found) return found;
    }
    return linkedStudents[0] || null;
  }, [linkedStudents, selectedChildId]);

  useEffect(() => {
    if (linkedStudents.length > 0 && !linkedStudents.some((s) => s.id === selectedChildId)) {
      setSelectedChildId(linkedStudents[0].id);
    }
  }, [linkedStudents, selectedChildId]);

  // Available exams for result navigation in strict canonical order
  const availableExams = useMemo(() => {
    if (!exams || exams.length === 0) return [];
    return sortExamsCanonicalOrder(exams);
  }, [exams]);

  // Loaded child exam marks
  const [childMarks, setChildMarks] = useState<ExamMark[]>([]);

  // Fetch marks for all available exams
  useEffect(() => {
    if (!activeStudent) return;
    if (availableExams.length === 0) {
      setChildMarks([]);
      return;
    }

    const fetchChildMarks = () => {
      Promise.all(availableExams.map((ex) => getExamMarks(ex.id, activeStudent.classId)))
        .then((allMarksArrays) => {
          const flat = allMarksArrays.flat().filter((m) => m.studentId === activeStudent.id);
          setChildMarks(flat);
        })
        .catch(console.error);
    };

    fetchChildMarks();
    const unsubscribe = subscribeToDBChanges(() => {
      fetchChildMarks();
    });

    return () => {
      unsubscribe();
    };
  }, [activeStudent, availableExams]);

  // Smart default exam selector:
  // If activeStudent has entered marks in an exam (e.g. ২য় সাময়িক পরীক্ষা), prioritize that exam so the user immediately sees the entered results!
  useEffect(() => {
    if (availableExams.length === 0 || !activeStudent) return;

    // Check if the current selectedExamId already has marks
    const currentHasMarks = childMarks.some(
      (m) => m.examId === selectedExamId && m.marksObtained !== null && m.marksObtained !== undefined
    );
    if (currentHasMarks) return;

    // Look for any exam that has marks entered for this student
    const examWithMarks = availableExams.find((ex) => {
      return childMarks.some(
        (m) => m.examId === ex.id && m.marksObtained !== null && m.marksObtained !== undefined
      );
    });

    if (examWithMarks) {
      setSelectedExamId(examWithMarks.id);
    } else if (!selectedExamId || !availableExams.some((e) => e.id === selectedExamId)) {
      setSelectedExamId(availableExams[0]?.id || '');
    }
  }, [availableExams, selectedExamId, childMarks, activeStudent]);

  // Monthly Attendance for the active student
  const [studentMonthlyAtt, setStudentMonthlyAtt] = useState<any[]>([]);
  const currentMonth = getCurrentMonthYear();

  useEffect(() => {
    if (!activeStudent) return;
    const fetchAtt = () => {
      getAttendanceForMonth(currentMonth).then((records) => {
        setStudentMonthlyAtt(records.filter((r) => r.studentId === activeStudent.id));
      });
    };

    fetchAtt();
    const unsubscribe = subscribeToDBChanges(() => {
      fetchAtt();
    });

    return () => {
      unsubscribe();
    };
  }, [activeStudent, currentMonth]);

  // Fee transactions for the active student
  const studentFees = useMemo(() => {
    if (!activeStudent) return [];
    return fees.filter((f) => f.studentId === activeStudent.id);
  }, [fees, activeStudent]);

  // =========================================================================
  // 12-MONTH FULL YEAR ANNUAL FEE LEDGER
  // =========================================================================
  const runningYearStr = settings.academicYear || '2026';
  const numericYear = parseInt(runningYearStr.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d))), 10) || 2026;
  const currentCalendarMonth = new Date().getMonth() + 1; // 1 to 12

  const annualMonthlyFeeRows: MonthFeeRow[] = useMemo(() => {
    if (!activeStudent) return [];
    const monthlyRate = activeStudent.monthlyFee || 1000;

    return BANGLA_MONTHS.map((m) => {
      const targetMonthKey = `${numericYear}-${m.key}`;
      
      // Match transactions for this month
      const monthTransactions = studentFees.filter((f) => {
        return (
          f.feeMonthYear === targetMonthKey ||
          f.feeMonthYear === m.name ||
          (f.feeTypeName && f.feeTypeName.includes(m.name)) ||
          (f.notes && f.notes.includes(m.name))
        );
      });

      const totalPaidThisMonth = monthTransactions.reduce((sum, f) => sum + f.amountPaid, 0);
      const totalDiscountThisMonth = monthTransactions.reduce((sum, f) => sum + (f.discount || 0), 0);
      const remainingDue = Math.max(0, monthlyRate - totalPaidThisMonth - totalDiscountThisMonth);

      let status: 'paid' | 'partial' | 'due' | 'upcoming';
      if (remainingDue === 0 && (totalPaidThisMonth > 0 || totalDiscountThisMonth > 0)) {
        status = 'paid';
      } else if (totalPaidThisMonth > 0 && remainingDue > 0) {
        status = 'partial';
      } else if (m.num <= currentCalendarMonth) {
        status = 'due';
      } else {
        status = 'upcoming';
      }

      const latestTx = monthTransactions[monthTransactions.length - 1];

      return {
        monthName: m.name,
        monthIndex: m.num,
        expectedFee: monthlyRate,
        paidAmount: totalPaidThisMonth,
        discount: totalDiscountThisMonth,
        dueAmount: remainingDue,
        status,
        paymentDate: latestTx?.paymentDate,
        paymentMethod: latestTx?.paymentMethod,
        receiptNo: latestTx?.receiptNo,
        transaction: latestTx,
      };
    });
  }, [activeStudent, studentFees, numericYear, currentCalendarMonth]);

  const annualTotalExpected = useMemo(() => {
    return annualMonthlyFeeRows.reduce((sum, r) => sum + r.expectedFee, 0);
  }, [annualMonthlyFeeRows]);

  const annualTotalPaid = useMemo(() => {
    return annualMonthlyFeeRows.reduce((sum, r) => sum + r.paidAmount, 0);
  }, [annualMonthlyFeeRows]);

  const annualTotalDiscount = useMemo(() => {
    return annualMonthlyFeeRows.reduce((sum, r) => sum + r.discount, 0);
  }, [annualMonthlyFeeRows]);

  const annualTotalDue = useMemo(() => {
    return annualMonthlyFeeRows.reduce((sum, r) => sum + r.dueAmount, 0);
  }, [annualMonthlyFeeRows]);

  const paidMonthsCount = useMemo(() => {
    return annualMonthlyFeeRows.filter((r) => r.status === 'paid').length;
  }, [annualMonthlyFeeRows]);

  const dueMonthsCount = useMemo(() => {
    return annualMonthlyFeeRows.filter((r) => r.status === 'due' || r.status === 'partial').length;
  }, [annualMonthlyFeeRows]);

  // Attendance stats
  const attTotal = studentMonthlyAtt.length;
  const attPresent = studentMonthlyAtt.filter((r) => r.status === 'present').length;
  const attLate = studentMonthlyAtt.filter((r) => r.status === 'late').length;
  const attLeave = studentMonthlyAtt.filter((r) => r.status === 'leave').length;
  const attAbsent = studentMonthlyAtt.filter((r) => r.status === 'absent').length;
  const workingDaysMarked = attPresent + attLate + attAbsent;
  const attRate = workingDaysMarked > 0 ? Math.round(((attPresent + attLate) / workingDaysMarked) * 100) : (attPresent + attLate > 0 ? 100 : 0);

  // Group attendance by date: single row per date with morning & afternoon split
  const groupedDailyAttendance = useMemo(() => {
    if (!studentMonthlyAtt || studentMonthlyAtt.length === 0) return [];

    const map: {
      [date: string]: {
        date: string;
        morning?: AttendanceRecord;
        afternoon?: AttendanceRecord;
        remarks: string;
      };
    } = {};

    studentMonthlyAtt.forEach((rec) => {
      if (!map[rec.date]) {
        map[rec.date] = {
          date: rec.date,
          morning: undefined,
          afternoon: undefined,
          remarks: rec.remarks || '',
        };
      }
      if (rec.session === 'morning') {
        map[rec.date].morning = rec;
      } else if (rec.session === 'afternoon') {
        map[rec.date].afternoon = rec;
      }
      if (rec.remarks && !map[rec.date].remarks) {
        map[rec.date].remarks = rec.remarks;
      } else if (rec.remarks && map[rec.date].remarks && !map[rec.date].remarks.includes(rec.remarks)) {
        map[rec.date].remarks = `${map[rec.date].remarks}, ${rec.remarks}`;
      }
    });

    return Object.values(map).sort((a, b) => a.date.localeCompare(b.date));
  }, [studentMonthlyAtt]);

  // =========================================================================
  // EXAM RESULTS FOR ALL EXAMS
  // =========================================================================
  const allExamSummaries: StudentExamSummary[] = useMemo(() => {
    if (!activeStudent) return [];

    return availableExams.map((ex) => {
      const activeSubs = subjects.filter((s) => s.classId === activeStudent.classId && s.isActive);
      let totalObtained = 0;
      let totalFull = 0;
      let allPassed = true;
      let hasIncomplete = false;
      let hasAnyEnteredMarks = false;

      const subResults = activeSubs.map((sub) => {
        const markRecord = childMarks.find((m) => m.examId === ex.id && m.subjectId === sub.id);
        const marks = markRecord ? markRecord.marksObtained : null;
        const isAbsent = markRecord?.isAbsent || false;

        const isPending = marks === null && !isAbsent;
        if (!isPending) {
          hasAnyEnteredMarks = true;
        } else {
          hasIncomplete = true;
        }

        const num = isAbsent ? 0 : marks ?? 0;
        const isPassed = !isPending && num >= sub.passMarks;
        if (!isPassed) allPassed = false;

        totalFull += sub.fullMarks;
        if (!isPending) totalObtained += num;

        let grade = 'F';
        let gradePoint = 0.0;
        const pct = Math.round((num / (sub.fullMarks || 100)) * 100);
        if (pct >= 80) { grade = 'A+'; gradePoint = 5.0; }
        else if (pct >= 70) { grade = 'A'; gradePoint = 4.0; }
        else if (pct >= 60) { grade = 'A-'; gradePoint = 3.5; }
        else if (pct >= 50) { grade = 'B'; gradePoint = 3.0; }
        else if (pct >= 40) { grade = 'C'; gradePoint = 2.0; }
        else if (pct >= 33) { grade = 'D'; gradePoint = 1.0; }

        return {
          subject: sub,
          marksObtained: isAbsent ? 0 : marks,
          isAbsent,
          grade: isPending ? 'অসম্পূর্ণ' : grade,
          gradePoint,
          isPassed,
          isPending,
        };
      });

      const percentage = totalFull > 0 ? Math.round((totalObtained / totalFull) * 100) : 0;
      const gpa = activeSubs.length > 0 ? subResults.reduce((s, r) => s + r.gradePoint, 0) / activeSubs.length : 0;

      return {
        student: activeStudent,
        exam: ex,
        subjectResults: subResults,
        totalMarks: totalObtained,
        totalFullMarks: totalFull,
        percentage,
        gpa: hasAnyEnteredMarks && allPassed ? gpa : 0.0,
        finalGrade: !hasAnyEnteredMarks
          ? 'এন্ট্রি বাকি'
          : hasIncomplete
          ? 'অসম্পূর্ণ'
          : allPassed
          ? (gpa >= 5 ? 'A+' : gpa >= 4 ? 'A' : gpa >= 3.5 ? 'A-' : 'B')
          : 'F',
        isPassed: hasAnyEnteredMarks && allPassed && !hasIncomplete,
        hasIncompleteMarks: hasIncomplete,
        hasNoMarks: !hasAnyEnteredMarks,
      };
    });
  }, [activeStudent, availableExams, subjects, childMarks]);

  // Current active exam summary
  const currentExamSummary = useMemo(() => {
    return allExamSummaries.find((s) => s.exam.id === selectedExamId) || allExamSummaries[0] || null;
  }, [allExamSummaries, selectedExamId]);

  // Correction request form
  const [reqType, setReqType] = useState<GuardianCorrectionRequest['requestType']>('address_update');
  const [reqName, setReqName] = useState('');
  const [reqAddress, setReqAddress] = useState('');
  const [reqNewPhone, setReqNewPhone] = useState('');
  const [reqNewStudentId, setReqNewStudentId] = useState('');
  const [reqReason, setReqReason] = useState('');
  const [requestSuccess, setRequestSuccess] = useState(false);

  // Guardian correction requests by current phone
  const myRequests = useMemo(() => {
    if (!activeGuardianPhone) return [];
    return guardianRequests.filter((r) => isMatchingPhoneNumber(r.guardianPhone, activeGuardianPhone));
  }, [guardianRequests, activeGuardianPhone]);

  // Handle Request Submit
  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStudent || !activeGuardianPhone) return;

    const newReq: GuardianCorrectionRequest = {
      id: `req_${Date.now()}`,
      guardianPhone: activeGuardianPhone,
      studentId: activeStudent.id,
      studentName: activeStudent.name,
      requestType: reqType,
      requestedData: {
        guardianName: reqType === 'name_update' ? reqName : undefined,
        address: reqType === 'address_update' ? reqAddress : undefined,
        newPhone: reqType === 'phone_change' ? reqNewPhone : undefined,
        additionalStudentId: reqType === 'link_student' ? reqNewStudentId : undefined,
        reason: reqReason,
      },
      status: 'pending',
      submittedAt: Date.now(),
    };

    await submitGuardianRequestAction(newReq);
    setRequestSuccess(true);
    setReqReason('');
    setReqName('');
    setReqAddress('');
    setReqNewPhone('');
    setReqNewStudentId('');
    setTimeout(() => setRequestSuccess(false), 4000);
  };

  const activeClassName = activeStudent
    ? settings.classes.find((c) => c.id === activeStudent.classId)?.name || activeStudent.classId
    : '';

  // =========================================================================
  // VIEW A: GUARDIAN ISOLATION / SECURE LOGIN PROMPT (If not verified or mismatch)
  // =========================================================================
  if (!activeGuardianPhone || linkedStudents.length === 0) {
    return (
      <div className="max-w-xl mx-auto py-10 px-4 space-y-6">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xl p-6 sm:p-8 text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-800 flex items-center justify-center mx-auto border border-emerald-200 shadow-xs">
            <Lock className="w-8 h-8 text-emerald-700" />
          </div>

          <div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 font-solaiman">
              অভিভাবক অ্যাকাউন্ট যাচাইকরণ
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1.5 font-medium leading-relaxed">
              শিক্ষার্থীর নিরাপত্তা ও গোপনীয়তা রক্ষার্থে শুধুমাত্র আপনার মাদরাসায় নিবন্ধিত মোবাইল নম্বর দিয়ে সন্তানের সংরক্ষিত রেজাল্ট ও ফি তথ্য দেখা যাবে। অন্যের তথ্য দেখার কোনো সুযোগ নেই।
            </p>
          </div>

          {authError && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold text-left flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleVerifyPhone} className="space-y-4 text-left">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                মাদরাসায় নিবন্ধিত অভিভাবকের মোবাইল নম্বর *
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  placeholder="যেমন: 017xxxxxxxx বা 018xxxxxxxx"
                  value={phoneInput}
                  onChange={(e) => {
                    setPhoneInput(e.target.value);
                    if (authError) setAuthError(null);
                  }}
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:border-transparent font-mono"
                />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                ভর্তির সময় যে অভিভাবক বা অভিভাবিকার নম্বর প্রদান করা হয়েছিল তা প্রবেশ করান।
              </p>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-sm transition shadow-md cursor-pointer active:scale-95 flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-5 h-5" />
              <span>যাচাই করে সন্তানে প্রবেশ করুন</span>
            </button>
          </form>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>১০০% সুরক্ষিত অভিভাবক ডাটা আইসোলেশন ও সুরক্ষা</span>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW B: VERIFIED GUARDIAN PORTAL (Strictly displays ONLY verified children)
  // =========================================================================
  return (
    <div className="space-y-3">
      {/* 1. TOP HEADER: UNIFIED EXECUTIVE GUARDIAN BADGE */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="page-heading text-lg sm:text-2xl font-black text-slate-950 tracking-tight font-solaiman shrink-0">
              অভিভাবক ড্যাশবোর্ড
            </h2>
            {activeStudent && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] sm:text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
                <GraduationCap className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  {activeStudent.name} • {activeClassName} • রোল: {toBanglaNumber(activeStudent.roll)}
                </span>
              </span>
            )}
          </div>

          {/* Right: Verified Phone & Logout */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700">
              <Phone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="font-mono text-slate-900 font-bold">{activeGuardianPhone}</span>
            </div>
            <button
              onClick={handleLogoutGuardian}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-bold text-rose-700 transition cursor-pointer"
              title="লগইন স্ক্রিনে ফিরে যান"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>প্রস্থান</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. SIBLING SWITCHER (Only rendered when parent has 2 or more children) */}
      {linkedStudents.length > 1 && (
        <div className="bg-white px-3.5 py-2.5 rounded-2xl border border-slate-200/90 shadow-2xs flex items-center gap-2 overflow-x-auto no-scrollbar">
          <span className="text-xs font-bold text-slate-600 shrink-0">সন্তান নির্বাচন:</span>
          <div className="flex items-center gap-2">
            {linkedStudents.map((child, idx) => {
              const isActive = activeStudent?.id === child.id;
              const cName = settings.classes.find((c) => c.id === child.classId)?.name || child.classId;
              return (
                <button
                  key={child.id}
                  onClick={() => setSelectedChildId(child.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-emerald-800 text-white shadow-xs'
                      : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span>{child.name}</span>
                  <span className={`text-[10.5px] font-normal ${isActive ? 'text-emerald-100' : 'text-slate-500'}`}>
                    ({cName}, রোল {toBanglaNumber(child.roll)})
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. ACTIVE CHILD DASHBOARD & TABS */}
      {activeStudent && (
        <div className="space-y-3">
          {/* Smart, Compact Single-Row Executive Tab Bar */}
          <div className="bg-slate-100/90 p-1 sm:p-1.5 rounded-2xl border border-slate-200/80 flex items-center gap-1 overflow-x-auto no-scrollbar scroll-smooth">
            <button
              onClick={() => setActiveChildTab('overview')}
              className={`flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-xs sm:text-[13px] font-bold cursor-pointer transition shrink-0 whitespace-nowrap ${
                activeChildTab === 'overview'
                  ? 'bg-emerald-800 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>প্রোফাইল সারাংশ</span>
            </button>
            <button
              onClick={() => setActiveChildTab('attendance')}
              className={`flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-xs sm:text-[13px] font-bold cursor-pointer transition shrink-0 whitespace-nowrap ${
                activeChildTab === 'attendance'
                  ? 'bg-emerald-800 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
              }`}
            >
              <CalendarCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>হাজিরা বিবরণী</span>
            </button>
            <button
              onClick={() => setActiveChildTab('fees')}
              className={`flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-xs sm:text-[13px] font-bold cursor-pointer transition shrink-0 whitespace-nowrap ${
                activeChildTab === 'fees'
                  ? 'bg-emerald-800 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
              }`}
            >
              <Receipt className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>বেতন ও বকেয়া শিট</span>
            </button>
            <button
              onClick={() => setActiveChildTab('results')}
              className={`flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-xs sm:text-[13px] font-bold cursor-pointer transition shrink-0 whitespace-nowrap ${
                activeChildTab === 'results'
                  ? 'bg-emerald-800 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
              }`}
            >
              <Award className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>পরীক্ষার ফলাফল</span>
            </button>
            <button
              onClick={() => setActiveChildTab('syllabus')}
              className={`flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-xs sm:text-[13px] font-bold cursor-pointer transition shrink-0 whitespace-nowrap ${
                activeChildTab === 'syllabus'
                  ? 'bg-emerald-800 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>সিলেবাস ও কারিকুলাম</span>
            </button>
            <button
              onClick={() => setActiveChildTab('request')}
              className={`flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-xs sm:text-[13px] font-bold cursor-pointer transition shrink-0 whitespace-nowrap ${
                activeChildTab === 'request'
                  ? 'bg-emerald-800 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
              }`}
            >
              <Send className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>তথ্য সংশোধন আবেদন</span>
            </button>
          </div>

          {/* ========================================================================= */}
          {/* TAB 1: OVERVIEW */}
          {/* ========================================================================= */}
          {activeChildTab === 'overview' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Profile Card */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-800 text-white flex items-center justify-center font-black text-lg">
                    {activeStudent.name.charAt(0)}
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{activeStudent.name}</h3>
                    <p className="text-xs text-slate-500 font-semibold text-emerald-800">
                      রোল: {toBanglaNumber(activeStudent.roll)}
                    </p>
                  </div>
                </div>

                <div className="space-y-2 pt-3 border-t border-slate-100 text-xs">
                  <div className="flex justify-between py-1 border-b border-slate-50">
                    <span className="text-slate-500">শ্রেণি:</span>
                    <span className="font-bold text-slate-800">{activeClassName}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-50">
                    <span className="text-slate-500">রোল নম্বর:</span>
                    <span className="font-bold text-slate-800">{toBanglaNumber(activeStudent.roll)}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-50">
                    <span className="text-slate-500">ভর্তির তারিখ:</span>
                    <span className="font-bold text-slate-800">
                      {formatBanglaDate(activeStudent.admissionDate)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-50">
                    <span className="text-slate-500">পিতার নাম:</span>
                    <span className="font-semibold text-slate-800">{activeStudent.fatherName || '—'}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-50">
                    <span className="text-slate-500">মাতার নাম:</span>
                    <span className="font-semibold text-slate-800">{activeStudent.motherName || '—'}</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-500">ঠিকানা:</span>
                    <span className="font-semibold text-slate-800 text-right">{activeStudent.address || '—'}</span>
                  </div>
                </div>
              </div>

              {/* Attendance Quick Card */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                    <CalendarCheck className="w-4 h-4 text-emerald-800" />
                    চলতি মাসের হাজিরা
                  </h3>
                  <span className="text-xs font-bold text-emerald-800">{toBanglaNumber(attRate)}%</span>
                </div>

                <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-100 text-center">
                  <div className="text-3xl font-black text-emerald-800">{toBanglaNumber(attRate)}%</div>
                  <p className="text-[11px] text-emerald-700 font-semibold mt-1">
                    {attRate >= 75 ? 'উপস্থিতি সন্তোষজনক' : '⚠️ উপস্থিতি ৭৫% এর কম (সতর্কতা)'}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="p-2 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="font-bold text-emerald-700">{toBanglaNumber(attPresent)}</div>
                    <div className="text-[10px] text-slate-500">উপস্থিত</div>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="font-bold text-amber-700">{toBanglaNumber(attLate)}</div>
                    <div className="text-[10px] text-slate-500">দেরি/ছুটি</div>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="font-bold text-rose-700">{toBanglaNumber(attAbsent)}</div>
                    <div className="text-[10px] text-slate-500">অনুপস্থিত</div>
                  </div>
                </div>
              </div>

              {/* Fee Quick Card */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-emerald-800" />
                    বাৎসরিক ফি খতিয়ান
                  </h3>
                  <span className="text-xs font-bold text-slate-600">
                    মাসিক: {formatCurrency(activeStudent.monthlyFee)}
                  </span>
                </div>

                <div
                  className={`p-4 rounded-xl border text-center ${
                    annualTotalDue > 0 ? 'bg-amber-50/60 border-amber-200' : 'bg-emerald-50/60 border-emerald-200'
                  }`}
                >
                  <div className={`text-2xl font-black ${annualTotalDue > 0 ? 'text-amber-800' : 'text-emerald-800'}`}>
                    {annualTotalDue > 0 ? formatCurrency(annualTotalDue) : 'বকেয়া নেই'}
                  </div>
                  <p className="text-[11px] text-slate-600 font-semibold mt-1">
                    {annualTotalDue > 0
                      ? `${toBanglaNumber(dueMonthsCount)} মাসের বকেয়া ফি অপরিশোধিত`
                      : 'সকল বকেয়া পরিশোধিত'}
                  </p>
                </div>

                <div className="text-xs space-y-1.5 pt-1">
                  <div className="flex justify-between text-slate-600">
                    <span>মোট পরিশোধিত:</span>
                    <span className="font-bold text-emerald-700">{formatCurrency(annualTotalPaid)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>পরিশোধিত মাস:</span>
                    <span className="font-bold text-slate-800">{toBanglaNumber(paidMonthsCount)} টি মাস</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 2: ATTENDANCE */}
          {/* ========================================================================= */}
          {activeChildTab === 'attendance' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-5 space-y-4">
              {/* Header Title & Rate */}
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight">
                  চলতি মাসের দৈনিক উপস্থিতি
                </h3>

                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 shrink-0 shadow-2xs">
                  <span>উপস্থিতির হার:</span>
                  <span className="text-emerald-900 font-black text-xs sm:text-sm font-solaiman">{toBanglaNumber(attRate)}%</span>
                </div>
              </div>

              {/* Quick Summary Chips */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between">
                  <span className="text-slate-500 font-medium">মোট সেশন:</span>
                  <span className="font-bold text-slate-800 font-mono text-sm">{toBanglaNumber(attTotal)}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/60 flex items-center justify-between">
                  <span className="text-emerald-700 font-medium">উপস্থিত:</span>
                  <span className="font-bold text-emerald-800 font-mono text-sm">{toBanglaNumber(attPresent)}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/60 flex items-center justify-between">
                  <span className="text-amber-700 font-medium">দেরি / ছুটি:</span>
                  <span className="font-bold text-amber-800 font-mono text-sm">{toBanglaNumber(attLate + attLeave)}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-rose-50/70 border border-rose-200/60 flex items-center justify-between">
                  <span className="text-rose-700 font-medium">অনুপস্থিত:</span>
                  <span className="font-bold text-rose-800 font-mono text-sm">{toBanglaNumber(attAbsent)}</span>
                </div>
              </div>

              {/* Attendance Table: Separate সকাল and বিকাল columns */}
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50/90 border-b border-slate-200 text-slate-700 font-bold text-[11px]">
                    <tr>
                      <th className="px-3.5 py-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>তারিখ</span>
                        </div>
                      </th>
                      <th className="px-3.5 py-2.5 text-center whitespace-nowrap">
                        <div className="inline-flex items-center justify-center gap-1 text-amber-800 font-black">
                          <Sun className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          <span>সকাল</span>
                        </div>
                      </th>
                      <th className="px-3.5 py-2.5 text-center whitespace-nowrap">
                        <div className="inline-flex items-center justify-center gap-1 text-indigo-800 font-black">
                          <Sunset className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                          <span>বিকাল</span>
                        </div>
                      </th>
                      <th className="px-3.5 py-2.5 whitespace-nowrap text-slate-600">মন্তব্য</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {groupedDailyAttendance.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-slate-400">
                          এই মাসে কোনো রেকর্ড পাওয়া যায়নি
                        </td>
                      </tr>
                    ) : (
                      groupedDailyAttendance.map((row) => {
                        const { dateText, dayText, isFriday } = formatShortBanglaDateWithDay(row.date);
                        return (
                          <tr
                            key={row.date}
                            className={`transition-colors hover:bg-slate-50/80 ${
                              isFriday ? 'bg-amber-50/20' : ''
                            }`}
                          >
                            <td className="px-3.5 py-2.5 whitespace-nowrap font-medium">
                              <span className="font-bold text-slate-900">{dateText}</span>
                              {dayText && (
                                <span
                                  className={`ml-1 text-[11px] font-semibold ${
                                    isFriday ? 'text-amber-700 font-bold' : 'text-slate-500'
                                  }`}
                                >
                                  ({dayText})
                                </span>
                              )}
                            </td>
                            <td className="px-3.5 py-2.5 text-center whitespace-nowrap">
                              {renderAttendanceBadge(row.morning)}
                            </td>
                            <td className="px-3.5 py-2.5 text-center whitespace-nowrap">
                              {renderAttendanceBadge(row.afternoon)}
                            </td>
                            <td
                              className="px-3.5 py-2.5 text-xs text-slate-600 max-w-[220px] truncate"
                              title={row.remarks || ''}
                            >
                              {row.remarks || '—'}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 3: FEES (FULL 12-MONTH ANNUAL FEE SHEET) */}
          {/* ========================================================================= */}
          {activeChildTab === 'fees' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-6">
              {/* Header with Title and Print/Download Button */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Receipt className="w-5 h-5 text-emerald-800" />
                    <span>সারা বছরের বেতন ও বকেয়া শিট ({activeStudent.name})</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    শিক্ষাবর্ষ {getRunningAcademicYear(settings.academicYear || '২০২৬')} এর ১২ মাসের সম্পূর্ণ ফি আদায় ও বকেয়া খতিয়ান
                  </p>
                </div>

                <button
                  onClick={() => setIsAnnualStatementOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs transition shadow-sm cursor-pointer active:scale-95 shrink-0"
                >
                  <Printer className="w-4 h-4" />
                  <span>বাৎসরিক ফি শিট প্রিন্ট ও ডাউনলোড (PDF)</span>
                </button>
              </div>

              {/* Annual Summary KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-center">
                  <span className="text-[11px] text-slate-500 block font-semibold">বাৎসরিক মোট ফি</span>
                  <span className="text-base sm:text-lg font-black text-slate-800 whitespace-nowrap">
                    {formatCurrency(annualTotalExpected)}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80 text-center">
                  <span className="text-[11px] text-emerald-700 block font-semibold">মোট পরিশোধিত</span>
                  <span className="text-base sm:text-lg font-black text-emerald-800 whitespace-nowrap">
                    {formatCurrency(annualTotalPaid)}
                  </span>
                </div>
                <div
                  className={`p-3 rounded-xl border text-center ${
                    annualTotalDue > 0
                      ? 'bg-rose-50/70 border-rose-200/80 text-rose-800'
                      : 'bg-emerald-50/70 border-emerald-200/80 text-emerald-800'
                  }`}
                >
                  <span className="text-[11px] block font-semibold">মোট বকেয়া</span>
                  <span className="text-base sm:text-lg font-black whitespace-nowrap">
                    {annualTotalDue > 0 ? formatCurrency(annualTotalDue) : 'বকেয়া নেই'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200/80 text-center">
                  <span className="text-[11px] text-blue-700 block font-semibold">পরিশোধের অবস্থা</span>
                  <span className="text-xs sm:text-sm font-black text-blue-900 whitespace-nowrap">
                    {toBanglaNumber(paidMonthsCount)} মাস পরিশোধ / {toBanglaNumber(dueMonthsCount)} মাস বাকি
                  </span>
                </div>
              </div>

              {/* 12 Months Ledger Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50/90 border-b border-slate-200 text-slate-700 font-bold text-[11px]">
                    <tr>
                      <th className="px-3.5 py-2.5 whitespace-nowrap">মাস</th>
                      <th className="px-3.5 py-2.5 text-right whitespace-nowrap">ধার্য ফি</th>
                      <th className="px-3.5 py-2.5 text-right whitespace-nowrap">পরিশোধ</th>
                      <th className="px-3.5 py-2.5 text-right whitespace-nowrap">বকেয়া</th>
                      <th className="px-3.5 py-2.5 text-center whitespace-nowrap">অবস্থা</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-solaiman bg-white">
                    {annualMonthlyFeeRows.map((row) => {
                      const isPaid = row.status === 'paid';
                      const isPartial = row.status === 'partial';
                      const isDue = row.status === 'due';
                      const isUpcoming = row.status === 'upcoming';

                      return (
                        <tr
                          key={row.monthName}
                          className={`transition-colors hover:bg-slate-50/80 ${
                            isDue ? 'bg-rose-50/25' : isPaid ? 'bg-white' : ''
                          }`}
                        >
                          <td className="px-3.5 py-2.5 font-bold text-slate-900 whitespace-nowrap">
                            {row.monthName}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-semibold text-slate-700 whitespace-nowrap">
                            {formatCurrency(row.expectedFee)}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-black text-emerald-800 whitespace-nowrap">
                            {row.paidAmount > 0 ? (
                              <div>
                                <span>{formatCurrency(row.paidAmount)}</span>
                                {row.discount > 0 && (
                                  <span className="block text-[10px] text-slate-500 font-normal">
                                    (ছাড়: {formatCurrency(row.discount)})
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-300 font-bold select-none">—</span>
                            )}
                          </td>
                          <td
                            className={`px-3.5 py-2.5 text-right font-black whitespace-nowrap ${
                              row.dueAmount > 0 && isDue
                                ? 'text-rose-700'
                                : row.dueAmount > 0 && isPartial
                                ? 'text-amber-700'
                                : 'text-slate-400'
                            }`}
                          >
                            {row.dueAmount > 0 ? (
                              formatCurrency(row.dueAmount)
                            ) : (
                              <span className="text-slate-300 font-bold select-none">—</span>
                            )}
                          </td>
                          <td className="px-3.5 py-2.5 text-center whitespace-nowrap">
                            {isPaid && row.transaction ? (
                              <button
                                type="button"
                                onClick={() => setSelectedReceiptForPrint(row.transaction!)}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 hover:bg-emerald-200 text-emerald-800 transition cursor-pointer shadow-2xs"
                                title="ক্লিক করে প্রিন্টযোগ্য রশিদ দেখুন"
                              >
                                <Check className="w-3 h-3 text-emerald-700" />
                                <span>পরিশোধিত</span>
                              </button>
                            ) : isPaid ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                পরিশোধিত
                              </span>
                            ) : isPartial && row.transaction ? (
                              <button
                                type="button"
                                onClick={() => setSelectedReceiptForPrint(row.transaction!)}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 hover:bg-amber-200 text-amber-800 transition cursor-pointer shadow-2xs"
                                title="ক্লিক করে প্রিন্টযোগ্য রশিদ দেখুন"
                              >
                                <span>আংশিক</span>
                              </button>
                            ) : isPartial ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                                আংশিক
                              </span>
                            ) : isDue ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                                বকেয়া
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                                আসন্ন
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="bg-slate-50 font-black text-slate-900 border-t border-slate-200 text-xs">
                    <tr>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">সর্বমোট</td>
                      <td className="px-3.5 py-2.5 text-right whitespace-nowrap">{formatCurrency(annualTotalExpected)}</td>
                      <td className="px-3.5 py-2.5 text-right text-emerald-800 whitespace-nowrap">{formatCurrency(annualTotalPaid)}</td>
                      <td className="px-3.5 py-2.5 text-right text-rose-700 whitespace-nowrap">{formatCurrency(annualTotalDue)}</td>
                      <td className="px-3.5 py-2.5 text-center whitespace-nowrap">
                        {annualTotalDue === 0 ? (
                          <span className="text-emerald-700 font-bold">✓ সকল পরিশোধিত</span>
                        ) : (
                          <span className="text-rose-700 font-bold">
                            বকেয়া: {formatCurrency(annualTotalDue)}
                          </span>
                        )}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 4: PUBLISHED EXAM RESULTS (ALL EXAMS WITH MARKSHEETS) */}
          {/* ========================================================================= */}
          {activeChildTab === 'results' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-5">
              {/* Exam Tabs Selector */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Award className="w-5 h-5 text-emerald-800" />
                    <span>সকল পরীক্ষার ফলাফল ও মার্কশিট ({activeStudent.name})</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    মাদ্রাসা কর্তৃপক্ষ কর্তৃক চূড়ান্ত অনুমোদিত ও প্রকাশিত পরীক্ষার ফলাফল ও গ্রেড শিট
                  </p>
                </div>

                {/* Exam selector dropdown */}
                <div className="w-full sm:w-80">
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    পরীক্ষা নির্বাচন করুন:
                  </label>
                  <select
                    value={selectedExamId}
                    onChange={(e) => setSelectedExamId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-white focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:border-emerald-700 font-bold text-xs sm:text-sm text-slate-900 cursor-pointer transition shadow-2xs"
                  >
                    {availableExams.map((ex) => {
                      const summary = allExamSummaries.find((s) => s.exam.id === ex.id);
                      const hasMarks = summary && !summary.hasNoMarks;
                      return (
                        <option key={ex.id} value={ex.id}>
                          {ex.name} {hasMarks ? ' (✓ নম্বর এন্ট্রি সম্পন্ন)' : ' (এন্ট্রি বাকি)'}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              {/* Selected Exam Display */}
              {currentExamSummary ? (
                <div className="space-y-5">
                  {/* Exam Card Summary */}
                  <div className="bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-800 rounded-2xl p-5 text-white shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                        <span>{currentExamSummary.hasNoMarks ? 'পরীক্ষার ফলাফল স্থিতি' : 'অনুমোদিত ও প্রকাশিত ফলাফল'}</span>
                      </div>
                      <h4 className="text-xl font-black text-white font-solaiman">
                        {currentExamSummary.exam.name}
                      </h4>
                      <p className="text-xs text-emerald-100">
                        শিক্ষাবর্ষ: {getRunningAcademicYear(currentExamSummary.exam.academicYear)} | শ্রেণি: {activeClassName} | রোল: {toBanglaNumber(activeStudent.roll)}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-center bg-white/15 backdrop-blur-xs px-4 py-2.5 rounded-xl border border-white/20">
                        <span className="text-[10px] text-emerald-200 block uppercase font-bold">ফলাফল</span>
                        <span
                          className={`text-base font-black ${
                            currentExamSummary.hasNoMarks
                              ? 'text-amber-200'
                              : currentExamSummary.isPassed
                              ? 'text-amber-300'
                              : 'text-rose-300'
                          }`}
                        >
                          {currentExamSummary.hasNoMarks
                            ? 'এন্ট্রি বাকি'
                            : currentExamSummary.isPassed
                            ? 'উত্তীর্ণ'
                            : 'অনুত্তীর্ণ'}
                        </span>
                      </div>

                      <div className="text-center bg-white/15 backdrop-blur-xs px-4 py-2.5 rounded-xl border border-white/20">
                        <span className="text-[10px] text-emerald-200 block uppercase font-bold">প্রাপ্ত গ্রেড</span>
                        <span className="text-base font-black text-white">
                          {currentExamSummary.hasNoMarks ? '—' : currentExamSummary.finalGrade}
                        </span>
                      </div>

                      <div className="text-center bg-white/15 backdrop-blur-xs px-4 py-2.5 rounded-xl border border-white/20">
                        <span className="text-[10px] text-emerald-200 block uppercase font-bold">জিপিএ</span>
                        <span className="text-base font-black text-white">
                          {currentExamSummary.hasNoMarks ? '—' : toBanglaNumber(currentExamSummary.gpa.toFixed(2))}
                        </span>
                      </div>
                    </div>
                  </div>

                  {currentExamSummary.hasNoMarks ? (
                    <div className="p-8 rounded-2xl bg-amber-50/70 border border-amber-200 text-center space-y-2.5">
                      <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
                        <AlertCircle className="w-6 h-6" />
                      </div>
                      <h4 className="text-sm font-bold text-amber-900 font-solaiman">
                        {currentExamSummary.exam.name}-এর কোনো বিষয়ের নম্বর এখনও এন্ট্রি করা হয়নি
                      </h4>
                      <p className="text-xs text-amber-700 max-w-md mx-auto leading-relaxed">
                        শিক্ষক বা মাদ্রাসা কর্তৃপক্ষ কর্তৃক এই পরীক্ষার নম্বর এখনও এন্ট্রি করা হয়নি বা ফলাফল প্রক্রিয়াকরণাধীন রয়েছে। নম্বর এন্ট্রি সম্পন্ন হলে এখানে বিষয়ভিত্তিক বিস্তারিত নম্বর ও পূর্ণাঙ্গ মার্কশিট দেখতে পাবেন।
                      </p>
                    </div>
                  ) : (
                    <>
                      {/* Detailed Subject Marks Table */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <h5 className="text-xs font-bold text-slate-800">বিষয়ভিত্তিক প্রাপ্ত নম্বর ও গ্রেড:</h5>
                          <span className="text-[11px] text-slate-500">
                            মোট বিষয়: {toBanglaNumber(currentExamSummary.subjectResults.length)} টি
                          </span>
                        </div>

                        <div className="overflow-x-auto rounded-xl border border-slate-200">
                          <table className="w-full text-left text-xs text-slate-700">
                            <thead className="bg-slate-100 text-slate-600 font-bold uppercase text-[10px]">
                              <tr>
                                <th className="px-3.5 py-2.5 text-center w-12">ক্র.</th>
                                <th className="px-3.5 py-2.5">বিষয়ের নাম</th>
                                <th className="px-3.5 py-2.5 text-center">পূর্ণমান</th>
                                <th className="px-3.5 py-2.5 text-center">পাস নম্বর</th>
                                <th className="px-3.5 py-2.5 text-center">প্রাপ্ত নম্বর</th>
                                <th className="px-3.5 py-2.5 text-center">গ্রেড পয়েন্ট</th>
                                <th className="px-3.5 py-2.5 text-center">লেটার গ্রেড</th>
                                <th className="px-3.5 py-2.5 text-center">ফলাফল</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 font-solaiman">
                              {currentExamSummary.subjectResults.map((sr, sIdx) => {
                                return (
                                  <tr key={sr.subject.id} className="hover:bg-slate-50">
                                    <td className="px-3.5 py-2.5 text-center text-slate-500">
                                      {toBanglaNumber(sIdx + 1)}
                                    </td>
                                    <td className="px-3.5 py-2.5 font-bold text-slate-900">
                                      {sr.subject.name}
                                    </td>
                                    <td className="px-3.5 py-2.5 text-center font-semibold text-slate-600">
                                      {toBanglaNumber(sr.subject.fullMarks)}
                                    </td>
                                    <td className="px-3.5 py-2.5 text-center text-slate-500">
                                      {toBanglaNumber(sr.subject.passMarks)}
                                    </td>
                                    <td className="px-3.5 py-2.5 text-center font-black text-emerald-800">
                                      {sr.isAbsent ? (
                                        <span className="text-rose-600 font-bold">অনুপস্থিত</span>
                                      ) : sr.marksObtained !== null ? (
                                        toBanglaNumber(sr.marksObtained)
                                      ) : (
                                        <span className="text-amber-600">অসম্পূর্ণ</span>
                                      )}
                                    </td>
                                    <td className="px-3.5 py-2.5 text-center font-bold text-slate-800">
                                      {sr.isPending ? '—' : toBanglaNumber(sr.gradePoint.toFixed(1))}
                                    </td>
                                    <td className="px-3.5 py-2.5 text-center font-black text-slate-800">
                                      {sr.grade}
                                    </td>
                                    <td className="px-3.5 py-2.5 text-center">
                                      <span
                                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                          sr.isPassed
                                            ? 'bg-emerald-100 text-emerald-800'
                                            : 'bg-rose-100 text-rose-800'
                                        }`}
                                      >
                                        {sr.isPassed ? 'পাস' : 'ফেল'}
                                      </span>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                            <tfoot className="bg-slate-100 font-bold text-slate-900 border-t border-slate-200">
                              <tr>
                                <td colSpan={2} className="px-3.5 py-2.5">
                                  সর্বমোট প্রাপ্ত নম্বর ও শতকরা:
                                </td>
                                <td className="px-3.5 py-2.5 text-center">
                                  {toBanglaNumber(currentExamSummary.totalFullMarks)}
                                </td>
                                <td className="px-3.5 py-2.5 text-center">—</td>
                                <td className="px-3.5 py-2.5 text-center font-black text-emerald-800">
                                  {toBanglaNumber(currentExamSummary.totalMarks)}
                                </td>
                                <td className="px-3.5 py-2.5 text-center font-black">
                                  GPA: {toBanglaNumber(currentExamSummary.gpa.toFixed(2))}
                                </td>
                                <td className="px-3.5 py-2.5 text-center font-black">
                                  {currentExamSummary.finalGrade}
                                </td>
                                <td className="px-3.5 py-2.5 text-center font-bold">
                                  {toBanglaNumber(currentExamSummary.percentage)}%
                                </td>
                              </tr>
                            </tfoot>
                          </table>
                        </div>
                      </div>

                      {/* Marksheet Full PDF View and Print Button */}
                      <div className="pt-2">
                        <button
                          onClick={() => setSelectedSummaryForMarksheet(currentExamSummary)}
                          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-sm transition cursor-pointer shadow-md active:scale-98"
                        >
                          <Printer className="w-5 h-5" />
                          <span>{currentExamSummary.exam.name} এর পূর্ণাঙ্গ মার্কশিট দেখুন ও ডাউনলোড / প্রিন্ট করুন</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <div className="py-12 text-center text-slate-400 text-xs space-y-2">
                  <Award className="w-8 h-8 text-slate-300 mx-auto" />
                  <p>পরীক্ষার ফলাফল প্রক্রিয়াধীন রয়েছে।</p>
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 4.5: CLASS SYLLABUS & CURRICULUM (STRICT READ-ONLY FOR GUARDIANS) */}
          {/* ========================================================================= */}
          {activeChildTab === 'syllabus' && (
            <div className="space-y-4">
              {/* Main Container */}
              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-5 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                      <BookOpen className="w-5 h-5 text-emerald-800" />
                      <span>{activeStudent.name} ({activeClassName}) এর পাঠ্যসূচি ও নম্বর বণ্টন</span>
                    </h3>
                  </div>

                  <button
                    onClick={() => setIsSyllabusPrintOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs sm:text-sm transition cursor-pointer shadow-xs shrink-0 self-stretch sm:self-auto justify-center"
                  >
                    <Printer className="w-4 h-4" />
                    <span>সিলেবাস প্রিন্ট ও PDF</span>
                  </button>
                </div>

                {/* Exam Dropdown for Syllabus (Strict Canonical Order: 1st Term, 2nd Term / Half-Yearly, Annual) */}
                <div className="w-full sm:w-80">
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    পরীক্ষা নির্বাচন করুন:
                  </label>
                  <select
                    value={guardianSyllabusExamId}
                    onChange={(e) => setGuardianSyllabusExamId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-white focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:border-emerald-700 font-bold text-xs sm:text-sm text-slate-900 cursor-pointer transition shadow-2xs"
                  >
                    {[
                      { id: 'exam_term_1', name: '১ম সাময়িক পরীক্ষা' },
                      { id: 'exam_term_2', name: '২য় সাময়িক / অর্ধবার্ষিক পরীক্ষা' },
                      { id: 'exam_annual', name: 'বার্ষিক পরীক্ষা' },
                    ].map((ex) => {
                      const countForExam = guardianSyllabusList.filter(
                        (s) =>
                          (s.classId === activeStudent.classId ||
                            (activeClassName && s.classId === activeClassName) ||
                            (activeStudent.classId === 'class_three' && s.classId === 'class_three') ||
                            (activeStudent.classId === 'class_two' && s.classId === 'class_two') ||
                            (activeStudent.classId === 'class_one' && s.classId === 'class_one') ||
                            (activeStudent.classId === 'nurani_shishu' && s.classId === 'nurani_shishu')) &&
                          s.examId === ex.id
                      ).length;

                      return (
                        <option key={ex.id} value={ex.id}>
                          {ex.name} {countForExam > 0 ? ` (${toBanglaNumber(countForExam)}টি বিষয়)` : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {/* Syllabus items for this class and exam */}
                {(() => {
                  // Robust class matching helper
                  const isMatchClass = (sylClass: string, stdClass: string, cName?: string) => {
                    if (!sylClass) return false;
                    if (sylClass === stdClass) return true;
                    if (cName && (sylClass === cName || sylClass.trim().toLowerCase() === cName.trim().toLowerCase())) return true;
                    const groups = [
                      ['nurani_shishu', 'নার্সারী / শিশু শ্রেণি', 'শিশু শ্রেণি', 'নার্সারি', 'shishu', 'শিশু'],
                      ['class_one', '১ম শ্রেণি', '১ম', 'class_1', 'one'],
                      ['class_two', '২য় শ্রেণি', '২য় শ্রেণি', '২য়', 'class_2', 'two'],
                      ['class_three', '৩য় শ্রেণি', '৩য় শ্রেণি', '৩য়', 'class_3', 'three'],
                      ['class_four', '৪র্থ শ্রেণি', '৪র্থ', 'class_4', 'four'],
                      ['class_five', '৫ম শ্রেণি', '৫ম', 'class_5', 'five'],
                    ];
                    for (const group of groups) {
                      const inSyl = group.some((g) => g.toLowerCase() === sylClass.toLowerCase());
                      const inStd = group.some(
                        (g) =>
                          g.toLowerCase() === stdClass.toLowerCase() ||
                          (cName && g.toLowerCase() === cName.toLowerCase())
                      );
                      if (inSyl && inStd) return true;
                    }
                    return false;
                  };

                  const filtered = guardianSyllabusList.filter(
                    (s) =>
                      isMatchClass(s.classId, activeStudent.classId, activeClassName) &&
                      s.examId === guardianSyllabusExamId
                  );

                  if (filtered.length === 0) {
                    return (
                      <div className="py-12 px-4 text-center text-slate-500 text-xs sm:text-sm border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/50 space-y-2">
                        <BookOpen className="w-8 h-8 text-slate-400 mx-auto stroke-1" />
                        <p className="font-bold text-slate-700">
                          এই পরীক্ষার জন্য এখনো কোনো পাঠ্যসূচি বা সিলেবাস যোগ করা হয়নি।
                        </p>
                        <p className="text-slate-400 text-xs">
                          মাদরাসা কর্তৃপক্ষ বা শ্রেণি শিক্ষক সিলেবাস প্রস্তুত করলে এখানে স্বয়ংক্রিয়ভাবে প্রদর্শিত হবে।
                        </p>
                      </div>
                    );
                  }

                  return (
                    <div className="space-y-4">
                      {filtered.map((item, idx) => (
                        <div
                          key={item.id || idx}
                          className="p-4 sm:p-5 rounded-2xl border border-slate-200/90 bg-white hover:border-emerald-300 transition shadow-2xs space-y-4"
                        >
                          {/* Subject Header */}
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                            <div className="flex items-center gap-2.5">
                              <span className="w-7 h-7 rounded-lg bg-emerald-800 text-white font-black flex items-center justify-center text-xs shadow-2xs">
                                {toBanglaNumber(idx + 1)}
                              </span>
                              <div>
                                <h4 className="text-base font-black text-slate-900">{item.subjectName}</h4>
                                {item.bookName && (
                                  <span className="text-[11.5px] text-slate-600 font-medium">
                                    পাঠ্যবই: <strong className="text-slate-800">{item.bookName}</strong>
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-emerald-900 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 text-xs">
                                পূর্ণমান: {toBanglaNumber(item.marksDistribution?.totalMarks || 100)} নম্বর
                              </span>
                              <span className="font-bold text-amber-900 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200 text-xs">
                                পাস: {toBanglaNumber(item.marksDistribution?.passMarks || 33)}
                              </span>
                            </div>
                          </div>

                          {/* 2-Column Responsive Body */}
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                            {/* Column 1: Coverage & Topics */}
                            <div className="space-y-3">
                              {/* Coverage Card */}
                              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/90 space-y-1">
                                <div className="flex items-center gap-1.5 text-slate-800 font-bold text-xs">
                                  <BookOpen className="w-3.5 h-3.5 text-emerald-800" />
                                  <span>পরীক্ষার পাঠ্যসীমা:</span>
                                </div>
                                <p className="text-slate-900 font-bold text-xs sm:text-sm pl-5">
                                  {item.syllabusCoverage}
                                </p>
                              </div>

                              {/* Topics List */}
                              {item.topics && item.topics.length > 0 && (
                                <div className="bg-slate-50/80 p-3 rounded-xl border border-slate-200/80 space-y-1.5">
                                  <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                                    মূল আলোচ্য বিষয়বস্তু ও অধ্যায় নির্দেশিকা:
                                  </span>
                                  <ul className="space-y-1.5 text-slate-700 text-xs">
                                    {item.topics.map((t, tIdx) => (
                                      <li key={tIdx} className="flex items-start gap-2">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 mt-1.5 shrink-0"></span>
                                        <span className="leading-relaxed">{t}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>

                            {/* Column 2: Question Pattern Table & Marks Breakdown */}
                            <div className="space-y-3">
                              {/* Question Patterns Table */}
                              <div className="border border-slate-200/90 rounded-xl overflow-hidden bg-white shadow-2xs">
                                <div className="bg-slate-100 px-3 py-2 font-bold text-slate-800 text-xs border-b border-slate-200 flex items-center justify-between">
                                  <span>কী কী ধরণের প্রশ্ন আসবে ও প্রশ্নের কাঠামো</span>
                                  <span className="text-[11px] text-slate-500 font-normal">প্রশ্নের ধরণ ও নম্বর</span>
                                </div>
                                <div className="divide-y divide-slate-100 text-xs">
                                  {item.questionPatterns && item.questionPatterns.length > 0 ? (
                                    item.questionPatterns.map((qp, qIdx) => (
                                      <div
                                        key={qIdx}
                                        className="flex items-center justify-between py-2 px-3 hover:bg-slate-50 transition"
                                      >
                                        <div className="flex items-center gap-1.5">
                                          <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                                          <span className="font-semibold text-slate-800">{qp.type}</span>
                                          {qp.count && (
                                            <span className="text-[11px] text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded font-normal">
                                              {qp.count}
                                            </span>
                                          )}
                                        </div>
                                        <span className="font-black text-emerald-900 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 text-xs">
                                          {toBanglaNumber(qp.marks)} নম্বর
                                        </span>
                                      </div>
                                    ))
                                  ) : (
                                    <div className="py-2.5 px-3 text-slate-400 text-xs">
                                      সাধারণ লিখিত পরীক্ষা (১০০ নম্বর)
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Marks Distribution Pills */}
                              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/90 text-xs space-y-1.5">
                                <span className="text-[11px] font-bold text-slate-600 block">
                                  বিষয়ভিত্তিক নম্বর বিভাজন কাঠামো:
                                </span>
                                <div className="grid grid-cols-3 gap-2 text-center">
                                  <div className="bg-white p-1.5 rounded-lg border border-slate-200">
                                    <span className="text-[10px] text-slate-500 block">লিখিত পরীক্ষা</span>
                                    <strong className="text-slate-900 text-xs">
                                      {toBanglaNumber(item.marksDistribution?.written || 0)}
                                    </strong>
                                  </div>
                                  <div className="bg-white p-1.5 rounded-lg border border-slate-200">
                                    <span className="text-[10px] text-slate-500 block">মৌখিক পরীক্ষা</span>
                                    <strong className="text-slate-900 text-xs">
                                      {toBanglaNumber(item.marksDistribution?.oral || 0)}
                                    </strong>
                                  </div>
                                  <div className="bg-white p-1.5 rounded-lg border border-slate-200">
                                    <span className="text-[10px] text-slate-500 block">ক্লাস টেস্ট/কাজ</span>
                                    <strong className="text-slate-900 text-xs">
                                      {toBanglaNumber(item.marksDistribution?.practicalOrAssignment || 0)}
                                    </strong>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Special Instructions (if any) */}
                          {item.specialInstructions && (
                            <div className="text-xs text-amber-950 bg-amber-50/90 p-3 rounded-xl border border-amber-200/90 flex items-start gap-2">
                              <span className="font-black text-amber-800 shrink-0">💡 শিক্ষকের বিশেষ নির্দেশনা:</span>
                              <span className="font-medium leading-relaxed">{item.specialInstructions}</span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 5: CORRECTION REQUESTS */}
          {/* ========================================================================= */}
          {activeChildTab === 'request' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Request Form */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
                <div className="border-b border-slate-100 pb-3">
                  <h3 className="text-sm font-bold text-slate-800">সংশোধন বা সংযোজনের আবেদন জমা দিন</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    অভিভাবক সরাসরি মূল ডাটাবেজ পরিবর্তন করতে পারবেন না। আপনার আবেদন মাদ্রাসা কর্তৃপক্ষ যাচাই করে অনুমোদন করবেন।
                  </p>
                </div>

                {requestSuccess && (
                  <div className="p-3 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>আপনার আবেদনটি সফলভাবে জমা হয়েছে। অ্যাডমিন শীঘ্রই যাচাই করবেন।</span>
                  </div>
                )}

                <form onSubmit={handleRequestSubmit} className="space-y-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">আবেদনের ধরন *</label>
                    <select
                      value={reqType}
                      onChange={(e) => setReqType(e.target.value as any)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                    >
                      <option value="address_update">বর্তমান ঠিকানা সংশোধন</option>
                      <option value="name_update">পিতা/মাতার নামের বানান সংশোধন</option>
                      <option value="phone_change">মোবাইল নম্বর পরিবর্তন (ভেরিফিকেশন প্রয়োজন)</option>
                      <option value="link_student">অন্য সন্তান অ্যাকাউন্ট যুক্ত করার আবেদন</option>
                    </select>
                  </div>

                  {reqType === 'address_update' && (
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">সঠিক ঠিকানা *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. বাড়ি নং ১৫, রোড ০৪, মিরপুর..."
                        value={reqAddress}
                        onChange={(e) => setReqAddress(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                    </div>
                  )}

                  {reqType === 'name_update' && (
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">সঠিক নাম *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. মোহাম্মদ রফিকুল ইসলাম"
                        value={reqName}
                        onChange={(e) => setReqName(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                    </div>
                  )}

                  {reqType === 'phone_change' && (
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">নতুন মোবাইল নম্বর *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. ০১৮১২-৩৪৫৬৭৮"
                        value={reqNewPhone}
                        onChange={(e) => setReqNewPhone(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                      />
                    </div>
                  )}

                  {reqType === 'link_student' && (
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">অন্য সন্তানের শ্রেণি ও রোল নং *</label>
                      <input
                        type="text"
                        required
                        placeholder="যেমন: নূরানী ১ম জামাত, রোল ২"
                        value={reqNewStudentId}
                        onChange={(e) => setReqNewStudentId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 font-medium"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">আবেদনের কারণ বা বিবরণ</label>
                    <textarea
                      rows={3}
                      placeholder="বিস্তারিত লিখুন..."
                      value={reqReason}
                      onChange={(e) => setReqReason(e.target.value)}
                      className="w-full p-3 rounded-xl border border-slate-300"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold transition cursor-pointer shadow-xs"
                  >
                    আবেদন দাখিল করুন
                  </button>
                </form>
              </div>

              {/* Status of Past Requests */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
                <h3 className="text-sm font-bold text-slate-800">পূর্বে দাখিলকৃত আবেদনের অবস্থা</h3>
                <div className="space-y-3">
                  {myRequests.length === 0 ? (
                    <div className="py-8 text-center text-slate-400 text-xs">
                      এখনো কোনো আবেদন দাখিল করা হয়নি।
                    </div>
                  ) : (
                    myRequests.map((req) => (
                      <div
                        key={req.id}
                        className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-800">
                            {req.requestType === 'address_update'
                              ? 'ঠিকানা সংশোধন'
                              : req.requestType === 'name_update'
                              ? 'নাম সংশোধন'
                              : req.requestType === 'phone_change'
                              ? 'ফোন পরিবর্তন'
                              : 'সন্তান সংযোজন'}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              req.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-800'
                                : req.status === 'rejected'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {req.status === 'approved'
                              ? 'অনুমোদিত'
                              : req.status === 'rejected'
                              ? 'বাতিল'
                              : 'অপেক্ষমাণ'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          তারিখ: {formatBanglaDate(new Date(req.submittedAt).toISOString().slice(0, 10))}
                        </p>
                        {req.adminNotes && (
                          <p className="text-[11px] text-slate-600 bg-white p-2 rounded-lg border border-slate-100 mt-1">
                            <strong>অ্যাডমিন নোট:</strong> {req.adminNotes}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Printable Marksheet Modal */}
      {selectedSummaryForMarksheet && (
        <PrintableMarksheet
          summary={selectedSummaryForMarksheet}
          settings={settings}
          onClose={() => setSelectedSummaryForMarksheet(null)}
        />
      )}

      {/* Printable Single Month Money Receipt Modal */}
      {selectedReceiptForPrint && (
        <PrintableReceipt
          transaction={selectedReceiptForPrint}
          settings={settings}
          onClose={() => setSelectedReceiptForPrint(null)}
        />
      )}

      {/* Printable 12-Month Annual Fee Statement Modal */}
      {isAnnualStatementOpen && activeStudent && (
        <PrintableAnnualFeeStatement
          student={activeStudent}
          settings={settings}
          monthlyRows={annualMonthlyFeeRows}
          totalExpected={annualTotalExpected}
          totalPaid={annualTotalPaid}
          totalDiscount={annualTotalDiscount}
          totalDue={annualTotalDue}
          onClose={() => setIsAnnualStatementOpen(false)}
        />
      )}

      {/* Printable Syllabus Modal */}
      {isSyllabusPrintOpen && activeStudent && (
        <PrintableSyllabus
          syllabusList={(() => {
            const isMatchClass = (sylClass: string, stdClass: string, cName?: string) => {
              if (!sylClass) return false;
              if (sylClass === stdClass) return true;
              if (cName && (sylClass === cName || sylClass.trim().toLowerCase() === cName.trim().toLowerCase())) return true;
              const groups = [
                ['nurani_shishu', 'নার্সারী / শিশু শ্রেণি', 'শিশু শ্রেণি', 'নার্সারি', 'shishu', 'শিশু'],
                ['class_one', '১ম শ্রেণি', '১ম', 'class_1', 'one'],
                ['class_two', '২য় শ্রেণি', '২য় শ্রেণি', '২য়', 'class_2', 'two'],
                ['class_three', '৩য় শ্রেণি', '৩য় শ্রেণি', '৩য়', 'class_3', 'three'],
                ['class_four', '৪র্থ শ্রেণি', '৪র্থ', 'class_4', 'four'],
                ['class_five', '৫ম শ্রেণি', '৫ম', 'class_5', 'five'],
              ];
              for (const group of groups) {
                const inSyl = group.some((g) => g.toLowerCase() === sylClass.toLowerCase());
                const inStd = group.some(
                  (g) =>
                    g.toLowerCase() === stdClass.toLowerCase() ||
                    (cName && g.toLowerCase() === cName.toLowerCase())
                );
                if (inSyl && inStd) return true;
              }
              return false;
            };

            return guardianSyllabusList.filter(
              (s) =>
                isMatchClass(s.classId, activeStudent.classId, activeClassName) &&
                s.examId === guardianSyllabusExamId
            );
          })()}
          settings={settings}
          classNameText={activeClassName}
          examNameText={
            guardianSyllabusExamId === 'exam_term_1'
              ? '১ম সাময়িক পরীক্ষা'
              : guardianSyllabusExamId === 'exam_term_2'
              ? '২য় সাময়িক / অর্ধবার্ষিক পরীক্ষা'
              : 'বার্ষিক পরীক্ষা'
          }
          onClose={() => setIsSyllabusPrintOpen(false)}
        />
      )}
    </div>
  );
};
