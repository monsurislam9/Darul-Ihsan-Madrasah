import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { AttendanceRecord, TeacherAttendanceRecord, SessionType, AttendanceStatus } from '../types';
import {
  toBanglaNumber,
  getCurrentMonthYear,
  getTodayDateString,
  isFriday,
  getDayOfWeekBangla,
  formatMonthYearLabel,
  exportToCSV,
  isFridayFromParts,
  getDayOfWeekFromParts,
  sortClassesByPedagogicalOrder,
  formatTimeBangla,
  calculateWorkingHours,
} from '../utils/formatters';
import {
  getAttendanceForMonth,
  getTeacherAttendanceForMonth,
  saveTeacherAttendanceBatch,
  subscribeToDBChanges,
  getDB,
} from '../db/indexedDB';
import {
  getAttendanceForMonthFromFirestore,
  getTeacherAttendanceForMonthFromFirestore,
  uploadAllLocalAttendanceToFirestore,
} from '../db/firestoreService';
import {
  CalendarDays,
  Download,
  Printer,
  Filter,
  GraduationCap,
  Users2,
  Clock,
  Edit3,
  Save,
  X,
  CheckCircle2,
  Calendar,
  Building2,
  Sparkles,
  Info,
  UserCheck,
  FileText,
  RefreshCw,
} from 'lucide-react';

interface AttendanceReportsViewProps {
  initialType?: 'students' | 'teachers';
}

