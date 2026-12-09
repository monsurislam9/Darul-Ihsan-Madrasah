import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { AttendanceRecord, AttendanceStatus, SessionType } from '../types';
import {
  toBanglaNumber,
  getTodayDateString,
  isFriday,
  getDayOfWeekBangla,
  sortClassesByPedagogicalOrder,
  isHolidayOrFriday,
  getBangladeshHolidayName,
} from '../utils/formatters';
import { getAttendanceByDateAndClass, getDB } from '../db/indexedDB';
import { getAttendanceByDateAndClassFromFirestore } from '../db/firestoreService';
import {
  Sun,
  Sunset,
  CheckCircle2,
  XCircle,
  Clock,
  Coffee,
  Save,
  CheckCheck,
  RotateCcw,
  AlertCircle,
  CalendarCheck,
  Loader2,
  Calendar,
  ChevronDown,
  User,
  RefreshCw,
} from 'lucide-react';

const getDraftKey = (date: string, classId: string, session: string) =>
  `madrasa_attendance_draft_${date}_${classId}_${session}`;

export const AttendanceView: React.FC = () => {
  const { students, settings, recordAttendanceAction, hasPermission, currentUserName } = useApp();

  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateString());
  const [selectedClass, setSelectedClass] = useState<string>(settings.classes[0]?.id || 'nurani_shishu');
  const [selectedSession, setSelectedSession] = useState<SessionType>('morning');

  const [attendanceMap, setAttendanceMap] = useState<{
    [studentId: string]: { status: AttendanceStatus; remarks: string };
  }>({});

  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isCloudRefreshing, setIsCloudRefreshing] = useState<boolean>(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);

  // Status indicator showing whether attendance has been called for this session
  const [sessionAttendanceStatus, setSessionAttendanceStatus] = useState<{
    isRecorded: boolean;
    markedBy?: string;
    time?: string;
    count?: number;
  } | null>(null);

  // Dirty flag ref prevents background syncs/re-fetches from wiping out user's edits
  const isDirtyRef = useRef<boolean>(false);
  const studentsRef = useRef(students);
  studentsRef.current = students;

  const classStudents = useMemo(() => {
    return students
      .filter((s) => s.classId === selectedClass && s.status === 'active')
      .sort((a, b) => a.roll - b.roll);
  }, [students, selectedClass]);

  // Load existing records from draft or IndexedDB (with automatic cloud check for multi-device sync)
  useEffect(() => {
    let isCurrent = true;
    const currentKey = getDraftKey(selectedDate, selectedClass, selectedSession);

    const fetchExisting = async () => {
      setSaveSuccessMsg(null);
      try {
        // 1. Check if an active draft exists in sessionStorage for this exact date/class/session
        const savedDraft = sessionStorage.getItem(currentKey);
        if (savedDraft) {
          try {
            const parsed = JSON.parse(savedDraft);
            if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
              if (!isCurrent) return;
              setAttendanceMap(parsed);
              isDirtyRef.current = true;
              setHasUnsavedChanges(true);
              return;
            }
          } catch (e) {
            console.warn('Invalid attendance draft:', e);
          }
        }

        // 2. Fetch from IndexedDB
        let records = await getAttendanceByDateAndClass(selectedDate, selectedClass, selectedSession);
        if (!isCurrent) return;

        // 3. Multi-device cloud sync: If local records are empty on this device,
        // but the phone is online, automatically check Firestore in case another teacher took attendance.
        if (records.length === 0 && navigator.onLine) {
          try {
            const cloudRecords = await getAttendanceByDateAndClassFromFirestore(selectedDate, selectedClass, selectedSession);
            if (!isCurrent) return;
            if (cloudRecords && cloudRecords.length > 0) {
              const db = await getDB();
              const tx = db.transaction('attendance', 'readwrite');
              for (const a of cloudRecords) {
                await tx.store.put(a);
              }
              await tx.done;
              records = cloudRecords;
            }
          } catch (e) {
            console.warn('Silent cloud check for class attendance:', e);
          }
        }

        if (records.length > 0) {
          const sample = records[0];
          const timeStr = sample.timestamp
            ? new Date(sample.timestamp).toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' })
            : undefined;
          setSessionAttendanceStatus({
            isRecorded: true,
            markedBy: sample.markedBy || 'শিক্ষক',
            time: timeStr,
            count: records.length,
          });
        } else {
          setSessionAttendanceStatus({
            isRecorded: false,
          });
        }

        const newMap: { [studentId: string]: { status: AttendanceStatus; remarks: string } } = {};

        records.forEach((r) => {
          newMap[r.studentId] = { status: r.status, remarks: r.remarks || '' };
        });

        const offDayInfo = isHolidayOrFriday(selectedDate);
        const activeClassStudents = (studentsRef.current || [])
          .filter((s) => s.classId === selectedClass && s.status === 'active')
          .sort((a, b) => a.roll - b.roll);

        activeClassStudents.forEach((s) => {
          if (!newMap[s.id]) {
            if (offDayInfo.isOffDay) {
              newMap[s.id] = { status: 'leave', remarks: offDayInfo.label };
            } else {
              newMap[s.id] = { status: 'present', remarks: '' };
            }
          }
        });

        setAttendanceMap(newMap);
        isDirtyRef.current = false;
        setHasUnsavedChanges(false);
      } catch (err) {
        console.error('Error fetching attendance records:', err);
      }
    };

    fetchExisting();

    return () => {
      isCurrent = false;
    };
  }, [selectedDate, selectedClass, selectedSession]);

  // Non-destructive reconciliation if students are added/enrolled to the class
  useEffect(() => {
    const activeClassStudents = students.filter(
      (s) => s.classId === selectedClass && s.status === 'active'
    );
    setAttendanceMap((prev) => {
      let hasMissing = false;
      activeClassStudents.forEach((s) => {
        if (!prev[s.id]) hasMissing = true;
      });
      if (!hasMissing) return prev; // No students to add, keep existing reference unchanged!

      const next = { ...prev };
      const offDayInfo = isHolidayOrFriday(selectedDate);
      activeClassStudents.forEach((s) => {
        if (!next[s.id]) {
          next[s.id] = {
            status: offDayInfo.isOffDay ? 'leave' : 'present',
            remarks: offDayInfo.isOffDay ? offDayInfo.label : '',
          };
        }
      });
      return next;
    });
  }, [students, selectedClass, selectedDate]);

  // Helper to persist draft locally
  const saveDraft = (updatedMap: typeof attendanceMap) => {
    const currentKey = getDraftKey(selectedDate, selectedClass, selectedSession);
    try {
      sessionStorage.setItem(currentKey, JSON.stringify(updatedMap));
    } catch (e) {
      // ignore
    }
  };

  const handleSetStatus = (studentId: string, status: AttendanceStatus) => {
    isDirtyRef.current = true;
    setHasUnsavedChanges(true);
    setAttendanceMap((prev) => {
      const updated = {
        ...prev,
        [studentId]: {
          ...prev[studentId],
          status,
        },
      };
      saveDraft(updated);
      return updated;
    });
  };

  const handleRemarkChange = (studentId: string, remarks: string) => {
    isDirtyRef.current = true;
    setHasUnsavedChanges(true);
    setAttendanceMap((prev) => {
      const updated = {
        ...prev,
        [studentId]: {
          ...prev[studentId],
          remarks,
        },
      };
      saveDraft(updated);
      return updated;
    });
  };

  const handleMarkAll = (status: AttendanceStatus) => {
    isDirtyRef.current = true;
    setHasUnsavedChanges(true);
    setAttendanceMap((prev) => {
      const updated: { [id: string]: { status: AttendanceStatus; remarks: string } } = {};
      classStudents.forEach((s) => {
        updated[s.id] = {
          status,
          remarks: prev[s.id]?.remarks || '',
        };
      });
      saveDraft(updated);
      return updated;
    });
  };

  const handleRefreshFromCloud = async () => {
    if (!navigator.onLine || isCloudRefreshing) return;
    setIsCloudRefreshing(true);
    try {
      const cloudRecords = await getAttendanceByDateAndClassFromFirestore(selectedDate, selectedClass, selectedSession);
      if (cloudRecords && cloudRecords.length > 0) {
        const db = await getDB();
        const tx = db.transaction('attendance', 'readwrite');
        for (const a of cloudRecords) {
          await tx.store.put(a);
        }
        await tx.done;

        const newMap: { [studentId: string]: { status: AttendanceStatus; remarks: string } } = {};
        cloudRecords.forEach((r) => {
          newMap[r.studentId] = { status: r.status, remarks: r.remarks || '' };
        });
        setAttendanceMap((prev) => ({ ...prev, ...newMap }));
        isDirtyRef.current = false;
        setHasUnsavedChanges(false);

        const sample = cloudRecords[0];
        const timeStr = sample.timestamp
          ? new Date(sample.timestamp).toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' })
          : undefined;
        setSessionAttendanceStatus({
          isRecorded: true,
          markedBy: sample.markedBy || 'শিক্ষক',
          time: timeStr,
          count: cloudRecords.length,
        });
        setSaveSuccessMsg(`সার্ভার থেকে সর্বশেষ হাজিরা লোড হয়েছে (${toBanglaNumber(cloudRecords.length)} জন)`);
        setTimeout(() => setSaveSuccessMsg(null), 3000);
      } else {
        setSaveSuccessMsg('সার্ভারে এই সেশনের এখনো কোনো হাজিরা পাওয়া যায়নি');
        setTimeout(() => setSaveSuccessMsg(null), 3000);
      }
    } catch (err: any) {
      console.warn('Cloud refresh error:', err);
    } finally {
      setIsCloudRefreshing(false);
    }
  };

  const handleSaveAttendance = async () => {
    if (classStudents.length === 0 || isSaving) return;

    setIsSaving(true);
    const currentClassName = settings.classes.find((c) => c.id === selectedClass)?.name || selectedClass;

    const records: AttendanceRecord[] = classStudents.map((s) => {
      const state = attendanceMap[s.id] || { status: 'present', remarks: '' };
      return {
        id: `${selectedDate}_${selectedSession}_${s.id}`,
        date: selectedDate,
        session: selectedSession,
        studentId: s.id,
        classId: selectedClass,
        section: s.section,
        roll: s.roll,
        status: state.status,
        remarks: state.remarks,
        markedBy: currentUserName || 'শিক্ষক',
        timestamp: Date.now(),
      };
    });

    try {
      await recordAttendanceAction(records, currentClassName);
      isDirtyRef.current = false;
      setHasUnsavedChanges(false);

      // Remove draft after successful save
      const currentKey = getDraftKey(selectedDate, selectedClass, selectedSession);
      sessionStorage.removeItem(currentKey);

      setSessionAttendanceStatus({
        isRecorded: true,
        markedBy: currentUserName || 'শিক্ষক',
        time: new Date().toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' }),
        count: classStudents.length,
      });

      setSaveSuccessMsg(`হাজিরা সফলভাবে সংরক্ষিত হয়েছে! (মোট: ${classStudents.length} জন)`);
      setTimeout(() => setSaveSuccessMsg(null), 4000);
    } catch (err: any) {
      alert(`সংরক্ষণ করতে সমস্যা হয়েছে: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const isSessionPermitted =
    selectedSession === 'morning'
      ? hasPermission('morning_attendance')
      : hasPermission('afternoon_attendance');

  const total = classStudents.length;
  const presentCount = classStudents.filter((s) => attendanceMap[s.id]?.status === 'present').length;
  const lateCount = classStudents.filter((s) => attendanceMap[s.id]?.status === 'late').length;
  const leaveCount = classStudents.filter((s) => attendanceMap[s.id]?.status === 'leave').length;
  const absentCount = classStudents.filter((s) => attendanceMap[s.id]?.status === 'absent').length;
  const rate = total > 0 ? Math.round(((presentCount + lateCount) / total) * 100) : 0;

  return (
    <div className="space-y-2.5">
      {/* Unified Executive Attendance Card (Header + All Controls in ONE Single White Card) */}
      <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200/90 shadow-2xs space-y-2.5">
        {/* Row 1: Title, Status Counters & Save Button */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-wrap">
            <h2 className="page-heading text-xl sm:text-2xl font-black text-slate-950 tracking-tight font-solaiman shrink-0">
              হাজিরা
            </h2>

            <div className="flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-xs font-bold flex-wrap">
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-100">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                <span>উপ:</span>
                {toBanglaNumber(presentCount)}
              </span>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-100">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                <span>বি:</span>
                {toBanglaNumber(lateCount)}
              </span>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-sky-50 text-sky-800 border border-sky-100">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-500 shrink-0" />
                <span>ছু:</span>
                {toBanglaNumber(leaveCount)}
              </span>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-rose-50 text-rose-800 border border-rose-100">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
                <span>অনু:</span>
                {toBanglaNumber(absentCount)}
              </span>
            </div>
          </div>

          {/* Action Button: সেভ */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              disabled={!isSessionPermitted || isSaving || classStudents.length === 0}
              onClick={handleSaveAttendance}
              className={`flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-white font-bold text-xs sm:text-sm shadow-sm transition active:scale-95 cursor-pointer ${
                hasUnsavedChanges
                  ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/25 ring-2 ring-amber-300'
                  : 'bg-blue-600 hover:bg-blue-700'
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  <span>সেভ হচ্ছে...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5 shrink-0" />
                  <span>সেভ</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Subtle Divider */}
        <div className="border-t border-slate-100" />

        {/* Row 2: Session Selector (Left) + Class Selector (Right) in the SAME ROW */}
        <div className="grid grid-cols-2 gap-2 items-center">
          {/* Dual Session Toggle */}
          <div className="grid grid-cols-2 gap-1 p-0.5 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setSelectedSession('morning')}
              className={`flex items-center justify-center gap-1 py-1 px-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                selectedSession === 'morning'
                  ? 'bg-white text-amber-900 shadow-2xs font-black'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sun className="w-3 h-3 text-amber-500 shrink-0" />
              <span>সকাল</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedSession('afternoon')}
              className={`flex items-center justify-center gap-1 py-1 px-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                selectedSession === 'afternoon'
                  ? 'bg-white text-emerald-900 shadow-2xs font-black'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sunset className="w-3 h-3 text-emerald-500 shrink-0" />
              <span>বিকাল</span>
            </button>
          </div>

          {/* Class Select Pill */}
          <div className="relative">
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="w-full pl-2.5 pr-6 py-1.5 text-xs rounded-lg bg-slate-50 hover:bg-slate-100/80 text-slate-800 border border-slate-200 font-semibold cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none shadow-2xs truncate transition"
            >
              {sortClassesByPedagogicalOrder(settings.classes).map((c) => {
                const count = students.filter((s) => s.classId === c.id && s.status === 'active').length;
                return (
                  <option key={c.id} value={c.id}>
                    {c.name} ({toBanglaNumber(count)})
                  </option>
                );
              })}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* Row 3: Date Selector (Left) + 4 Quick Bulk Check Buttons (Right) in the SAME ROW */}
        <div className="flex items-center justify-between gap-1.5 pl-0.5 pr-2.5 sm:pl-1 sm:pr-3.5 pt-0.5">
          {/* Date Selector Pill + Day Badge */}
          <div className="flex items-center gap-1.5 min-w-0">
            <div
              onClick={(e) => {
                const input = e.currentTarget.querySelector('input');
                input?.showPicker?.();
              }}
              className="flex items-center px-2 py-1 rounded-lg bg-slate-50 border border-slate-200 shadow-2xs cursor-pointer hover:border-blue-300 transition shrink-0"
            >
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="text-xs font-bold text-slate-800 bg-transparent cursor-pointer focus:outline-none w-[96px] sm:w-[104px] tracking-tight"
              />
            </div>

            {(() => {
              const offDay = isHolidayOrFriday(selectedDate);
              if (offDay.isOffDay) {
                return (
                  <span
                    title={offDay.label}
                    className="px-1.5 py-1 rounded-md text-[10.5px] sm:text-xs font-bold shrink-0 bg-amber-100 text-amber-900 border border-amber-200 whitespace-nowrap"
                  >
                    {offDay.isFriday ? 'শুক্রবার' : offDay.holidayName.split(' ')[0] || 'ছুটি'}
                  </span>
                );
              }
              return (
                <span className="px-1.5 py-1 rounded-md text-[10.5px] sm:text-xs font-bold shrink-0 bg-blue-50 text-blue-700 border border-blue-100 whitespace-nowrap">
                  {getDayOfWeekBangla(selectedDate)}
                </span>
              );
            })()}
          </div>

          {/* Status Column Headers in Date & Day Row */}
          <div className="grid grid-cols-4 gap-1 text-center w-[148px] sm:w-[160px] text-[10.5px] sm:text-xs font-bold shrink-0">
            <button
              type="button"
              disabled={classStudents.length === 0}
              onClick={() => handleMarkAll('present')}
              title="সবাইকে উপস্থিত করতে ক্লিক করুন"
              className="text-emerald-700 hover:text-emerald-800 hover:underline cursor-pointer disabled:opacity-50 transition"
            >
              উপস্থিত
            </button>
            <button
              type="button"
              disabled={classStudents.length === 0}
              onClick={() => handleMarkAll('late')}
              title="সবাইকে বিলম্ব করতে ক্লিক করুন"
              className="text-amber-700 hover:text-amber-800 hover:underline cursor-pointer disabled:opacity-50 transition"
            >
              বিলম্ব
            </button>
            <button
              type="button"
              disabled={classStudents.length === 0}
              onClick={() => handleMarkAll('leave')}
              title="সবাইকে ছুটি দিতে ক্লিক করুন"
              className="text-sky-700 hover:text-sky-800 hover:underline cursor-pointer disabled:opacity-50 transition"
            >
              ছুটি
            </button>
            <button
              type="button"
              disabled={classStudents.length === 0}
              onClick={() => handleMarkAll('absent')}
              title="সবাইকে অনুপস্থিত করতে ক্লিক করুন"
              className="text-rose-700 hover:text-rose-800 hover:underline cursor-pointer disabled:opacity-50 transition"
            >
              অনুপস্থিত
            </button>
          </div>
        </div>
      </div>

      {!isSessionPermitted && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-2 shadow-xs">
          <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
          <span>
            অনুমতি সতর্কতা: আপনার অ্যাকাউন্টে {selectedSession === 'morning' ? 'সকাল' : 'বিকাল'} সেশনের উপস্থিতি গ্রহণ করার অনুমতি সক্রিয় নেই।
          </span>
        </div>
      )}

      {saveSuccessMsg && (
        <div className="p-3 rounded-xl bg-emerald-600 text-white font-semibold text-xs sm:text-sm flex items-center gap-2 shadow-md animate-in fade-in">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{saveSuccessMsg}</span>
        </div>
      )}

      {/* Session Attendance Status & Cloud Sync Banner (Multi-device awareness) */}
      {sessionAttendanceStatus?.isRecorded ? (
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs shadow-2xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 animate-pulse" />
            <span className="font-semibold truncate">
              এই সেশনের হাজিরা সম্পন্ন হয়েছে (গ্রহীতা: <strong className="font-bold text-emerald-900">{sessionAttendanceStatus.markedBy || 'শিক্ষক'}</strong>
              {sessionAttendanceStatus.time ? ` • ${sessionAttendanceStatus.time}` : ''})
            </span>
          </div>
          <button
            type="button"
            onClick={handleRefreshFromCloud}
            disabled={isCloudRefreshing}
            title="ক্লাউড সার্ভার থেকে সর্বশেষ আপডেট রিফ্রেশ করুন"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-emerald-100/60 text-emerald-800 border border-emerald-300 font-bold text-[11px] shadow-2xs shrink-0 cursor-pointer transition active:scale-95 disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${isCloudRefreshing ? 'animate-spin text-emerald-600' : ''}`} />
            <span>{isCloudRefreshing ? 'যাচাই হচ্ছে...' : 'সার্ভার রিফ্রেশ'}</span>
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 text-xs shadow-2xs">
          <div className="flex items-center gap-2 min-w-0">
            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="font-medium truncate">এই ক্লাসের এই সেশনের হাজিরা এখনো গ্রহণ করা হয়নি</span>
          </div>
          {navigator.onLine && (
            <button
              type="button"
              onClick={handleRefreshFromCloud}
              disabled={isCloudRefreshing}
              title="অন্য কোনো শিক্ষক হাজিরা ডেকেছেন কিনা ক্লাউড সার্ভার থেকে যাচাই করুন"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 font-bold text-[11px] shadow-2xs shrink-0 cursor-pointer transition active:scale-95 disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${isCloudRefreshing ? 'animate-spin text-blue-600' : ''}`} />
              <span>{isCloudRefreshing ? 'যাচাই হচ্ছে...' : 'সার্ভার চেক'}</span>
            </button>
          )}
        </div>
      )}

      {/* Student Attendance List styled like StudentsView */}
      <div className="space-y-2 pt-0">

        {classStudents.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center text-slate-400 space-y-3">
            <div className="w-16 h-16 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
              <CalendarCheck className="w-8 h-8" />
            </div>
            <p className="text-base font-bold text-slate-700">এই শ্রেণিতে কোনো সক্রিয় শিক্ষার্থী নেই</p>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              শিক্ষার্থী ব্যবস্থাপনা থেকে শিক্ষার্থী ভর্তি করুন অথবা অন্য শ্রেণি নির্বাচন করুন।
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200/80 shadow-2xs divide-y divide-slate-100 overflow-hidden">
            {classStudents.map((s) => {
              const state = attendanceMap[s.id] || { status: 'present', remarks: '' };

              return (
                <div
                  key={s.id}
                  className={`py-2.5 sm:py-3 px-3 sm:px-4 transition-colors flex items-center justify-between gap-2.5 ${
                    state.status === 'absent'
                      ? 'bg-rose-50/25 hover:bg-rose-50/40'
                      : state.status === 'late'
                      ? 'bg-amber-50/25 hover:bg-amber-50/40'
                      : state.status === 'leave'
                      ? 'bg-sky-50/25 hover:bg-sky-50/40'
                      : 'hover:bg-slate-50/70'
                  }`}
                >
                  {/* Left: Avatar + Name + Roll (Comfortable Bar with Enlarged Photo) */}
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="relative shrink-0">
                      {s.photo ? (
                        <img
                          src={s.photo}
                          alt={s.name}
                          className="w-12 h-12 sm:w-13 sm:h-13 rounded-full object-cover border border-slate-200 shadow-xs"
                        />
                      ) : (
                        <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-gradient-to-br from-blue-100 to-indigo-100 text-blue-900 font-bold text-base sm:text-lg flex items-center justify-center border border-blue-200 shadow-xs">
                          {s.name.trim().charAt(0) || <User className="w-5 h-5 text-slate-500" />}
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="text-[15px] sm:text-base font-bold text-slate-900 truncate leading-snug">
                        {s.name}
                      </h3>
                      <p className="text-xs sm:text-[13px] text-slate-600 font-medium mt-0.5">
                        রোল: {toBanglaNumber(s.roll || 1)}
                      </p>
                    </div>
                  </div>

                  {/* Right: 4 Compact Indicator Icon Buttons */}
                  <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/80 shrink-0 w-[148px] sm:w-[160px]">
                    <button
                      type="button"
                      onClick={() => handleSetStatus(s.id, 'present')}
                      title="উপস্থিত"
                      aria-label="উপস্থিত"
                      className={`h-9 sm:h-9.5 rounded-lg flex items-center justify-center transition active:scale-90 cursor-pointer ${
                        state.status === 'present'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-slate-400 hover:text-emerald-700 hover:bg-emerald-50/70'
                      }`}
                    >
                      <CheckCircle2 className="w-4.5 h-4.5 sm:w-5 sm:h-5 stroke-[2.2]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetStatus(s.id, 'late')}
                      title="বিলম্ব"
                      aria-label="বিলম্ব"
                      className={`h-9 sm:h-9.5 rounded-lg flex items-center justify-center transition active:scale-90 cursor-pointer ${
                        state.status === 'late'
                          ? 'bg-amber-500 text-white shadow-xs'
                          : 'text-slate-400 hover:text-amber-700 hover:bg-amber-50/70'
                      }`}
                    >
                      <Clock className="w-4.5 h-4.5 sm:w-5 sm:h-5 stroke-[2.2]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetStatus(s.id, 'leave')}
                      title="ছুটি"
                      aria-label="ছুটি"
                      className={`h-9 sm:h-9.5 rounded-lg flex items-center justify-center transition active:scale-90 cursor-pointer ${
                        state.status === 'leave'
                          ? 'bg-sky-600 text-white shadow-xs'
                          : 'text-slate-400 hover:text-sky-700 hover:bg-sky-50/70'
                      }`}
                    >
                      <CalendarCheck className="w-4.5 h-4.5 sm:w-5 sm:h-5 stroke-[2.2]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetStatus(s.id, 'absent')}
                      title="অনুপস্থিত"
                      aria-label="অনুপস্থিত"
                      className={`h-9 sm:h-9.5 rounded-lg flex items-center justify-center transition active:scale-90 cursor-pointer ${
                        state.status === 'absent'
                          ? 'bg-rose-600 text-white shadow-xs'
                          : 'text-slate-400 hover:text-rose-700 hover:bg-rose-50/70'
                      }`}
                    >
                      <XCircle className="w-4.5 h-4.5 sm:w-5 sm:h-5 stroke-[2.2]" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Save Attendance bar */}
      {classStudents.length > 0 && (
        <div className="flex justify-end pt-2">
          <button
            disabled={!isSessionPermitted || isSaving}
            onClick={handleSaveAttendance}
            className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-white font-bold text-sm shadow-md transition cursor-pointer ${
              hasUnsavedChanges
                ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-700/30 ring-2 ring-amber-300'
                : 'bg-blue-600 hover:bg-blue-700 shadow-blue-700/20'
            } disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            {isSaving ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>সংরক্ষণ হচ্ছে...</span>
              </>
            ) : (
              <>
                <Save className="w-5 h-5" />
                <span>{hasUnsavedChanges ? 'পরিবর্তনসমূহ সংরক্ষণ করুন' : 'আজকের হাজিরা সম্পন্ন ও সেভ করুন'}</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
};