export const AttendanceReportsView: React.FC<AttendanceReportsViewProps> = ({
  initialType = 'students',
}) => {
  const { students, teachers, settings, currentUserName, activeMadrasaId } = useApp();

  // Top Level Tab: Students Register vs Teachers In/Out Register
  const [activeAttendanceType, setActiveAttendanceType] = useState<'students' | 'teachers'>(initialType);

  const [selectedMonthYear, setSelectedMonthYear] = useState<string>(getCurrentMonthYear());
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateString());

  const handleDateChange = (newDate: string) => {
    setSelectedDate(newDate);
    if (newDate && newDate.length >= 7) {
      const ym = newDate.slice(0, 7);
      if (ym !== selectedMonthYear) {
        setSelectedMonthYear(ym);
      }
    }
  };

  // Student Register State
  const [selectedClass, setSelectedClass] = useState<string>(settings.classes[0]?.id || 'nurani_shishu');
  const [selectedSession, setSelectedSession] = useState<SessionType>('morning');
  const [studentMonthlyRecords, setStudentMonthlyRecords] = useState<AttendanceRecord[]>([]);

  // Teacher Register State
  const [teacherMonthlyRecords, setTeacherMonthlyRecords] = useState<TeacherAttendanceRecord[]>([]);
  const [teacherViewMode, setTeacherViewMode] = useState<'in_out' | 'compact' | 'timesheet'>('in_out');
  const [selectedTimesheetTeacherId, setSelectedTimesheetTeacherId] = useState<string>('');

  // Quick In/Out Edit Modal State
  const [editingTeacherRecord, setEditingTeacherRecord] = useState<{
    teacherId: string;
    teacherName: string;
    date: string;
    day: number;
    status: AttendanceStatus;
    inTime: string;
    outTime: string;
    remarks: string;
  } | null>(null);
  const [editSuccessMsg, setEditSuccessMsg] = useState<string | null>(null);

  // Sync selected timesheet teacher id when teachers change
  useEffect(() => {
    if (teachers.length > 0 && !selectedTimesheetTeacherId) {
      setSelectedTimesheetTeacherId(teachers[0].id);
    }
  }, [teachers, selectedTimesheetTeacherId]);

  const [isMonthRefreshing, setIsMonthRefreshing] = useState(false);
  const [monthSyncMsg, setMonthSyncMsg] = useState<string | null>(null);

  // Fetch Student Attendance for month (with automatic multi-device cloud fallback)
  useEffect(() => {
    let isMounted = true;
    const fetchStudentMonth = async () => {
      try {
        let records = await getAttendanceForMonth(selectedMonthYear);
        if (isMounted) {
          setStudentMonthlyRecords(records);
        }

        // Multi-device sync: If this device has 0 records for this month and is online,
        // automatically pull from Firestore so other mobiles immediately see past months' attendance!
        if (records.length === 0 && navigator.onLine) {
          try {
            const cloudRecords = await getAttendanceForMonthFromFirestore(selectedMonthYear);
            if (isMounted && cloudRecords && cloudRecords.length > 0) {
              const db = await getDB();
              const tx = db.transaction('attendance', 'readwrite');
              for (const cr of cloudRecords) {
                await tx.store.put(cr);
              }
              await tx.done;
              setStudentMonthlyRecords(cloudRecords);
            }
          } catch (cErr) {
            console.warn('Auto cloud fetch monthly attendance notice:', cErr);
          }
        }
      } catch (err) {
        console.error('Error fetching monthly student attendance:', err);
      }
    };

    fetchStudentMonth();
    const unsubscribe = subscribeToDBChanges(() => {
      fetchStudentMonth();
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [selectedMonthYear]);

  // Fetch Teacher Attendance for month (with automatic multi-device cloud fallback)
  useEffect(() => {
    let isMounted = true;
    const fetchTeacherMonth = async () => {
      try {
        let records = await getTeacherAttendanceForMonth(selectedMonthYear, activeMadrasaId);
        if (isMounted) {
          setTeacherMonthlyRecords(records);
        }

        if (records.length === 0 && navigator.onLine) {
          try {
            const cloudTeacherRecords = await getTeacherAttendanceForMonthFromFirestore(selectedMonthYear);
            if (isMounted && cloudTeacherRecords && cloudTeacherRecords.length > 0) {
              const db = await getDB();
              const tx = db.transaction('teacher_attendance', 'readwrite');
              for (const ctr of cloudTeacherRecords) {
                await tx.store.put(ctr);
              }
              await tx.done;
              setTeacherMonthlyRecords(cloudTeacherRecords);
            }
          } catch (tErr) {
            console.warn('Auto cloud fetch monthly teacher attendance notice:', tErr);
          }
        }
      } catch (err) {
        console.error('Error fetching monthly teacher attendance:', err);
      }
    };

    fetchTeacherMonth();
    const unsubscribe = subscribeToDBChanges(() => {
      fetchTeacherMonth();
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [selectedMonthYear, activeMadrasaId]);

  const handleRefreshMonthFromCloud = async () => {
    if (!navigator.onLine || isMonthRefreshing) return;
    setIsMonthRefreshing(true);
    setMonthSyncMsg(null);
    try {
      // 1. If this device has local attendance for the selected month, mirror only this month to cloud
      await uploadAllLocalAttendanceToFirestore({ monthYear: selectedMonthYear });

      // 2. Pull student monthly attendance from cloud
      const cloudStudentRecords = await getAttendanceForMonthFromFirestore(selectedMonthYear);
      if (cloudStudentRecords && cloudStudentRecords.length > 0) {
        const db = await getDB();
        const tx = db.transaction('attendance', 'readwrite');
        for (const r of cloudStudentRecords) {
          await tx.store.put(r);
        }
        await tx.done;
        setStudentMonthlyRecords(cloudStudentRecords);
      }

      // 3. Pull teacher monthly attendance from cloud
      const cloudTeacherRecords = await getTeacherAttendanceForMonthFromFirestore(selectedMonthYear);
      if (cloudTeacherRecords && cloudTeacherRecords.length > 0) {
        const db = await getDB();
        const tx = db.transaction('teacher_attendance', 'readwrite');
        for (const tr of cloudTeacherRecords) {
          await tx.store.put(tr);
        }
        await tx.done;
        setTeacherMonthlyRecords(cloudTeacherRecords);
      }

      const totalCount = (cloudStudentRecords?.length || 0) + (cloudTeacherRecords?.length || 0);
      setMonthSyncMsg(
        totalCount > 0
          ? `সার্ভার থেকে ${formatMonthYearLabel(selectedMonthYear)}-এর মোট ${toBanglaNumber(totalCount)}টি হাজিরা সিঙ্ক হয়েছে!`
          : `সার্ভারের সাথে এই মাসের ডেটা সিঙ্ক সম্পন্ন হয়েছে।`
      );
      setTimeout(() => setMonthSyncMsg(null), 4000);
    } catch (err: any) {
      console.warn('Month refresh error:', err);
      setMonthSyncMsg('সিঙ্ক করতে সমস্যা হয়েছে, সংযোগ পরীক্ষা করুন।');
      setTimeout(() => setMonthSyncMsg(null), 4000);
    } finally {
      setIsMonthRefreshing(false);
    }
  };

  // Filter Active Students for selected class
  const classStudents = useMemo(() => {
    return students
      .filter((s) => s.classId === selectedClass && s.status === 'active')
      .sort((a, b) => a.roll - b.roll);
  }, [students, selectedClass]);

  // Filter Active Teachers
  const activeTeachers = useMemo(() => {
    return teachers.filter((t) => t.status === 'active' || !t.status);
  }, [teachers]);

  // Month and days calculation
  const [selectedYear, selectedMonth] = useMemo(() => {
    const parts = selectedMonthYear.split('-');
    const y = parseInt(parts[0], 10) || new Date().getFullYear();
    const m = parseInt(parts[1], 10) || new Date().getMonth() + 1;
    return [y, m];
  }, [selectedMonthYear]);

  const daysInMonth = useMemo(() => {
    return new Date(selectedYear, selectedMonth, 0).getDate();
  }, [selectedYear, selectedMonth]);

  const daysArray = useMemo(() => Array.from({ length: daysInMonth }, (_, i) => i + 1), [daysInMonth]);

  // Total Fridays count and Working days count in this month
  const { fridayCount, workingDaysCount } = useMemo(() => {
    let fCount = 0;
    daysArray.forEach((d) => {
      if (isFridayFromParts(selectedYear, selectedMonth, d)) {
        fCount++;
      }
    });
    return {
      fridayCount: fCount,
      workingDaysCount: Math.max(0, daysInMonth - fCount),
    };
  }, [daysArray, selectedYear, selectedMonth, daysInMonth]);

  // Student Lookup Map
  const studentLookup = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    studentMonthlyRecords.forEach((r) => {
      if (r.session === selectedSession && r.classId === selectedClass) {
        map.set(`${r.date}_${r.studentId}`, r);
      }
    });
    return map;
  }, [studentMonthlyRecords, selectedSession, selectedClass]);

  // Teacher Lookup Map
  const teacherLookup = useMemo(() => {
    const map = new Map<string, TeacherAttendanceRecord>();
    teacherMonthlyRecords.forEach((r) => {
      map.set(`${r.date}_${r.teacherId}`, r);
    });
    return map;
  }, [teacherMonthlyRecords]);

  // Student Stats Calculation
  const studentStats = useMemo(() => {
    const stats: {
      [id: string]: {
        present: number;
        late: number;
        leave: number;
        absent: number;
        fridayHolidays: number;
        totalWorkingMarked: number;
        percentage: number;
      };
    } = {};

    classStudents.forEach((s) => {
      let p = 0;
      let l = 0;
      let lv = 0;
      let a = 0;
      let friCount = 0;

      daysArray.forEach((day) => {
        const isFri = isFridayFromParts(selectedYear, selectedMonth, day);
        if (isFri) {
          friCount++;
          return;
        }

        const dateStr = `${selectedMonthYear}-${String(day).padStart(2, '0')}`;
        const record = studentLookup.get(`${dateStr}_${s.id}`);
        if (record) {
          if (record.status === 'present') p++;
          else if (record.status === 'late') l++;
          else if (record.status === 'leave') lv++;
          else if (record.status === 'absent') a++;
        }
      });

      const workingDaysEvaluated = p + l + a;
      const pct =
        workingDaysEvaluated > 0
          ? Math.round(((p + l) / workingDaysEvaluated) * 100)
          : p + l > 0
          ? 100
          : 0;

      stats[s.id] = {
        present: p,
        late: l,
        leave: lv + friCount,
        absent: a,
        fridayHolidays: friCount,
        totalWorkingMarked: workingDaysEvaluated,
        percentage: pct,
      };
    });

    return stats;
  }, [classStudents, daysArray, selectedYear, selectedMonth, selectedMonthYear, studentLookup]);

  // Teacher Stats Calculation
  const teacherStats = useMemo(() => {
    const stats: {
      [id: string]: {
        present: number;
        late: number;
        leave: number;
        absent: number;
        fridayHolidays: number;
        totalWorkHours: number;
        avgWorkHours: number;
        percentage: number;
      };
    } = {};

    activeTeachers.forEach((t) => {
      let p = 0;
      let l = 0;
      let lv = 0;
      let a = 0;
      let friCount = 0;
      let totalHrs = 0;

      daysArray.forEach((day) => {
        const isFri = isFridayFromParts(selectedYear, selectedMonth, day);
        if (isFri) {
          friCount++;
          return;
        }

        const dateStr = `${selectedMonthYear}-${String(day).padStart(2, '0')}`;
        const record = teacherLookup.get(`${dateStr}_${t.id}`);
        if (record) {
          if (record.status === 'present') {
            p++;
            const hrs = record.totalHours || calculateWorkingHours(record.inTime, record.outTime);
            totalHrs += hrs || 8;
          } else if (record.status === 'late') {
            l++;
            const hrs = record.totalHours || calculateWorkingHours(record.inTime, record.outTime);
            totalHrs += hrs || 7.5;
          } else if (record.status === 'leave') {
            lv++;
          } else if (record.status === 'absent') {
            a++;
          }
        }
      });

      const totalWorkingMarked = p + l + a;
      const pct =
        totalWorkingMarked > 0
          ? Math.round(((p + l) / totalWorkingMarked) * 100)
          : workingDaysCount > 0
          ? Math.round(((p + l) / workingDaysCount) * 100)
          : 0;

      const activeDaysCount = p + l;
      const avgHrs = activeDaysCount > 0 ? Math.round((totalHrs / activeDaysCount) * 10) / 10 : 0;

      stats[t.id] = {
        present: p,
        late: l,
        leave: lv + friCount,
        absent: a,
        fridayHolidays: friCount,
        totalWorkHours: Math.round(totalHrs * 10) / 10,
        avgWorkHours: avgHrs,
        percentage: pct,
      };
    });

    return stats;
  }, [activeTeachers, daysArray, selectedYear, selectedMonth, selectedMonthYear, teacherLookup, workingDaysCount]);

  // Overall Teacher Attendance Averages
  const teacherOverallAverages = useMemo(() => {
    if (activeTeachers.length === 0) return { avgPct: 0, avgHrs: 0, totalPresents: 0 };
    let sumPct = 0;
    let sumHrs = 0;
    let sumPresent = 0;
    activeTeachers.forEach((t) => {
      const st = teacherStats[t.id];
      if (st) {
        sumPct += st.percentage;
        sumHrs += st.avgWorkHours;
        sumPresent += st.present + st.late;
      }
    });
    return {
      avgPct: Math.round(sumPct / activeTeachers.length),
      avgHrs: Math.round((sumHrs / activeTeachers.length) * 10) / 10,
      totalPresents: sumPresent,
    };
  }, [activeTeachers, teacherStats]);

  // Save quick in/out edit for teacher
  const handleSaveTeacherEdit = async () => {
    if (!editingTeacherRecord) return;
    try {
      const { teacherId, date, status, inTime, outTime, remarks } = editingTeacherRecord;
      const totalHours = calculateWorkingHours(inTime, outTime);

      const record: TeacherAttendanceRecord = {
        id: `${date}_${teacherId}`,
        madrasaId: activeMadrasaId !== 'all' ? activeMadrasaId : 'madrasa_2',
        date,
        teacherId,
        status,
        inTime: inTime.trim(),
        outTime: outTime.trim(),
        totalHours: totalHours > 0 ? totalHours : undefined,
        remarks: remarks.trim() || undefined,
        timestamp: Date.now(),
      };

      await saveTeacherAttendanceBatch([record], currentUserName || 'অ্যাডমিন', 'admin', activeMadrasaId);

      setTeacherMonthlyRecords((prev) => {
        const filtered = prev.filter((r) => r.id !== record.id);
        return [...filtered, record];
      });

      setEditSuccessMsg('ইন ও আউট-টাইম সফলভাবে সংরক্ষিত হয়েছে!');
      setTimeout(() => {
        setEditSuccessMsg(null);
        setEditingTeacherRecord(null);
      }, 1200);
    } catch (err) {
      console.error('Error saving teacher attendance record:', err);
    }
  };

  // Student CSV Export
  const handleExportStudentCSV = () => {
    const headers = [
      'রোল',
      'নাম',
      ...daysArray.map((d) => {
        const isFri = isFridayFromParts(selectedYear, selectedMonth, d);
        const dayShort = getDayOfWeekFromParts(selectedYear, selectedMonth, d, true);
        return `${d} তারিখ (${dayShort}${isFri ? ' - ছুটি' : ''})`;
      }),
      'মোট উপস্থিতি',
      'অনুপস্থিত',
      'ছুটি (শুক্রবারসহ)',
      'উপস্থিতির হার (%)',
    ];

    const rows = classStudents.map((s) => {
      const dayStatuses = daysArray.map((d) => {
        const isFri = isFridayFromParts(selectedYear, selectedMonth, d);
        if (isFri) return 'ছুটি (শুক্রবার)';

        const dateStr = `${selectedMonthYear}-${String(d).padStart(2, '0')}`;
        const rec = studentLookup.get(`${dateStr}_${s.id}`);
        if (!rec) return '—';
        if (rec.status === 'present') return 'উপস্থিত';
        if (rec.status === 'late') return 'বিলম্ব';
        if (rec.status === 'leave') return 'ছুটি';
        if (rec.status === 'absent') return 'অনুপস্থিত';
        return '—';
      });

      const st = studentStats[s.id] || { present: 0, late: 0, absent: 0, leave: 0, percentage: 0 };

      return [
        s.roll,
        s.name,
        ...dayStatuses,
        st.present + st.late,
        st.absent,
        st.leave,
        `${st.percentage}%`,
      ];
    });

    exportToCSV(`student_attendance_register_${selectedClass}_${selectedMonthYear}`, headers, rows);
  };

  // Teacher CSV Export
  const handleExportTeacherCSV = () => {
    const headers = [
      'শিক্ষক আইডি',
      'শিক্ষকের নাম',
      'পদবী',
      'মোবাইল',
      ...daysArray.map((d) => {
        const isFri = isFridayFromParts(selectedYear, selectedMonth, d);
        const dayShort = getDayOfWeekFromParts(selectedYear, selectedMonth, d, true);
        return `${d} তারিখ (${dayShort}${isFri ? ' - ছুটি' : ''})`;
      }),
      'মোট উপস্থিত (দিন)',
      'বিলম্ব (দিন)',
      'অনুপস্থিত (দিন)',
      'ছুটি (দিন)',
      'মোট কর্মঘণ্টা',
      'গড় দৈনিক ঘণ্টা',
      'উপস্থিতির হার (%)',
    ];

    const rows = activeTeachers.map((t) => {
      const dayDetails = daysArray.map((d) => {
        const isFri = isFridayFromParts(selectedYear, selectedMonth, d);
        if (isFri) return 'ছুটি (শুক্রবার)';

        const dateStr = `${selectedMonthYear}-${String(d).padStart(2, '0')}`;
        const rec = teacherLookup.get(`${dateStr}_${t.id}`);
        if (!rec) return '—';

        if (rec.status === 'present') {
          return `উপস্থিত (${rec.inTime || '০৮:০০'} - ${rec.outTime || '১৬:৩০'})`;
        }
        if (rec.status === 'late') {
          return `বিলম্ব (${rec.inTime || '০৮:৩০'} - ${rec.outTime || '১৬:৩০'})`;
        }
        if (rec.status === 'leave') return 'ছুটি';
        if (rec.status === 'absent') return 'অনুপস্থিত';
        return '—';
      });

      const st = teacherStats[t.id] || {
        present: 0,
        late: 0,
        absent: 0,
        leave: 0,
        totalWorkHours: 0,
        avgWorkHours: 0,
        percentage: 0,
      };

      return [
        t.id,
        t.name,
        t.designation,
        t.phone,
        ...dayDetails,
        st.present + st.late,
        st.late,
        st.absent,
        st.leave,
        `${st.totalWorkHours} ঘণ্টা`,
        `${st.avgWorkHours} ঘণ্টা`,
        `${st.percentage}%`,
      ];
    });

    exportToCSV(`teacher_attendance_in_out_register_${selectedMonthYear}`, headers, rows);
  };

  return (
    <div className="space-y-3">
      {/* Unified Executive Attendance Register Card */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/90 shadow-2xs space-y-3 print:hidden">
        {/* Row 1: Title, Month Badge & Quick Action Buttons */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="page-heading text-lg sm:text-2xl font-black text-slate-950 tracking-tight font-solaiman shrink-0">
              {activeAttendanceType === 'teachers'
                ? 'শিক্ষকদের মাসিক হাজিরা ও ইন/আউট রেজিস্টার'
                : 'মাসিক হাজিরা রেজিস্টার খাতা'}
            </h2>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] sm:text-xs font-bold bg-blue-50 text-blue-800 border border-blue-100/80 whitespace-nowrap">
              <Calendar className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>{formatMonthYearLabel(selectedMonthYear)}</span>
            </span>
          </div>

          {/* Action Buttons: Date Picker, Export, Print */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap shrink-0">
            {/* Date Selector */}
            <div className="flex items-center gap-1.5 bg-slate-50 hover:bg-slate-100/80 border border-slate-200 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl text-slate-800 shadow-2xs transition">
              <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => handleDateChange(e.target.value)}
                onClick={(e) => e.currentTarget.showPicker?.()}
                className="text-xs sm:text-sm font-bold text-slate-800 bg-transparent cursor-pointer focus:outline-none w-[95px] sm:w-[105px]"
              />
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] sm:text-[11px] font-bold shrink-0 ${
                  isFriday(selectedDate)
                    ? 'bg-amber-100 text-amber-900 border border-amber-200'
                    : 'bg-white text-slate-600 border border-slate-200'
                }`}
              >
                {getDayOfWeekBangla(selectedDate)}
              </span>
            </div>

            {/* এক্সেল/CSV রপ্তানি */}
            <button
              onClick={activeAttendanceType === 'teachers' ? handleExportTeacherCSV : handleExportStudentCSV}
              className="flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 hover:text-emerald-700 border border-slate-200 text-xs sm:text-sm font-bold shadow-2xs cursor-pointer transition active:scale-95 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>এক্সেল</span>
            </button>

            {/* রেজিস্টার প্রিন্ট */}
            <button
              onClick={() => window.print()}
              className="flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-sm cursor-pointer transition active:scale-95 whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5 text-white shrink-0" />
              <span>প্রিন্ট</span>
            </button>
          </div>
        </div>

        {/* Subtle Divider */}
        <div className="border-t border-slate-100" />

        {/* Row 2: Clean Tab Switcher (Students vs Teachers) */}
        <div className="flex items-center p-1 bg-slate-100 rounded-xl max-w-md shadow-2xs">
          <button
            onClick={() => setActiveAttendanceType('students')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
              activeAttendanceType === 'students'
                ? 'bg-white text-emerald-800 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>শিক্ষার্থীদের রেজিস্টার খাতা</span>
          </button>
          <button
            onClick={() => setActiveAttendanceType('teachers')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
              activeAttendanceType === 'teachers'
                ? 'bg-white text-blue-800 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users2 className="w-3.5 h-3.5" />
            <span>শিক্ষকদের ইন/আউট রেজিস্টার</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3A. TEACHERS REGISTER VIEW                                                */}
      {/* ========================================================================= */}
      {activeAttendanceType === 'teachers' && (
        <div className="space-y-6">
          {/* Quick Stats KPI Cards for Teachers */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 print:hidden">
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 mb-1">
                <span className="text-[11px] font-bold">মোট কর্মরত শিক্ষক</span>
                <Users2 className="w-4 h-4 text-blue-600" />
              </div>
              <div className="text-xl font-black text-slate-900">
                {toBanglaNumber(activeTeachers.length)} <span className="text-xs font-normal text-slate-500">জন</span>
              </div>
            </div>

            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 mb-1">
                <span className="text-[11px] font-bold">কার্যকর কর্মদিবস</span>
                <Calendar className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-xl font-black text-emerald-800">
                {toBanglaNumber(workingDaysCount)} <span className="text-xs font-normal text-slate-500">দিন</span>
              </div>
            </div>

            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 mb-1">
                <span className="text-[11px] font-bold">গড় উপস্থিতি হার</span>
                <UserCheck className="w-4 h-4 text-teal-600" />
              </div>
              <div className="text-xl font-black text-teal-700">
                {toBanglaNumber(teacherOverallAverages.avgPct)}%
              </div>
            </div>

            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 mb-1">
                <span className="text-[11px] font-bold">গড় দৈনিক কর্মঘণ্টা</span>
                <Clock className="w-4 h-4 text-amber-600" />
              </div>
              <div className="text-xl font-black text-amber-700">
                {toBanglaNumber(teacherOverallAverages.avgHrs)} <span className="text-xs font-normal text-slate-500">ঘণ্টা</span>
              </div>
            </div>
          </div>

          {/* Teacher Filters Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3 print:hidden">
            <div className="flex flex-wrap items-center gap-3">
              {/* Month Picker */}
              <div className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-blue-700" />
                <input
                  type="month"
                  value={selectedMonthYear}
                  onChange={(e) => setSelectedMonthYear(e.target.value)}
                  className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 font-bold text-slate-800 bg-slate-50 focus:bg-white focus:outline-blue-600 cursor-pointer"
                />
              </div>

              {/* View Mode Buttons */}
              <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-bold">
                <button
                  onClick={() => setTeacherViewMode('in_out')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer ${
                    teacherViewMode === 'in_out'
                      ? 'bg-blue-700 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title="প্রতিদিনের ইন-টাইম ও আউট-টাইমসহ বিস্তারিত রেজিস্টার দেখুন"
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>ইন-আউট বিস্তারিত গ্রিড</span>
                </button>
                <button
                  onClick={() => setTeacherViewMode('compact')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer ${
                    teacherViewMode === 'compact'
                      ? 'bg-blue-700 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title="কমপ্যাক্ট কোড ভিউ"
                >
                  <Users2 className="w-3.5 h-3.5" />
                  <span>কমপ্যাক্ট উপস্থিতি</span>
                </button>
                <button
                  onClick={() => setTeacherViewMode('timesheet')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer ${
                    teacherViewMode === 'timesheet'
                      ? 'bg-blue-700 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title="শিক্ষকভিত্তিক ব্যক্তিগত টাইমশিট কার্ড"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>ব্যক্তিগত টাইমশিট</span>
                </button>
              </div>

              {/* Friday Notice */}
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-900 text-xs font-semibold">
                <span>🕌 শুক্রবার অটো ছুটি: <strong>{toBanglaNumber(fridayCount)}</strong> দিন</span>
                <span className="text-amber-400 font-bold">|</span>
                <span>কার্যকর কর্মদিবস: <strong>{toBanglaNumber(workingDaysCount)}</strong> দিন</span>
              </div>

              {navigator.onLine && (
                <button
                  type="button"
                  onClick={handleRefreshMonthFromCloud}
                  disabled={isMonthRefreshing}
                  title="সার্ভার থেকে এই মাসের সমস্ত হাজিরার খাতা রিফ্রেশ / সিঙ্ক করুন"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-blue-50 text-blue-800 border border-blue-300 font-bold text-xs shadow-2xs cursor-pointer transition active:scale-95 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isMonthRefreshing ? 'animate-spin text-blue-600' : ''}`} />
                  <span>{isMonthRefreshing ? 'সিঙ্ক হচ্ছে...' : 'সার্ভার রিফ্রেশ'}</span>
                </button>
              )}
            </div>

            {/* Legend */}
            <div className="hidden xl:flex items-center gap-3 text-[11px] text-slate-600">
              <span className="flex items-center gap-1">
                <span className="w-4 h-4 rounded bg-emerald-600 text-white text-[9px] font-bold flex items-center justify-center">P</span> উপস্থিত
              </span>
              <span className="flex items-center gap-1">
                <span className="w-4 h-4 rounded bg-amber-500 text-white text-[9px] font-bold flex items-center justify-center">L</span> বিলম্ব
              </span>
              <span className="flex items-center gap-1">
                <span className="w-4 h-4 rounded bg-amber-200 text-amber-950 border border-amber-300 text-[9px] font-extrabold flex items-center justify-center">ছু</span> শুক্রবার ছুটি
              </span>
              <span className="flex items-center gap-1">
                <span className="w-4 h-4 rounded bg-sky-500 text-white text-[9px] font-bold flex items-center justify-center">V</span> অনুমোদিত ছুটি
              </span>
              <span className="flex items-center gap-1">
                <span className="w-4 h-4 rounded bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center">A</span> অনুপস্থিত
              </span>
            </div>
          </div>

          {monthSyncMsg && (
            <div className="p-3 rounded-xl bg-emerald-600 text-white font-semibold text-xs sm:text-sm flex items-center gap-2 shadow-md animate-in fade-in print:hidden">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>{monthSyncMsg}</span>
            </div>
          )}

          {/* PRINT-ONLY OFFICIAL HEADER */}
          <div className="hidden print:block text-center border-b pb-4 mb-4">
            <h1 className="text-xl font-black text-slate-900">{settings.name}</h1>
            <p className="text-xs text-slate-600">{settings.address}</p>
            <h2 className="text-sm font-bold text-slate-800 mt-2">
              শিক্ষকদের মাসিক উপস্থিতি ও ইন/আউট রেজিস্টার খাতা — {formatMonthYearLabel(selectedMonthYear)}
            </h2>
            <div className="flex justify-center gap-4 text-xs text-slate-600 mt-1">
              <span>মোট শিক্ষক: {toBanglaNumber(activeTeachers.length)} জন</span>
              <span>•</span>
              <span>কার্যকর কর্মদিবস: {toBanglaNumber(workingDaysCount)} দিন</span>
              <span>•</span>
              <span>গড় উপস্থিতি: {toBanglaNumber(teacherOverallAverages.avgPct)}%</span>
            </div>
          </div>

          {/* VIEW MODE 1: IN/OUT DETAILED GRID & VIEW MODE 2: COMPACT GRID */}
          {(teacherViewMode === 'in_out' || teacherViewMode === 'compact') && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-center border-collapse">
                  <thead>
                    <tr className="bg-blue-900 text-white border-b border-blue-800">
                      <th className="py-2.5 px-2 text-center sticky left-0 bg-blue-900 z-10 w-10 border-r border-blue-800">
                        ক্রম
                      </th>
                      <th className="py-2.5 px-3 text-left sticky left-10 bg-blue-900 z-10 min-w-[170px] border-r border-blue-800">
                        শিক্ষকের নাম ও পদবী
                      </th>
                      {daysArray.map((day) => {
                        const isFri = isFridayFromParts(selectedYear, selectedMonth, day);
                        const dayShort = getDayOfWeekFromParts(selectedYear, selectedMonth, day, true);
                        return (
                          <th
                            key={day}
                            className={`py-1.5 px-1 font-semibold border-r transition ${
                              teacherViewMode === 'in_out' ? 'min-w-[68px]' : 'min-w-[32px]'
                            } ${
                              isFri
                                ? 'bg-amber-400 text-amber-950 font-black border-amber-500'
                                : 'border-blue-800/60'
                            }`}
                            title={
                              isFri
                                ? `${day} তারিখ (শুক্রবার - অটো সাপ্তাহিক ছুটি)`
                                : `${day} তারিখ (${dayShort})`
                            }
                          >
                            <div className="text-[11px] font-bold leading-tight">{toBanglaNumber(day)}</div>
                            <div className={`text-[8px] font-bold ${isFri ? 'text-amber-950' : 'text-blue-200'}`}>
                              {dayShort}
                            </div>
                          </th>
                        );
                      })}
                      <th className="py-2.5 px-2 font-bold bg-blue-950 border-l border-blue-800">উপস্থিত</th>
                      <th className="py-2.5 px-2 font-bold bg-blue-950">বিলম্ব</th>
                      <th className="py-2.5 px-2 font-bold bg-blue-950">অনুপ.</th>
                      <th className="py-2.5 px-2 font-bold bg-blue-950">ছুটি</th>
                      <th className="py-2.5 px-2 font-bold bg-blue-950">মোট ঘণ্টা</th>
                      <th className="py-2.5 px-2 font-bold bg-blue-950">হার %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeTeachers.map((t, idx) => {
                      const stat = teacherStats[t.id] || {
                        present: 0,
                        late: 0,
                        leave: 0,
                        absent: 0,
                        totalWorkHours: 0,
                        percentage: 0,
                      };

                      return (
                        <tr key={t.id} className="hover:bg-blue-50/40 transition">
                          <td className="py-2 px-1 text-center font-bold text-slate-700 sticky left-0 bg-white z-10 border-r border-slate-200">
                            {toBanglaNumber(idx + 1)}
                          </td>
                          <td className="py-2 px-3 text-left sticky left-10 bg-white z-10 border-r border-slate-200">
                            <div className="font-bold text-slate-900 truncate max-w-[160px]">{t.name}</div>
                            <div className="text-[10px] text-slate-500 truncate max-w-[160px]">
                              {t.designation}
                            </div>
                          </td>

                          {daysArray.map((day) => {
                            const isFri = isFridayFromParts(selectedYear, selectedMonth, day);
                            const dateStr = `${selectedMonthYear}-${String(day).padStart(2, '0')}`;
                            const rec = teacherLookup.get(`${dateStr}_${t.id}`);

                            if (isFri) {
                              return (
                                <td
                                  key={day}
                                  className="py-1 px-0.5 border-r border-slate-100 bg-amber-50/70"
                                  title="পবিত্র শুক্রবার (সাপ্তাহিক সাধারণ ছুটি)"
                                >
                                  <span className="inline-block w-5 h-5 leading-5 rounded bg-amber-200 text-amber-950 font-extrabold text-[9px] border border-amber-300">
                                    ছু
                                  </span>
                                </td>
                              );
                            }

                            if (!rec) {
                              return (
                                <td
                                  key={day}
                                  onClick={() =>
                                    setEditingTeacherRecord({
                                      teacherId: t.id,
                                      teacherName: t.name,
                                      date: dateStr,
                                      day,
                                      status: 'present',
                                      inTime: '08:00',
                                      outTime: '16:30',
                                      remarks: '',
                                    })
                                  }
                                  className="py-1 px-0.5 text-slate-300 border-r border-slate-100 font-mono text-[10px] cursor-pointer hover:bg-blue-50"
                                  title="ক্লিক করে ইন-টাইম ও আউট-টাইম যুক্ত করুন"
                                >
                                  —
                                </td>
                              );
                            }

                            const isInOrLate = rec.status === 'present' || rec.status === 'late';
                            const badgeColor =
                              rec.status === 'present'
                                ? 'bg-emerald-100 text-emerald-800'
                                : rec.status === 'late'
                                ? 'bg-amber-100 text-amber-800'
                                : rec.status === 'leave'
                                ? 'bg-sky-100 text-sky-800'
                                : 'bg-rose-100 text-rose-800';

                            const badgeLabel =
                              rec.status === 'present'
                                ? 'P'
                                : rec.status === 'late'
                                ? 'L'
                                : rec.status === 'leave'
                                ? 'V'
                                : 'A';

                            return (
                              <td
                                key={day}
                                onClick={() =>
                                  setEditingTeacherRecord({
                                    teacherId: t.id,
                                    teacherName: t.name,
                                    date: dateStr,
                                    day,
                                    status: rec.status,
                                    inTime: rec.inTime || '08:00',
                                    outTime: rec.outTime || '16:30',
                                    remarks: rec.remarks || '',
                                  })
                                }
                                className="py-1 px-0.5 border-r border-slate-100 cursor-pointer hover:bg-blue-50 transition"
                                title={`ক্লিক করে সম্পাদন করুন: ${t.name} (${dateStr})\nইন: ${rec.inTime || '—'} | আউট: ${rec.outTime || '—'}`}
                              >
                                {teacherViewMode === 'in_out' ? (
                                  <div className="flex flex-col items-center justify-center gap-0.5">
                                    <span
                                      className={`inline-block px-1.5 py-0.2 rounded text-[9px] font-black ${badgeColor}`}
                                    >
                                      {badgeLabel}
                                    </span>
                                    {isInOrLate && (
                                      <div className="text-[9px] font-semibold text-slate-700 leading-tight">
                                        <div>{toBanglaNumber(rec.inTime || '০৮:০০')}</div>
                                        <div className="text-slate-400 text-[8px]">
                                          {toBanglaNumber(rec.outTime || '১৬:৩০')}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <span
                                    className={`inline-block w-5 h-5 leading-5 rounded font-bold text-[10px] ${badgeColor}`}
                                  >
                                    {badgeLabel}
                                  </span>
                                )}
                              </td>
                            );
                          })}

                          <td className="py-2 px-2 font-bold text-emerald-800 bg-emerald-50/50 border-l border-slate-200">
                            {toBanglaNumber(stat.present + stat.late)}
                          </td>
                          <td className="py-2 px-2 font-bold text-amber-800 bg-amber-50/40">
                            {toBanglaNumber(stat.late)}
                          </td>
                          <td className="py-2 px-2 font-bold text-rose-700 bg-rose-50/30">
                            {toBanglaNumber(stat.absent)}
                          </td>
                          <td className="py-2 px-2 font-semibold text-sky-700 bg-sky-50/30" title="শুক্রবারসহ মোট ছুটি">
                            {toBanglaNumber(stat.leave)}
                          </td>
                          <td className="py-2 px-2 font-bold text-slate-800 bg-slate-50">
                            {toBanglaNumber(stat.totalWorkHours)}
                          </td>
                          <td className="py-2 px-2 font-extrabold text-blue-900 bg-blue-50/60">
                            {toBanglaNumber(stat.percentage)}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* VIEW MODE 3: INDIVIDUAL TEACHER TIMESHEET */}
          {teacherViewMode === 'timesheet' && (
            <div className="space-y-4">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-600">শিক্ষক নির্বাচন করুন:</span>
                  <select
                    value={selectedTimesheetTeacherId}
                    onChange={(e) => setSelectedTimesheetTeacherId(e.target.value)}
                    className="px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:outline-blue-600"
                  >
                    {activeTeachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.designation})
                      </option>
                    ))}
                  </select>
                </div>

                {selectedTimesheetTeacherId && (
                  <div className="flex items-center gap-4 text-xs font-bold text-slate-700">
                    <span>
                      মোট কর্মঘণ্টা:{' '}
                      <strong className="text-blue-800 font-black">
                        {toBanglaNumber(teacherStats[selectedTimesheetTeacherId]?.totalWorkHours || 0)} ঘণ্টা
                      </strong>
                    </span>
                    <span>•</span>
                    <span>
                      উপস্থিতির হার:{' '}
                      <strong className="text-emerald-800 font-black">
                        {toBanglaNumber(teacherStats[selectedTimesheetTeacherId]?.percentage || 0)}%
                      </strong>
                    </span>
                  </div>
                )}
              </div>

              {/* Individual 30-Day Timesheet Table */}
              {selectedTimesheetTeacherId && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 uppercase text-[10px]">
                          <th className="py-2.5 px-4 w-12 text-center">তারিখ</th>
                          <th className="py-2.5 px-4 w-28">বার</th>
                          <th className="py-2.5 px-4 w-32 text-center">উপস্থিতি স্থিতি</th>
                          <th className="py-2.5 px-4 text-center">ইন-টাইম (প্রবেশ)</th>
                          <th className="py-2.5 px-4 text-center">আউট-টাইম (প্রস্থান)</th>
                          <th className="py-2.5 px-4 text-center">মোট কর্মঘণ্টা</th>
                          <th className="py-2.5 px-4">মন্তব্য</th>
                          <th className="py-2.5 px-4 text-right">পদক্ষেপ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {daysArray.map((day) => {
                          const isFri = isFridayFromParts(selectedYear, selectedMonth, day);
                          const dayName = getDayOfWeekFromParts(selectedYear, selectedMonth, day);
                          const dateStr = `${selectedMonthYear}-${String(day).padStart(2, '0')}`;
                          const rec = teacherLookup.get(`${dateStr}_${selectedTimesheetTeacherId}`);
                          const teacher = activeTeachers.find((t) => t.id === selectedTimesheetTeacherId);

                          const hrs = rec ? rec.totalHours || calculateWorkingHours(rec.inTime, rec.outTime) : 0;

                          return (
                            <tr
                              key={day}
                              className={`transition ${
                                isFri ? 'bg-amber-50/60 font-semibold text-amber-950' : 'hover:bg-slate-50'
                              }`}
                            >
                              <td className="py-2.5 px-4 text-center font-bold">
                                {toBanglaNumber(day)}
                              </td>
                              <td className="py-2.5 px-4">
                                {dayName} {isFri && <span className="text-[10px] text-amber-700 font-bold">(ছুটি)</span>}
                              </td>
                              <td className="py-2.5 px-4 text-center">
                                {isFri ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-200 text-amber-900 border border-amber-300">
                                    শুক্রবার ছুটি
                                  </span>
                                ) : !rec ? (
                                  <span className="text-slate-400 font-mono">—</span>
                                ) : rec.status === 'present' ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                    উপস্থিত
                                  </span>
                                ) : rec.status === 'late' ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                                    বিলম্ব
                                  </span>
                                ) : rec.status === 'leave' ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-800">
                                    ছুটি
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                                    অনুপস্থিত
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-4 text-center font-bold font-mono text-emerald-800">
                                {isFri ? '—' : formatTimeBangla(rec?.inTime)}
                              </td>
                              <td className="py-2.5 px-4 text-center font-bold font-mono text-blue-800">
                                {isFri ? '—' : formatTimeBangla(rec?.outTime)}
                              </td>
                              <td className="py-2.5 px-4 text-center font-bold">
                                {isFri || !hrs ? '—' : `${toBanglaNumber(hrs)} ঘণ্টা`}
                              </td>
                              <td className="py-2.5 px-4 text-slate-500 text-[11px]">
                                {isFri ? 'পবিত্র শুক্রবার - সাপ্তাহিক সাধারণ ছুটি' : rec?.remarks || '—'}
                              </td>
                              <td className="py-2.5 px-4 text-right">
                                {!isFri && (
                                  <button
                                    onClick={() =>
                                      setEditingTeacherRecord({
                                        teacherId: selectedTimesheetTeacherId,
                                        teacherName: teacher?.name || '',
                                        date: dateStr,
                                        day,
                                        status: rec?.status || 'present',
                                        inTime: rec?.inTime || '08:00',
                                        outTime: rec?.outTime || '16:30',
                                        remarks: rec?.remarks || '',
                                      })
                                    }
                                    className="p-1 rounded-lg hover:bg-slate-200 text-slate-600 hover:text-blue-700 cursor-pointer"
                                    title="ইন/আউট টাইম আপডেট করুন"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                )}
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
          )}

          {/* PRINT-ONLY SIGNATURE SECTION */}
          <div className="hidden print:grid grid-cols-3 gap-6 pt-16 mt-8 text-center text-xs font-bold text-slate-800 border-t border-slate-300">
            <div>
              <div className="border-t border-dashed border-slate-400 pt-1.5 w-40 mx-auto">
                হিসাবরক্ষক / রেজিস্টার ইনচার্জ
              </div>
            </div>
            <div>
              <div className="border-t border-dashed border-slate-400 pt-1.5 w-40 mx-auto">
                মুহতামিম / অধ্যক্ষের স্বাক্ষর
              </div>
            </div>
            <div>
              <div className="border-t border-dashed border-slate-400 pt-1.5 w-40 mx-auto">
                সভাপতি / পরিচালনা কমিটি
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3B. STUDENTS REGISTER VIEW (Original Perfect Functional Register)          */}
      {/* ========================================================================= */}
      {activeAttendanceType === 'students' && (
        <div className="space-y-6">
          {/* Controls Bar for Students */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center gap-3 print:hidden">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-emerald-600" />
              <input
                type="month"
                value={selectedMonthYear}
                onChange={(e) => setSelectedMonthYear(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 font-semibold text-slate-800 bg-slate-50 focus:bg-white focus:outline-emerald-500 cursor-pointer"
              />
            </div>

            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-slate-400" />
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 font-semibold text-slate-800 bg-white focus:outline-emerald-500 cursor-pointer"
              >
                {sortClassesByPedagogicalOrder(settings.classes).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
              <button
                onClick={() => setSelectedSession('morning')}
                className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                  selectedSession === 'morning'
                    ? 'bg-amber-500 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                সকাল সেশন
              </button>
              <button
                onClick={() => setSelectedSession('afternoon')}
                className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                  selectedSession === 'afternoon'
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                বিকাল সেশন
              </button>
            </div>

            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-900 text-xs font-semibold">
              <span>🕌 শুক্রবার (অটো ছুটি): <strong>{toBanglaNumber(fridayCount)}</strong> দিন</span>
              <span className="text-amber-400 font-bold">|</span>
              <span>কার্যকর কর্মদিবস: <strong>{toBanglaNumber(workingDaysCount)}</strong> দিন</span>
            </div>

            {navigator.onLine && (
              <button
                type="button"
                onClick={handleRefreshMonthFromCloud}
                disabled={isMonthRefreshing}
                title="সার্ভার থেকে এই মাসের সমস্ত হাজিরার খাতা রিফ্রেশ / সিঙ্ক করুন"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 font-bold text-xs shadow-2xs cursor-pointer transition active:scale-95 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isMonthRefreshing ? 'animate-spin text-emerald-600' : ''}`} />
                <span>{isMonthRefreshing ? 'সিঙ্ক হচ্ছে...' : 'সার্ভার রিফ্রেশ'}</span>
              </button>
            )}

            <div className="ml-auto hidden xl:flex items-center gap-3 text-[11px] text-slate-600">
              <span className="flex items-center gap-1">
                <span className="w-3.5 h-3.5 rounded bg-emerald-600 text-white text-[9px] font-bold flex items-center justify-center">P</span> উপস্থিত
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3.5 h-3.5 rounded bg-amber-500 text-white text-[9px] font-bold flex items-center justify-center">L</span> বিলম্ব
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3.5 h-3.5 rounded bg-amber-200 text-amber-900 border border-amber-300 text-[9px] font-extrabold flex items-center justify-center">ছু</span> শুক্রবার ছুটি
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3.5 h-3.5 rounded bg-sky-500 text-white text-[9px] font-bold flex items-center justify-center">V</span> সাধারণ ছুটি
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3.5 h-3.5 rounded bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center">A</span> অনুপস্থিত
              </span>
            </div>
          </div>

          {monthSyncMsg && (
            <div className="p-3 rounded-xl bg-emerald-600 text-white font-semibold text-xs sm:text-sm flex items-center gap-2 shadow-md animate-in fade-in print:hidden">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>{monthSyncMsg}</span>
            </div>
          )}

          {/* Student Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            {classStudents.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                এই শ্রেণিতে কোনো সক্রিয় শিক্ষার্থী নেই।
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-center border-collapse">
                  <thead>
                    <tr className="bg-emerald-900 text-white border-b border-emerald-800">
                      <th className="py-2.5 px-2 text-center sticky left-0 bg-emerald-900 z-10 w-12 border-r border-emerald-800">
                        রোল
                      </th>
                      <th className="py-2.5 px-3 text-left sticky left-12 bg-emerald-900 z-10 min-w-[150px] border-r border-emerald-800">
                        শিক্ষার্থীর নাম
                      </th>
                      {daysArray.map((day) => {
                        const isFri = isFridayFromParts(selectedYear, selectedMonth, day);
                        const dayShort = getDayOfWeekFromParts(selectedYear, selectedMonth, day, true);
                        return (
                          <th
                            key={day}
                            className={`py-1.5 px-0.5 font-semibold min-w-[30px] border-r transition ${
                              isFri
                                ? 'bg-amber-400 text-amber-950 font-black border-amber-500'
                                : 'border-emerald-800/60'
                            }`}
                            title={
                              isFri
                                ? `${day} তারিখ (শুক্রবার - অটো সাপ্তাহিক ছুটি)`
                                : `${day} তারিখ (${dayShort})`
                            }
                          >
                            <div className="text-[11px] leading-tight">{toBanglaNumber(day)}</div>
                            <div
                              className={`text-[8px] font-bold ${
                                isFri ? 'text-amber-950' : 'text-emerald-300'
                              }`}
                            >
                              {dayShort}
                            </div>
                          </th>
                        );
                      })}
                      <th className="py-2.5 px-2 font-bold bg-emerald-950 border-l border-emerald-800">
                        মোট উপ.
                      </th>
                      <th className="py-2.5 px-2 font-bold bg-emerald-950">অনুপ.</th>
                      <th className="py-2.5 px-2 font-bold bg-emerald-950">ছুটি</th>
                      <th className="py-2.5 px-2 font-bold bg-emerald-950">হার %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {classStudents.map((s) => {
                      const stat = studentStats[s.id] || {
                        present: 0,
                        late: 0,
                        leave: 0,
                        absent: 0,
                        percentage: 0,
                      };

                      return (
                        <tr key={s.id} className="hover:bg-slate-50 transition">
                          <td className="py-2 px-2 font-bold text-slate-900 sticky left-0 bg-white z-10 border-r border-slate-200">
                            {toBanglaNumber(s.roll)}
                          </td>
                          <td className="py-2 px-3 text-left font-semibold text-slate-900 sticky left-12 bg-white z-10 border-r border-slate-200 truncate max-w-[160px]">
                            {s.name}
                          </td>

                          {daysArray.map((day) => {
                            const isFri = isFridayFromParts(selectedYear, selectedMonth, day);

                            if (isFri) {
                              return (
                                <td
                                  key={day}
                                  className="py-1 px-0.5 border-r border-slate-100 bg-amber-50/70"
                                  title="পবিত্র শুক্রবার (সাপ্তাহিক সাধারণ ছুটি)"
                                >
                                  <span className="inline-block w-5 h-5 leading-5 rounded bg-amber-200 text-amber-900 font-extrabold text-[9px] border border-amber-300 shadow-2xs">
                                    ছু
                                  </span>
                                </td>
                              );
                            }

                            const dateStr = `${selectedMonthYear}-${String(day).padStart(2, '0')}`;
                            const rec = studentLookup.get(`${dateStr}_${s.id}`);

                            if (!rec) {
                              return (
                                <td
                                  key={day}
                                  className="py-1 px-0.5 text-slate-300 border-r border-slate-100 font-mono text-[10px]"
                                >
                                  —
                                </td>
                              );
                            }

                            if (rec.status === 'present') {
                              return (
                                <td key={day} className="py-1 px-0.5 border-r border-slate-100">
                                  <span className="inline-block w-5 h-5 leading-5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                                    P
                                  </span>
                                </td>
                              );
                            }
                            if (rec.status === 'late') {
                              return (
                                <td key={day} className="py-1 px-0.5 border-r border-slate-100">
                                  <span className="inline-block w-5 h-5 leading-5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">
                                    L
                                  </span>
                                </td>
                              );
                            }
                            if (rec.status === 'leave') {
                              return (
                                <td key={day} className="py-1 px-0.5 border-r border-slate-100">
                                  <span className="inline-block w-5 h-5 leading-5 rounded bg-sky-100 text-sky-800 font-bold text-[10px]">
                                    V
                                  </span>
                                </td>
                              );
                            }
                            return (
                              <td key={day} className="py-1 px-0.5 border-r border-slate-100">
                                <span className="inline-block w-5 h-5 leading-5 rounded bg-rose-100 text-rose-800 font-bold text-[10px]">
                                  A
                                </span>
                              </td>
                            );
                          })}

                          <td className="py-2 px-2 font-bold text-emerald-800 bg-emerald-50/50 border-l border-slate-200">
                            {toBanglaNumber(stat.present + stat.late)}
                          </td>
                          <td className="py-2 px-2 font-bold text-rose-700 bg-rose-50/30">
                            {toBanglaNumber(stat.absent)}
                          </td>
                          <td className="py-2 px-2 font-semibold text-sky-700 bg-sky-50/30" title="শুক্রবারসহ মোট ছুটি">
                            {toBanglaNumber(stat.leave)}
                          </td>
                          <td className="py-2 px-2 font-extrabold text-slate-800 bg-slate-50">
                            {toBanglaNumber(stat.percentage)}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. MODAL: EDIT TEACHER IN-TIME & OUT-TIME                                  */}
      {/* ========================================================================= */}
      {editingTeacherRecord && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 p-6 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-blue-700" />
                <h3 className="font-bold text-slate-900 text-sm">ইন-টাইম ও আউট-টাইম এন্ট্রি</h3>
              </div>
              <button
                onClick={() => setEditingTeacherRecord(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-blue-50/70 p-3 rounded-2xl border border-blue-100 text-xs text-blue-900 flex justify-between items-center">
              <div>
                <div className="font-bold">{editingTeacherRecord.teacherName}</div>
                <div className="text-[11px] text-blue-600 font-medium">তারিখ: {editingTeacherRecord.date}</div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-blue-700 text-white font-bold text-[11px]">
                {toBanglaNumber(editingTeacherRecord.day)} তারিখ
              </span>
            </div>

            {editSuccessMsg && (
              <div className="p-2.5 bg-emerald-100 border border-emerald-300 text-emerald-800 text-xs font-bold rounded-xl flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>{editSuccessMsg}</span>
              </div>
            )}

            <div className="space-y-3">
              {/* Status Radio Buttons */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">উপস্থিতি স্থিতি *</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['present', 'late', 'leave', 'absent'] as AttendanceStatus[]).map((st) => (
                    <button
                      type="button"
                      key={st}
                      onClick={() => setEditingTeacherRecord({ ...editingTeacherRecord, status: st })}
                      className={`py-1.5 px-2 rounded-xl text-xs font-bold transition cursor-pointer text-center ${
                        editingTeacherRecord.status === st
                          ? st === 'present'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : st === 'late'
                            ? 'bg-amber-500 text-white shadow-xs'
                            : st === 'leave'
                            ? 'bg-sky-600 text-white shadow-xs'
                            : 'bg-rose-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {st === 'present' ? 'উপস্থিত' : st === 'late' ? 'বিলম্ব' : st === 'leave' ? 'ছুটি' : 'অনুপস্থিত'}
                    </button>
                  ))}
                </div>
              </div>

              {/* In-Time and Out-Time Inputs (Only applicable for present or late) */}
              {(editingTeacherRecord.status === 'present' || editingTeacherRecord.status === 'late') && (
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      ইন-টাইম (প্রবেশ)
                    </label>
                    <input
                      type="time"
                      value={editingTeacherRecord.inTime}
                      onChange={(e) =>
                        setEditingTeacherRecord({ ...editingTeacherRecord, inTime: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs font-bold font-mono rounded-xl border border-slate-300 focus:outline-blue-600 bg-white"
                    />
                    <div className="flex gap-1 mt-1">
                      {['07:45', '08:00', '08:15', '08:30'].map((t) => (
                        <button
                          type="button"
                          key={t}
                          onClick={() => setEditingTeacherRecord({ ...editingTeacherRecord, inTime: t })}
                          className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-100 text-slate-700 hover:bg-blue-100 cursor-pointer"
                        >
                          {toBanglaNumber(t)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      আউট-টাইম (প্রস্থান)
                    </label>
                    <input
                      type="time"
                      value={editingTeacherRecord.outTime}
                      onChange={(e) =>
                        setEditingTeacherRecord({ ...editingTeacherRecord, outTime: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs font-bold font-mono rounded-xl border border-slate-300 focus:outline-blue-600 bg-white"
                    />
                    <div className="flex gap-1 mt-1">
                      {['16:00', '16:30', '17:00'].map((t) => (
                        <button
                          type="button"
                          key={t}
                          onClick={() => setEditingTeacherRecord({ ...editingTeacherRecord, outTime: t })}
                          className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-100 text-slate-700 hover:bg-blue-100 cursor-pointer"
                        >
                          {toBanglaNumber(t)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Calculated Working Hours Preview */}
              {(editingTeacherRecord.status === 'present' || editingTeacherRecord.status === 'late') && (
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold">
                  <span className="text-slate-600">মোট কর্মঘণ্টা:</span>
                  <span className="text-blue-800 font-bold">
                    {toBanglaNumber(
                      calculateWorkingHours(editingTeacherRecord.inTime, editingTeacherRecord.outTime)
                    )}{' '}
                    ঘণ্টা
                  </span>
                </div>
              )}

              {/* Remarks */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">মন্তব্য (ঐচ্ছিক)</label>
                <input
                  type="text"
                  placeholder="যেমন: বিশেষ অনুমতিতে ১০ মিনিট আগে প্রস্থান"
                  value={editingTeacherRecord.remarks}
                  onChange={(e) =>
                    setEditingTeacherRecord({ ...editingTeacherRecord, remarks: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-blue-600"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingTeacherRecord(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold hover:bg-slate-50 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={handleSaveTeacherEdit}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold shadow-md shadow-blue-800/20 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>সংরক্ষণ করুন</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
