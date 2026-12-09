import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useApp } from '../context/AppContext';
import {
  Subject,
  Exam,
  ExamMark,
  Student,
  StudentExamSummary,
  StudentSubjectResult,
} from '../types';
import {
  toBanglaNumber,
  toEnglishNumber,
  formatBanglaDate,
  getTodayDateString,
  getRunningAcademicYear,
  sortClassesByPedagogicalOrder,
  sortExamsCanonicalOrder,
} from '../utils/formatters';
import { getExamMarks, getExamMarksForSubject, subscribeToDBChanges } from '../db/indexedDB';
import { PrintableMarksheet } from '../components/PrintableMarksheet';
import { PrintableTabulationSheet } from '../components/PrintableTabulationSheet';
import { BanglaNumberInput } from '../components/BanglaNumberInput';
import {
  Award,
  Users,
  GraduationCap,
  BookOpen,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Edit2,
  Trash2,
  Printer,
  FileSpreadsheet,
  Lock,
  Unlock,
  Eye,
  Save,
  Search,
  Filter,
  BarChart2,
  TrendingDown,
  Layers,
  Sparkles,
  ShieldCheck,
  X,
  AlertCircle,
} from 'lucide-react';

export function calculateGradeAndPoint(marks: number | null, fullMarks: number, passMarks: number): {
  grade: string;
  gradePoint: number;
  isPassed: boolean;
  percentage: number;
  isPending: boolean;
} {
  if (marks === null || marks === undefined) {
    return { grade: 'অসম্পূর্ণ', gradePoint: 0, isPassed: false, percentage: 0, isPending: true };
  }
  const pct = Math.round((marks / (fullMarks || 100)) * 100);
  if (marks < passMarks || pct < 33) {
    return { grade: 'F', gradePoint: 0.0, isPassed: false, percentage: pct, isPending: false };
  }
  if (pct >= 80) return { grade: 'A+', gradePoint: 5.0, isPassed: true, percentage: pct, isPending: false };
  if (pct >= 70) return { grade: 'A', gradePoint: 4.0, isPassed: true, percentage: pct, isPending: false };
  if (pct >= 60) return { grade: 'A-', gradePoint: 3.5, isPassed: true, percentage: pct, isPending: false };
  if (pct >= 50) return { grade: 'B', gradePoint: 3.0, isPassed: true, percentage: pct, isPending: false };
  if (pct >= 40) return { grade: 'C', gradePoint: 2.0, isPassed: true, percentage: pct, isPending: false };
  return { grade: 'D', gradePoint: 1.0, isPassed: true, percentage: pct, isPending: false };
}

export const ResultsView: React.FC = () => {
  const {
    students,
    subjects,
    exams,
    settings,
    userRole,
    saveSubjectAction,
    deleteSubjectAction,
    saveExamAction,
    publishExamAction,
    deleteExamAction,
    saveExamMarksBatchAction,
    hasPermission,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'results' | 'marks_entry' | 'subjects' | 'exams' | 'analytics'>('results');

  // Selected Exam & Class
  const [selectedExamId, setSelectedExamId] = useState<string>(exams[0]?.id || 'exam_term_1');
  const [selectedClassId, setSelectedClassId] = useState<string>(settings.classes[0]?.id || 'nurani_shishu');
  const [marksEntrySubjectId, setMarksEntrySubjectId] = useState<string>('');

  // Loaded Marks from IndexedDB
  const [currentExamMarks, setCurrentExamMarks] = useState<ExamMark[]>([]);
  const [searchStudentTerm, setSearchStudentTerm] = useState('');

  // Print Modals
  const [selectedSummaryForPrint, setSelectedSummaryForPrint] = useState<StudentExamSummary | null>(null);
  const [isTabulationModalOpen, setIsTabulationModalOpen] = useState(false);

  // Subject Add/Edit Modal
  const [isSubjectModalOpen, setIsSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [subjectFormData, setSubjectFormData] = useState<Partial<Subject>>({
    id: '',
    code: '',
    name: '',
    classId: settings.classes[0]?.id || 'nurani_shishu',
    fullMarks: 100,
    passMarks: 40,
    isActive: true,
  });

  // Exam Add/Edit Modal
  const [isExamModalOpen, setIsExamModalOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [examFormData, setExamFormData] = useState<Partial<Exam>>({
    id: '',
    name: '',
    academicYear: getRunningAcademicYear(settings.academicYear),
    startDate: getTodayDateString(),
    endDate: getTodayDateString(),
    isPublished: false,
    description: '',
  });

  // Marks Entry Form in-memory state
  const [entryBuffer, setEntryBuffer] = useState<{ [studentId: string]: { marks: string; isAbsent: boolean } }>({});
  const isMarksDirtyRef = useRef<boolean>(false);
  const [revisionReason, setRevisionReason] = useState<string>('');
  const [showRevisionModal, setShowRevisionModal] = useState(false);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(null);

  // Subject deletion candidate state
  const [deleteSubjectCandidate, setDeleteSubjectCandidate] = useState<{
    subject: Subject;
    dependentMarksCount: number;
  } | null>(null);

  const handleDeleteSubjectClick = async (sub: Subject) => {
    try {
      const marks = await getExamMarksForSubject(sub.id);
      setDeleteSubjectCandidate({
        subject: sub,
        dependentMarksCount: marks.length,
      });
    } catch (err) {
      setDeleteSubjectCandidate({
        subject: sub,
        dependentMarksCount: 0,
      });
    }
  };

  const handleConfirmDeleteSubject = async () => {
    if (!deleteSubjectCandidate) return;
    const targetName = deleteSubjectCandidate.subject.name;
    try {
      await deleteSubjectAction(deleteSubjectCandidate.subject.id);
      setDeleteSubjectCandidate(null);
      setSaveSuccessMessage(`'${targetName}' বিষয়টি সফলভাবে মুছে ফেলা হয়েছে।`);
      setTimeout(() => setSaveSuccessMessage(null), 4000);
    } catch (err: any) {
      setSaveSuccessMessage(`বিষয় মুছে ফেলতে ত্রুটি: ${err.message || 'অজানা ত্রুটি'}`);
    }
  };

  // Fetch Marks when Exam or Class changes, and listen for real-time DB changes
  useEffect(() => {
    let isCurrent = true;
    const fetchMarks = () => {
      if (selectedExamId) {
        getExamMarks(selectedExamId, selectedClassId)
          .then((marks) => {
            if (isCurrent) setCurrentExamMarks(marks);
          })
          .catch(console.error);
      }
    };

    fetchMarks();

    const unsubscribe = subscribeToDBChanges(() => {
      fetchMarks();
    });

    return () => {
      isCurrent = false;
      unsubscribe();
    };
  }, [selectedExamId, selectedClassId]);

  // Active subjects for the selected class
  const classActiveSubjects = useMemo(() => {
    return subjects.filter((s) => s.classId === selectedClassId && s.isActive);
  }, [subjects, selectedClassId]);

  // Total full marks for active subjects in the selected class
  const classTotalFullMarks = useMemo(() => {
    return classActiveSubjects.reduce((sum, s) => sum + (s.fullMarks || 100), 0);
  }, [classActiveSubjects]);

  // Set default subject for marks entry
  useEffect(() => {
    if (classActiveSubjects.length > 0 && !marksEntrySubjectId) {
      setMarksEntrySubjectId(classActiveSubjects[0].id);
    } else if (classActiveSubjects.length > 0 && !classActiveSubjects.some((s) => s.id === marksEntrySubjectId)) {
      setMarksEntrySubjectId(classActiveSubjects[0].id);
    }
  }, [classActiveSubjects, marksEntrySubjectId]);

  // Active students in the selected class
  const classStudents = useMemo(() => {
    return students
      .filter((s) => s.classId === selectedClassId && s.status === 'active')
      .sort((a, b) => a.roll - b.roll);
  }, [students, selectedClassId]);

  // Exams sorted in canonical institutional order: 1st Term, 2nd Term / Half-Yearly, Annual
  const sortedExams = useMemo(() => {
    return sortExamsCanonicalOrder(exams);
  }, [exams]);

  // Current selected exam object
  const selectedExam = useMemo(() => {
    return sortedExams.find((e) => e.id === selectedExamId) || sortedExams[0];
  }, [sortedExams, selectedExamId]);

  // Initialize entry buffer when marks entry subject changes
  useEffect(() => {
    if (!marksEntrySubjectId) return;
    if (isMarksDirtyRef.current) return; // Do not overwrite user's unsaved marks input on background sync!
    const initial: { [studentId: string]: { marks: string; isAbsent: boolean } } = {};
    classStudents.forEach((std) => {
      const existing = currentExamMarks.find(
        (m) => m.studentId === std.id && m.subjectId === marksEntrySubjectId
      );
      initial[std.id] = {
        marks: existing?.marksObtained !== null && existing?.marksObtained !== undefined ? String(existing.marksObtained) : '',
        isAbsent: existing?.isAbsent || false,
      };
    });
    setEntryBuffer(initial);
  }, [marksEntrySubjectId, selectedExamId, selectedClassId, currentExamMarks]);

  // =========================================================================
  // RESULT COMPILATION ENGINE
  // =========================================================================
  const studentSummaries = useMemo<StudentExamSummary[]>(() => {
    if (!selectedExam) return [];

    const rawSummaries = classStudents.map((student) => {
      let totalObtained = 0;
      let totalFull = 0;
      let allPassed = true;
      let hasIncomplete = false;
      let totalGp = 0;

      const results: StudentSubjectResult[] = classActiveSubjects.map((subject) => {
        const markRecord = currentExamMarks.find(
          (m) => m.studentId === student.id && m.subjectId === subject.id
        );

        const isAbsent = markRecord?.isAbsent || false;
        const marks = markRecord ? markRecord.marksObtained : null;
        const calc = calculateGradeAndPoint(isAbsent ? 0 : marks, subject.fullMarks, subject.passMarks);

        if (calc.isPending) {
          hasIncomplete = true;
        }

        if (!calc.isPassed) {
          allPassed = false;
        }

        totalFull += subject.fullMarks;
        if (!calc.isPending) {
          totalObtained += isAbsent ? 0 : (marks ?? 0);
          totalGp += calc.gradePoint;
        }

        return {
          subject,
          marksObtained: isAbsent ? 0 : marks,
          isAbsent,
          grade: calc.grade,
          gradePoint: calc.gradePoint,
          isPassed: calc.isPassed,
          isPending: calc.isPending,
        };
      });

      const percentage = totalFull > 0 ? Math.round((totalObtained / totalFull) * 100) : 0;
      const gpa = classActiveSubjects.length > 0 ? totalGp / classActiveSubjects.length : 0;

      let finalGrade = 'F';
      if (!allPassed) {
        finalGrade = 'F';
      } else if (gpa >= 5.0) finalGrade = 'A+';
      else if (gpa >= 4.0) finalGrade = 'A';
      else if (gpa >= 3.5) finalGrade = 'A-';
      else if (gpa >= 3.0) finalGrade = 'B';
      else if (gpa >= 2.0) finalGrade = 'C';
      else if (gpa >= 1.0) finalGrade = 'D';

      return {
        student,
        exam: selectedExam,
        subjectResults: results,
        totalMarks: totalObtained,
        totalFullMarks: totalFull,
        percentage,
        gpa: allPassed ? gpa : 0.0,
        finalGrade: hasIncomplete ? 'অসম্পূর্ণ' : finalGrade,
        isPassed: allPassed && !hasIncomplete,
        hasIncompleteMarks: hasIncomplete,
        meritRank: undefined as number | undefined,
      };
    });

    // Compute Merit Rank among completely evaluated and passing students
    const evaluatedPassing = rawSummaries
      .filter((s) => s.isPassed && !s.hasIncompleteMarks)
      .sort((a, b) => b.totalMarks - a.totalMarks);

    evaluatedPassing.forEach((item, idx) => {
      item.meritRank = idx + 1;
    });

    return rawSummaries;
  }, [classStudents, classActiveSubjects, currentExamMarks, selectedExam]);

  // Filtered summaries
  const filteredSummaries = useMemo(() => {
    if (!searchStudentTerm) return studentSummaries;
    return studentSummaries.filter(
      (s) =>
        s.student.name.toLowerCase().includes(searchStudentTerm.toLowerCase()) ||
        s.student.id.toLowerCase().includes(searchStudentTerm.toLowerCase()) ||
        String(s.student.roll).includes(searchStudentTerm)
    );
  }, [studentSummaries, searchStudentTerm]);

  // Subject-wise Highest Marks in the selected class and exam
  const classHighestMarks = useMemo(() => {
    const highest: { [subjectId: string]: number | null } = {};
    classActiveSubjects.forEach((sub) => {
      const valid = currentExamMarks
        .filter(
          (m) =>
            m.subjectId === sub.id &&
            !m.isAbsent &&
            m.marksObtained !== null &&
            m.marksObtained !== undefined &&
            !isNaN(Number(m.marksObtained))
        )
        .map((m) => Number(m.marksObtained));
      highest[sub.id] = valid.length > 0 ? Math.max(...valid) : null;
    });
    return highest;
  }, [classActiveSubjects, currentExamMarks]);

  // Analytics: Subject-wise Pass Rate, Average, Weak Subjects
  const subjectAnalytics = useMemo(() => {
    return classActiveSubjects.map((sub) => {
      const records = currentExamMarks.filter((m) => m.subjectId === sub.id);
      const evaluated = records.filter((m) => m.marksObtained !== null && m.marksObtained !== undefined);

      if (evaluated.length === 0) {
        return {
          subject: sub,
          totalAssessed: 0,
          average: 0,
          passCount: 0,
          failCount: 0,
          passRate: 0,
          isWeak: false,
        };
      }

      const totalMarks = evaluated.reduce((sum, m) => sum + (m.isAbsent ? 0 : (m.marksObtained || 0)), 0);
      const average = Math.round(totalMarks / evaluated.length);
      const passCount = evaluated.filter((m) => !m.isAbsent && (m.marksObtained || 0) >= sub.passMarks).length;
      const failCount = evaluated.length - passCount;
      const passRate = Math.round((passCount / evaluated.length) * 100);
      const isWeak = passRate < 60 || average < 40;

      return {
        subject: sub,
        totalAssessed: evaluated.length,
        average,
        passCount,
        failCount,
        passRate,
        isWeak,
      };
    });
  }, [classActiveSubjects, currentExamMarks]);

  // Save Subject Handler
  const handleSaveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectFormData.name || !subjectFormData.classId) {
      alert('বিষয়ের নাম এবং শ্রেণি পূরণ করুন');
      return;
    }

    const subToSave: Subject = {
      id: subjectFormData.id || `sub_${subjectFormData.classId}_${Date.now()}`,
      code: subjectFormData.code || 'SUB-01',
      name: subjectFormData.name,
      classId: subjectFormData.classId,
      fullMarks: Number(subjectFormData.fullMarks) || 100,
      passMarks: Number(subjectFormData.passMarks) || 33,
      isActive: subjectFormData.isActive ?? true,
      order: subjectFormData.order || classActiveSubjects.length + 1,
    };

    await saveSubjectAction(subToSave);
    setIsSubjectModalOpen(false);
    setEditingSubject(null);
  };

  // Save Exam Handler
  const handleSaveExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!examFormData.name) {
      alert('পরীক্ষার নাম পূরণ করুন');
      return;
    }

    const examToSave: Exam = {
      id: examFormData.id || `exam_${Date.now()}`,
      name: examFormData.name,
      academicYear: getRunningAcademicYear(examFormData.academicYear || settings.academicYear),
      startDate: examFormData.startDate,
      endDate: examFormData.endDate,
      isPublished: examFormData.isPublished ?? false,
      description: examFormData.description,
    };

    await saveExamAction(examToSave);
    setIsExamModalOpen(false);
    setEditingExam(null);
  };

  // Batch Save Marks
  const handleExecuteSaveMarks = async (reason?: string) => {
    if (!selectedExam || !marksEntrySubjectId) return;

    const currentSub = classActiveSubjects.find((s) => s.id === marksEntrySubjectId);
    if (!currentSub) return;

    const marksToSave: ExamMark[] = [];

    for (const std of classStudents) {
      const data = entryBuffer[std.id];
      const isAbsent = data?.isAbsent || false;
      const num = data?.marks?.trim() === '' ? null : Number(data.marks);

      if (num !== null && (isNaN(num) || num < 0 || num > currentSub.fullMarks)) {
        alert(`রোল ${toBanglaNumber(std.roll)} এর নম্বর ০ থেকে ${toBanglaNumber(currentSub.fullMarks)} এর মধ্যে হতে হবে।`);
        return;
      }

      marksToSave.push({
        id: `${selectedExam.id}_${std.id}_${currentSub.id}`,
        examId: selectedExam.id,
        studentId: std.id,
        classId: selectedClassId,
        subjectId: currentSub.id,
        marksObtained: isAbsent ? 0 : num,
        isAbsent,
        updatedAt: Date.now(),
        updatedBy: settings.currentUserName || 'শিক্ষক',
      });
    }

    const isRevision = selectedExam.isPublished;
    await saveExamMarksBatchAction(marksToSave, isRevision, reason);
    isMarksDirtyRef.current = false;

    // Refresh marks
    const updatedMarks = await getExamMarks(selectedExam.id, selectedClassId);
    setCurrentExamMarks(updatedMarks);

    setSaveSuccessMessage(`বিষয় '${currentSub.name}'-এর নম্বর সফলভাবে সংরক্ষিত হয়েছে!`);
    setTimeout(() => setSaveSuccessMessage(null), 3500);
    setShowRevisionModal(false);
    setRevisionReason('');
  };

  const handleSaveMarksSubmit = () => {
    if (selectedExam?.isPublished) {
      setShowRevisionModal(true);
    } else {
      handleExecuteSaveMarks();
    }
  };

  const currentClassName = settings.classes.find((c) => c.id === selectedClassId)?.name || selectedClassId;

  // Summary KPI Calculations
  const totalClassStudents = classStudents.length;
  const evaluatedCount = studentSummaries.filter((s) => !s.hasIncompleteMarks).length;
  const passedStudentsCount = studentSummaries.filter((s) => s.isPassed && !s.hasIncompleteMarks).length;
  const failedStudentsCount = studentSummaries.filter((s) => !s.isPassed && !s.hasIncompleteMarks).length;
  const incompleteMarksCount = studentSummaries.filter((s) => s.hasIncompleteMarks).length;
  const classPassRate =
    evaluatedCount > 0 ? Math.round((passedStudentsCount / evaluatedCount) * 100) : 0;
  const classAverageMarks =
    totalClassStudents > 0
      ? Math.round(
          studentSummaries.reduce((sum, s) => sum + s.totalMarks, 0) / totalClassStudents
        )
      : 0;
  const classAverageGPA =
    totalClassStudents > 0
      ? (
          studentSummaries.reduce((sum, s) => sum + s.gpa, 0) / totalClassStudents
        ).toFixed(2)
      : '0.00';

  return (
    <div className="space-y-2">
      {/* 1. Executive Header */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <h2 className="page-heading text-xl sm:text-2xl font-black text-slate-950 tracking-tight font-solaiman">
            পরীক্ষা ও ফলাফল ব্যবস্থাপনা
          </h2>
          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200">
            শিক্ষাবর্ষ: {getRunningAcademicYear(selectedExam?.academicYear || settings.academicYear)}
          </span>
        </div>
      </div>

      {/* 2. 4 Smart Executive KPI Metrics Cards directly under Heading */}
      <div className="bg-white p-2.5 sm:p-3.5 rounded-2xl border border-slate-200/90 shadow-2xs">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
          {/* Item 1: মোট পরীক্ষার্থী */}
          <div className="relative overflow-hidden bg-gradient-to-br from-blue-50/70 via-white to-indigo-50/40 rounded-xl p-2.5 sm:p-3.5 border border-blue-100/90 hover:border-blue-200 transition duration-150 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] sm:text-xs font-black text-blue-900 tracking-tight font-solaiman truncate">
                মোট পরীক্ষার্থী
              </span>
              <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shadow-xs shrink-0">
                <Users className="w-3.5 h-3.5 stroke-[2.2]" />
              </div>
            </div>
            <div className="text-lg sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight mt-1 sm:mt-1.5 font-mono tabular-nums truncate">
              {toBanglaNumber(totalClassStudents)}{' '}
              <span className="text-xs sm:text-sm font-bold text-slate-500 font-sans">জন</span>
            </div>
            <div className="flex items-center gap-1 mt-1.5 sm:mt-2 text-[10px] sm:text-xs text-slate-600 truncate">
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-md font-bold text-blue-800 bg-blue-100/80 border border-blue-200/80 text-[9.5px] sm:text-[11px] truncate">
                {toBanglaNumber(classActiveSubjects.length)} টি বিষয়
              </span>
              <span className="hidden sm:inline text-slate-500 text-[11px] truncate">({currentClassName})</span>
            </div>
          </div>

          {/* Item 2: শ্রেণি গড় ও GPA */}
          <div className="relative overflow-hidden bg-gradient-to-br from-emerald-50/70 via-white to-teal-50/40 rounded-xl p-2.5 sm:p-3.5 border border-emerald-100/90 hover:border-emerald-200 transition duration-150 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] sm:text-xs font-black text-emerald-900 tracking-tight font-solaiman truncate">
                শ্রেণি গড় ও GPA
              </span>
              <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-xs shrink-0">
                <Award className="w-3.5 h-3.5 stroke-[2.2]" />
              </div>
            </div>
            <div className="text-lg sm:text-2xl md:text-3xl font-black text-emerald-700 tracking-tight mt-1 sm:mt-1.5 font-mono tabular-nums truncate">
              {toBanglaNumber(classAverageMarks)}{' '}
              <span className="text-xs sm:text-sm font-bold text-slate-500 font-sans">
                / GPA {toBanglaNumber(classAverageGPA)}
              </span>
            </div>
            <div className="flex items-center gap-1 mt-1.5 sm:mt-2 text-[10px] sm:text-xs text-slate-600 truncate">
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-md font-bold text-emerald-800 bg-emerald-100/80 border border-emerald-200/80 text-[9.5px] sm:text-[11px] truncate">
                মেধা তালিকা
              </span>
              <span className="hidden sm:inline text-slate-500 text-[11px]">প্রস্তুত</span>
            </div>
          </div>

          {/* Item 3: উত্তীর্ণের হার */}
          <div className="relative overflow-hidden bg-gradient-to-br from-teal-50/70 via-white to-cyan-50/40 rounded-xl p-2.5 sm:p-3.5 border border-teal-100/90 hover:border-teal-200 transition duration-150 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] sm:text-xs font-black text-teal-900 tracking-tight font-solaiman truncate">
                উত্তীর্ণের হার
              </span>
              <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-gradient-to-br from-teal-500 to-cyan-600 text-white flex items-center justify-center shadow-xs shrink-0">
                <GraduationCap className="w-3.5 h-3.5 stroke-[2.2]" />
              </div>
            </div>
            <div className="text-lg sm:text-2xl md:text-3xl font-black text-teal-700 tracking-tight mt-1 sm:mt-1.5 font-mono tabular-nums truncate">
              {toBanglaNumber(classPassRate)}%
            </div>
            <div className="flex items-center gap-1 mt-1.5 sm:mt-2 text-[10px] sm:text-xs text-slate-600 truncate">
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-md font-bold text-teal-800 bg-teal-100/80 border border-teal-200/80 text-[9.5px] sm:text-[11px] truncate">
                {toBanglaNumber(passedStudentsCount)} জন পাস
              </span>
              {failedStudentsCount > 0 && (
                <span className="text-rose-600 font-bold text-[10px] truncate">
                  ({toBanglaNumber(failedStudentsCount)} ফেল)
                </span>
              )}
            </div>
          </div>

          {/* Item 4: এন্ট্রি অগ্রগতি */}
          <div className="relative overflow-hidden bg-gradient-to-br from-amber-50/70 via-white to-orange-50/40 rounded-xl p-2.5 sm:p-3.5 border border-amber-100/90 hover:border-amber-200 transition duration-150 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] sm:text-xs font-black text-amber-900 tracking-tight font-solaiman truncate">
                এন্ট্রি অগ্রগতি
              </span>
              <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-xs shrink-0">
                <FileSpreadsheet className="w-3.5 h-3.5 stroke-[2.2]" />
              </div>
            </div>
            <div className="text-sm sm:text-xl md:text-2xl font-black text-slate-900 tracking-tight mt-1 sm:mt-1.5 truncate">
              {incompleteMarksCount > 0 ? (
                <span className="text-amber-600 font-bold">
                  {toBanglaNumber(incompleteMarksCount)} জনের বাকি
                </span>
              ) : (
                <span className="text-emerald-600 font-bold">১০০% সম্পূর্ণ ✓</span>
              )}
            </div>
            <div className="flex items-center gap-1 mt-1.5 sm:mt-2 text-[10px] sm:text-xs text-slate-600 truncate">
              <span
                className={`inline-flex items-center px-1.5 py-0.5 rounded-md font-bold text-[9.5px] sm:text-[11px] truncate ${
                  incompleteMarksCount > 0
                    ? 'text-amber-800 bg-amber-100/80 border border-amber-200/80'
                    : 'text-emerald-800 bg-emerald-100/80 border border-emerald-200/80'
                }`}
              >
                {incompleteMarksCount > 0 ? 'খসড়া অবস্থায়' : 'সংরক্ষিত'}
              </span>
              <span className="hidden sm:inline text-slate-500 text-[11px] truncate">
                {selectedExam?.isPublished ? 'প্রকাশিত' : 'ড্রাফট'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. The 2 Filters (Exam & Class) right above navigation tabs (Arrow Marked Location) */}
      <div className="bg-white p-2 sm:p-2.5 rounded-2xl border border-slate-200/90 shadow-2xs">
        <div className="grid grid-cols-2 gap-2 sm:gap-2.5 w-full">
          {/* Exam Selector */}
          <div className="flex items-center gap-2 px-2.5 sm:px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/80 hover:bg-slate-100/80 transition min-w-0">
            <Calendar className="w-4 h-4 text-emerald-600 shrink-0" />
            <select
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="w-full bg-transparent font-bold text-xs sm:text-sm text-slate-800 focus:outline-none cursor-pointer truncate"
            >
              {sortedExams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name}
                </option>
              ))}
            </select>
          </div>

          {/* Class Selector */}
          <div className="flex items-center gap-2 px-2.5 sm:px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/80 hover:bg-slate-100/80 transition min-w-0">
            <Layers className="w-4 h-4 text-blue-600 shrink-0" />
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full bg-transparent font-bold text-xs sm:text-sm text-slate-800 focus:outline-none cursor-pointer truncate"
            >
              {sortClassesByPedagogicalOrder(settings.classes).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 4. 5 Professional Executive Navigation Tabs in 2 Rows */}
      <div className="bg-white p-2 sm:p-2.5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-2">
        {/* Row 1: Primary Daily Operations (2 Tabs - 50% each) */}
        <div className="grid grid-cols-2 gap-2">
          {/* Tab 1: ফলাফল ও মেধা তালিকা */}
          <button
            onClick={() => setActiveTab('results')}
            className={`group flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition-all duration-200 truncate ${
              activeTab === 'results'
                ? 'bg-gradient-to-r from-emerald-800 to-teal-800 text-white shadow-sm shadow-emerald-900/20 font-black'
                : 'bg-slate-50/90 hover:bg-slate-100 text-slate-700 hover:text-slate-900 border border-slate-200/80'
            }`}
          >
            <div
              className={`w-6 h-6 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
                activeTab === 'results'
                  ? 'bg-white/20 text-white'
                  : 'bg-white text-emerald-700 border border-slate-200/60 shadow-2xs'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
            </div>
            <span className="truncate">ফলাফল ও মেধা তালিকা</span>
          </button>

          {/* Tab 2: নম্বর এন্ট্রি ছক */}
          <button
            onClick={() => setActiveTab('marks_entry')}
            className={`group flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition-all duration-200 truncate ${
              activeTab === 'marks_entry'
                ? 'bg-gradient-to-r from-emerald-800 to-teal-800 text-white shadow-sm shadow-emerald-900/20 font-black'
                : 'bg-slate-50/90 hover:bg-slate-100 text-slate-700 hover:text-slate-900 border border-slate-200/80'
            }`}
          >
            <div
              className={`w-6 h-6 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
                activeTab === 'marks_entry'
                  ? 'bg-white/20 text-white'
                  : 'bg-white text-blue-600 border border-slate-200/60 shadow-2xs'
              }`}
            >
              <Edit2 className="w-3.5 h-3.5" />
            </div>
            <span className="truncate">নম্বর এন্ট্রি ছক</span>
            {incompleteMarksCount > 0 && (
              <span
                className={`ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                  activeTab === 'marks_entry'
                    ? 'bg-amber-400 text-slate-900'
                    : 'bg-amber-100 text-amber-800 border border-amber-200'
                }`}
              >
                {toBanglaNumber(incompleteMarksCount)}
              </span>
            )}
          </button>
        </div>

        {/* Row 2: Analysis, Subjects & Setup (3 Tabs - 33.3% each) */}
        <div className="grid grid-cols-3 gap-2">
          {/* Tab 3: বিষয় বিশ্লেষণ */}
          <button
            onClick={() => setActiveTab('analytics')}
            className={`group flex items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-2 sm:py-2.5 rounded-xl text-[11px] sm:text-xs font-bold cursor-pointer transition-all duration-200 truncate ${
              activeTab === 'analytics'
                ? 'bg-gradient-to-r from-emerald-800 to-teal-800 text-white shadow-sm shadow-emerald-900/20 font-black'
                : 'bg-slate-50/90 hover:bg-slate-100 text-slate-700 hover:text-slate-900 border border-slate-200/80'
            }`}
          >
            <div
              className={`w-5 h-5 sm:w-6 sm:h-6 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
                activeTab === 'analytics'
                  ? 'bg-white/20 text-white'
                  : 'bg-white text-purple-600 border border-slate-200/60 shadow-2xs'
              }`}
            >
              <BarChart2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </div>
            <span className="truncate">বিষয় বিশ্লেষণ</span>
          </button>

          {/* Tab 4: বিষয় ব্যবস্থাপনা */}
          <button
            onClick={() => setActiveTab('subjects')}
            className={`group flex items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-2 sm:py-2.5 rounded-xl text-[11px] sm:text-xs font-bold cursor-pointer transition-all duration-200 truncate ${
              activeTab === 'subjects'
                ? 'bg-gradient-to-r from-emerald-800 to-teal-800 text-white shadow-sm shadow-emerald-900/20 font-black'
                : 'bg-slate-50/90 hover:bg-slate-100 text-slate-700 hover:text-slate-900 border border-slate-200/80'
            }`}
          >
            <div
              className={`w-5 h-5 sm:w-6 sm:h-6 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
                activeTab === 'subjects'
                  ? 'bg-white/20 text-white'
                  : 'bg-white text-teal-600 border border-slate-200/60 shadow-2xs'
              }`}
            >
              <BookOpen className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </div>
            <span className="truncate">বিষয়সমূহ</span>
            <span
              className={`hidden sm:inline ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-bold shrink-0 ${
                activeTab === 'subjects'
                  ? 'bg-emerald-700 text-white'
                  : 'bg-slate-200/80 text-slate-700'
              }`}
            >
              {toBanglaNumber(classActiveSubjects.length)}
            </span>
          </button>

          {/* Tab 5: পরীক্ষা অনুমোদন */}
          <button
            onClick={() => setActiveTab('exams')}
            className={`group flex items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-2 sm:py-2.5 rounded-xl text-[11px] sm:text-xs font-bold cursor-pointer transition-all duration-200 truncate ${
              activeTab === 'exams'
                ? 'bg-gradient-to-r from-emerald-800 to-teal-800 text-white shadow-sm shadow-emerald-900/20 font-black'
                : 'bg-slate-50/90 hover:bg-slate-100 text-slate-700 hover:text-slate-900 border border-slate-200/80'
            }`}
          >
            <div
              className={`w-5 h-5 sm:w-6 sm:h-6 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
                activeTab === 'exams'
                  ? 'bg-white/20 text-white'
                  : 'bg-white text-amber-600 border border-slate-200/60 shadow-2xs'
              }`}
            >
              <ShieldCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </div>
            <span className="truncate">পরীক্ষা অনুমোদন</span>
          </button>
        </div>
      </div>

      {/* Success Notification */}
      {saveSuccessMessage && (
        <div className="bg-emerald-600 text-white px-5 py-3 rounded-xl text-xs font-semibold flex items-center gap-2 shadow-xs animate-in fade-in">
          <CheckCircle2 className="w-4 h-4" />
          <span>{saveSuccessMessage}</span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 1. RESULTS & MERIT LIST TAB */}
      {/* ========================================================================= */}
      {activeTab === 'results' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden space-y-4">
          {/* Header Controls */}
          <div className="p-4 bg-slate-50/80 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-bold text-slate-800">
                    {selectedExam?.name} — {currentClassName}
                  </h2>
                  {selectedExam?.isPublished ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                      অনুমোদিত ও প্রকাশিত
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                      ড্রাফট / অপ্রকাশিত
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  মোট শিক্ষার্থী: {toBanglaNumber(studentSummaries.length)} জন | সক্রিয় বিষয়: {toBanglaNumber(classActiveSubjects.length)} টি
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-48">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="নাম বা রোল..."
                  value={searchStudentTerm}
                  onChange={(e) => setSearchStudentTerm(e.target.value)}
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-xl border border-slate-300 bg-white"
                />
              </div>

              <button
                onClick={() => setIsTabulationModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold cursor-pointer shadow-xs"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-amber-300" />
                <span>ট্যাবুলেশন শিট</span>
              </button>
            </div>
          </div>

          {/* Incomplete Marks Global Alert */}
          {studentSummaries.some((s) => s.hasIncompleteMarks) && (
            <div className="mx-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-2.5 text-xs">
              <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">সতর্কবার্তা: কিছু শিক্ষার্থীর নম্বর এন্ট্রি এখনও অসম্পূর্ণ রয়েছে!</p>
                <p className="text-[11px] text-amber-800 mt-0.5">
                  প্রতিষ্ঠানের নীতি অনুযায়ী অসম্পূর্ণ নম্বরকে শূন্য বিবেচনা করে চূড়ান্ত ফলাফল ঘোষণা করা যায় না। অনুগ্রহ করে 'নম্বর এন্ট্রি ছক' থেকে সকল বিষয়ের নম্বর সম্পন্ন করুন।
                </p>
              </div>
            </div>
          )}

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-100 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-1.5 sm:px-2.5 py-2 sm:py-2.5 text-center whitespace-nowrap">মেধাক্রম</th>
                  <th className="px-1.5 sm:px-2.5 py-2 sm:py-2.5 text-center whitespace-nowrap">রোল</th>
                  <th className="px-2.5 sm:px-3.5 py-2 sm:py-2.5 whitespace-nowrap min-w-[130px] sm:min-w-[160px]">
                    শিক্ষার্থীর নাম
                  </th>
                  <th className="px-2 sm:px-3 py-2 sm:py-2.5 text-center leading-tight whitespace-nowrap">
                    <div>প্রাপ্ত নম্বর</div>
                    {classTotalFullMarks > 0 && (
                      <div className="text-[9px] sm:text-[10px] font-bold text-slate-500 normal-case mt-0.5">
                        ({toBanglaNumber(classTotalFullMarks)} তে)
                      </div>
                    )}
                  </th>
                  <th className="px-1.5 sm:px-2.5 py-2 sm:py-2.5 text-center whitespace-nowrap">শতকরা (%)</th>
                  <th className="px-1.5 sm:px-2.5 py-2 sm:py-2.5 text-center whitespace-nowrap">GPA</th>
                  <th className="px-1.5 sm:px-2.5 py-2 sm:py-2.5 text-center whitespace-nowrap">গ্রেড</th>
                  <th className="px-1.5 sm:px-2.5 py-2 sm:py-2.5 text-center whitespace-nowrap">অবস্থা</th>
                  <th className="px-2 sm:px-3 py-2 sm:py-2.5 text-center whitespace-nowrap">মার্কশিট</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSummaries.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-slate-400">
                      কোনো ফলাফল পাওয়া যায়নি
                    </td>
                  </tr>
                ) : (
                  filteredSummaries.map((summary) => (
                    <tr key={summary.student.id} className="hover:bg-slate-50 transition">
                      <td className="px-1.5 sm:px-2.5 py-2 sm:py-2.5 text-center font-bold">
                        {summary.hasIncompleteMarks ? (
                          <span className="text-amber-600 text-[11px]">অসম্পূর্ণ</span>
                        ) : !summary.isPassed ? (
                          <span className="text-rose-500">—</span>
                        ) : summary.meritRank ? (
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 text-xs font-black">
                            {toBanglaNumber(summary.meritRank)}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-1.5 sm:px-2.5 py-2 sm:py-2.5 text-center font-bold text-slate-800 whitespace-nowrap">
                        {toBanglaNumber(summary.student.roll)}
                      </td>
                      <td className="px-2.5 sm:px-3.5 py-2 sm:py-2.5 whitespace-nowrap">
                        <div className="font-bold text-slate-900 whitespace-nowrap text-xs sm:text-sm">
                          {summary.student.name}
                        </div>
                        {summary.student.fatherName && (
                          <div className="text-[10px] text-slate-500 font-normal whitespace-nowrap">
                            পিতা: {summary.student.fatherName}
                          </div>
                        )}
                      </td>
                      <td className="px-2 sm:px-3 py-2 sm:py-2.5 text-center font-extrabold text-slate-800 whitespace-nowrap font-mono">
                        {summary.hasIncompleteMarks ? (
                          <span className="text-amber-600 text-[11px] font-semibold">বাকি আছে</span>
                        ) : (
                          toBanglaNumber(summary.totalMarks)
                        )}
                      </td>
                      <td className="px-1.5 sm:px-2.5 py-2 sm:py-2.5 text-center font-semibold whitespace-nowrap">
                        {summary.hasIncompleteMarks ? '—' : `${toBanglaNumber(summary.percentage)}%`}
                      </td>
                      <td className="px-1.5 sm:px-2.5 py-2 sm:py-2.5 text-center font-mono font-bold text-emerald-800 whitespace-nowrap">
                        {summary.hasIncompleteMarks ? '—' : toBanglaNumber(summary.gpa.toFixed(2))}
                      </td>
                      <td className="px-1.5 sm:px-2.5 py-2 sm:py-2.5 text-center font-black whitespace-nowrap">
                        {summary.hasIncompleteMarks ? (
                          '—'
                        ) : (
                          <span
                            className={
                              summary.finalGrade === 'F' ? 'text-rose-600' : 'text-emerald-800'
                            }
                          >
                            {summary.finalGrade}
                          </span>
                        )}
                      </td>
                      <td className="px-1.5 sm:px-2.5 py-2 sm:py-2.5 text-center whitespace-nowrap">
                        {summary.hasIncompleteMarks ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                            অসম্পূর্ণ
                          </span>
                        ) : summary.isPassed ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            উত্তীর্ণ
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                            ফেল
                          </span>
                        )}
                      </td>
                      <td className="px-2 sm:px-3 py-2 sm:py-2.5 text-center whitespace-nowrap">
                        <button
                          onClick={() => setSelectedSummaryForPrint(summary)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs cursor-pointer transition shadow-xs"
                          title="A4 সাইজের মার্কশিট প্রিন্ট ও প্রিভিউ করুন"
                        >
                          <Printer className="w-3.5 h-3.5 text-amber-300" />
                          <span>মার্কশিট</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. MARKS ENTRY GRID TAB */}
      {/* ========================================================================= */}
      {activeTab === 'marks_entry' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-800">
                দ্রুত নম্বর এন্ট্রি ছক — {currentClassName}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                নিচের তালিকা থেকে বিষয় নির্বাচন করে সকল শিক্ষার্থীর প্রাপ্ত নম্বর এন্ট্রি বা আপডেট করুন।
              </p>
            </div>

            {/* Subject Selector for Marks Entry */}
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold text-slate-600">বিষয় নির্বাচন:</label>
              <select
                value={marksEntrySubjectId}
                onChange={(e) => setMarksEntrySubjectId(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-xl border border-slate-300 font-bold text-emerald-900 bg-emerald-50/50 focus:outline-emerald-600 cursor-pointer"
              >
                {classActiveSubjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name} (পূর্ণমান: {sub.fullMarks})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Published Warning */}
          {selectedExam?.isPublished && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <Lock className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>
                <strong>সতর্কতা:</strong> এই পরীক্ষার ফলাফল ইতিমধ্যে অনুমোদিত ও প্রকাশিত হয়েছে। নম্বর পরিবর্তন করলে অডিট লগে তা 'নম্বর সংশোধন (Revision)' হিসেবে কারণসহ নথিভুক্ত হবে।
              </span>
            </div>
          )}

          {/* Marks Input Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-100 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 text-center w-16">রোল</th>
                  <th className="px-4 py-2.5">শিক্ষার্থীর নাম</th>
                  <th className="px-4 py-2.5 text-center w-36">প্রাপ্ত নম্বর</th>
                  <th className="px-4 py-2.5 text-center w-28">অনুপস্থিত</th>
                  <th className="px-4 py-2.5 text-center w-24">গ্রেড প্রিভিউ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {classStudents.map((std) => {
                  const data = entryBuffer[std.id] || { marks: '', isAbsent: false };
                  const currentSub = classActiveSubjects.find((s) => s.id === marksEntrySubjectId);
                  const num = data.isAbsent ? 0 : data.marks.trim() === '' ? null : Number(data.marks);
                  const preview = calculateGradeAndPoint(num, currentSub?.fullMarks || 100, currentSub?.passMarks || 33);

                  return (
                    <tr key={std.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 text-center font-bold text-slate-800">
                        {toBanglaNumber(std.roll)}
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-900">{std.name}</td>
                      <td className="px-4 py-3 text-center">
                        <input
                          type="text"
                          inputMode="numeric"
                          disabled={data.isAbsent}
                          placeholder={data.isAbsent ? 'অনুপস্থিত' : 'নম্বর লিখুন'}
                          value={data.isAbsent ? '' : (data.marks ? toBanglaNumber(data.marks) : '')}
                          onChange={(e) => {
                            isMarksDirtyRef.current = true;
                            const raw = e.target.value.replace(/[^0-9০-৯.]/g, '');
                            setEntryBuffer({
                              ...entryBuffer,
                              [std.id]: { ...data, marks: toEnglishNumber(raw) },
                            });
                          }}
                          className={`w-28 px-3 py-1.5 text-xs text-center font-bold rounded-xl border ${
                            data.isAbsent
                              ? 'bg-slate-100 text-slate-400 border-slate-200'
                              : 'border-slate-300 bg-white focus:outline-emerald-600'
                          }`}
                        />
                      </td>
                      <td className="px-4 py-3 text-center">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={data.isAbsent}
                            onChange={(e) => {
                              isMarksDirtyRef.current = true;
                              setEntryBuffer({
                                ...entryBuffer,
                                [std.id]: { ...data, isAbsent: e.target.checked },
                              });
                            }}
                            className="rounded text-rose-600 focus:ring-rose-500 w-4 h-4 cursor-pointer"
                          />
                          <span className="text-[11px] font-semibold text-slate-600">অনুপস্থিত</span>
                        </label>
                      </td>
                      <td className="px-4 py-3 text-center font-bold">
                        {preview.isPending ? (
                          <span className="text-slate-400 text-[11px]">খালি</span>
                        ) : (
                          <span className={preview.isPassed ? 'text-emerald-700' : 'text-rose-600'}>
                            {preview.grade} ({preview.gradePoint.toFixed(1)})
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end pt-4 border-t border-slate-100">
            {hasPermission('entry_results') ? (
              <button
                onClick={handleSaveMarksSubmit}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs transition shadow-xs cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>নম্বর সংরক্ষণ করুন</span>
              </button>
            ) : (
              <div className="text-xs text-rose-600 font-semibold flex items-center gap-1.5 bg-rose-50 px-4 py-2 rounded-xl border border-rose-200">
                <Lock className="w-4 h-4" />
                <span>আপনার পরীক্ষার নম্বর এন্ট্রি করার অনুমতি নেই</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. SUBJECT-WISE ANALYTICS & WEAK SUBJECTS TAB */}
      {/* ========================================================================= */}
      {activeTab === 'analytics' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-6">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-800">
              বিষয়ভিত্তিক ফলাফল বিশ্লেষণ ও দুর্বল বিষয় শনাক্তকরণ
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              যেসব বিষয়ে পাসের হার ৬০% এর কম বা গড় নম্বর আশঙ্কাজনক, সেগুলোতে শিক্ষক ও শিক্ষার্থীদের বিশেষ নজর দেওয়ার নির্দেশিকা।
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {subjectAnalytics.map((item) => (
              <div
                key={item.subject.id}
                className={`p-4 rounded-2xl border transition ${
                  item.isWeak
                    ? 'border-rose-300 bg-rose-50/40 shadow-xs'
                    : 'border-slate-200 bg-slate-50/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">{item.subject.name}</h3>
                    <p className="text-[11px] text-slate-500">
                      পূর্ণমান: {toBanglaNumber(item.subject.fullMarks)} | পাস নম্বর: {toBanglaNumber(item.subject.passMarks)}
                    </p>
                  </div>
                  {item.isWeak && (
                    <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-bold flex items-center gap-1 shadow-xs">
                      <TrendingDown className="w-3 h-3" /> দুর্বল বিষয়
                    </span>
                  )}
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-200/60 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600">মূল্যায়নকৃত শিক্ষার্থী:</span>
                    <span className="font-bold">{toBanglaNumber(item.totalAssessed)} জন</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">গড় প্রাপ্ত নম্বর:</span>
                    <span className="font-bold">{toBanglaNumber(item.average)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">পাসের হার (%):</span>
                    <span className={`font-black ${item.isWeak ? 'text-rose-700' : 'text-emerald-700'}`}>
                      {toBanglaNumber(item.passRate)}%
                    </span>
                  </div>
                  <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden mt-1">
                    <div
                      className={`h-2 rounded-full ${item.isWeak ? 'bg-rose-500' : 'bg-emerald-600'}`}
                      style={{ width: `${item.passRate}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. SUBJECT MANAGEMENT TAB */}
      {/* ========================================================================= */}
      {activeTab === 'subjects' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-800">
                শ্রেণিভিত্তিক বিষয় তালিকা ও সেটিংস ({currentClassName})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                অ্যাডমিন প্রয়োজন অনুযায়ী যেকোনো বিষয়ের নাম, পূর্ণমান ও পাস নম্বর নির্ধারণ করতে এবং সক্রিয়/নিষ্ক্রিয় করতে পারবেন।
              </p>
            </div>

            <button
              onClick={() => {
                setEditingSubject(null);
                setSubjectFormData({
                  id: `sub_${selectedClassId}_${Date.now()}`,
                  code: '',
                  name: '',
                  classId: selectedClassId,
                  fullMarks: 100,
                  passMarks: 33,
                  isActive: true,
                });
                setIsSubjectModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>নতুন বিষয় যোগ করুন</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-100 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">বিষয়ের নাম</th>
                  <th className="px-4 py-3 text-center">পূর্ণমান</th>
                  <th className="px-4 py-3 text-center">পাস নম্বর</th>
                  <th className="px-4 py-3 text-center">স্ট্যাটাস</th>
                  <th className="px-4 py-3 text-right">পদক্ষেপ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subjects
                  .filter((s) => s.classId === selectedClassId)
                  .map((sub) => (
                    <tr key={sub.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-bold text-slate-900">{sub.name}</td>
                      <td className="px-4 py-3 text-center font-bold">{toBanglaNumber(sub.fullMarks)}</td>
                      <td className="px-4 py-3 text-center font-semibold text-slate-600">
                        {toBanglaNumber(sub.passMarks)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          onClick={async () => {
                            await saveSubjectAction({ ...sub, isActive: !sub.isActive });
                          }}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer transition ${
                            sub.isActive
                              ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                              : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                          }`}
                        >
                          {sub.isActive ? 'সক্রিয়' : 'নিষ্ক্রিয়'}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => {
                              setEditingSubject(sub);
                              setSubjectFormData(sub);
                              setIsSubjectModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 hover:text-emerald-700 cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteSubjectClick(sub)}
                            className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="বিষয় মুছে ফেলুন"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. EXAMS & ADMIN APPROVAL TAB */}
      {/* ========================================================================= */}
      {activeTab === 'exams' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-800">
                পরীক্ষা তৈরি ও ফলাফল প্রকাশ অনুমোদন (Admin Approval)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                অ্যাডমিনের চূড়ান্ত অনুমোদন ছাড়া ফলাফল অভিভাবক বা শিক্ষার্থীদের কাছে দৃশ্যমান হবে না।
              </p>
            </div>

            <button
              onClick={() => {
                setEditingExam(null);
                setExamFormData({
                  id: `exam_${Date.now()}`,
                  name: '',
                  academicYear: getRunningAcademicYear(settings.academicYear),
                  startDate: getTodayDateString(),
                  endDate: getTodayDateString(),
                  isPublished: false,
                  description: '',
                });
                setIsExamModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>নতুন পরীক্ষা যোগ করুন</span>
            </button>
          </div>

          <div className="space-y-3">
            {sortedExams.map((ex) => (
              <div
                key={ex.id}
                className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-slate-900 text-sm">{ex.name}</h3>
                    <span className="px-2 py-0.5 rounded-md bg-slate-200 text-slate-700 text-[10px] font-bold">
                      {ex.academicYear}
                    </span>
                    {ex.isPublished ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold flex items-center gap-1 border border-emerald-300">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> প্রকাশিত
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold flex items-center gap-1 border border-amber-300">
                        <Lock className="w-3 h-3 text-amber-600" /> ড্রাফট / খসড়া
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {ex.description || 'নিয়মিত প্রান্তিক মূল্যায়ন পরীক্ষা'} | সময়কাল: {ex.startDate} হতে {ex.endDate}
                  </p>
                  {ex.approvedBy && (
                    <p className="text-[11px] text-emerald-800 mt-0.5 font-medium">
                      অনুমোদনকারী: {ex.approvedBy} ({ex.publishedAt ? formatBanglaDate(new Date(ex.publishedAt).toISOString().slice(0, 10)) : ''})
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {hasPermission('publish_results') ? (
                    <button
                      onClick={async () => {
                        const newPub = !ex.isPublished;
                        if (newPub) {
                          if (studentSummaries.some((s) => s.hasIncompleteMarks)) {
                            if (!window.confirm('কিছু শিক্ষার্থীর নম্বর এন্ট্রি এখনও অসম্পূর্ণ রয়েছে। আপনি কি তবুও ফলাফল অনুমোদন ও প্রকাশ করতে চান?')) {
                              return;
                            }
                          }
                        }
                        await publishExamAction(ex.id, newPub);
                      }}
                      className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                        ex.isPublished
                          ? 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                          : 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs'
                      }`}
                    >
                      {ex.isPublished ? (
                        <>
                          <Lock className="w-3.5 h-3.5" />
                          <span>ফলাফল প্রত্যাহার (ড্রাফট করুন)</span>
                        </>
                      ) : (
                        <>
                          <Unlock className="w-3.5 h-3.5" />
                          <span>চূড়ান্ত অনুমোদন ও প্রকাশ করুন</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-400 italic">
                      (ফলাফল প্রকাশের অনুমতি নেই)
                    </span>
                  )}

                  {hasPermission('manage_exams') && (
                    <button
                      onClick={() => {
                        setEditingExam(ex);
                        setExamFormData(ex);
                        setIsExamModalOpen(true);
                      }}
                      className="p-2 rounded-xl border border-slate-200 hover:bg-white text-slate-600 cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Revision Reason Modal */}
      {showRevisionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <div className="flex items-center gap-2 text-rose-800">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="text-base font-bold text-slate-900">প্রকাশিত পরীক্ষার নম্বর সংশোধন</h3>
            </div>
            <p className="text-xs text-slate-600">
              ফলাফল ইতিমধ্যে প্রকাশিত হয়েছে। অডিট লগে রেকর্ড সংরক্ষণের জন্য নম্বর পরিবর্তনের সুনির্দিষ্ট কারণ উল্লেখ করুন:
            </p>
            <textarea
              rows={3}
              required
              placeholder="যেমন: খাতা পুনর্মূল্যায়ন বা শিক্ষক কর্তৃক হিসাব সংশোধনের কারণে..."
              value={revisionReason}
              onChange={(e) => setRevisionReason(e.target.value)}
              className="w-full p-3 text-xs rounded-xl border border-slate-300 focus:outline-emerald-600"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowRevisionModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                onClick={() => {
                  if (!revisionReason.trim()) {
                    alert('অনুগ্রহ করে কারণ উল্লেখ করুন');
                    return;
                  }
                  handleExecuteSaveMarks(revisionReason);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                সংশোধন নিশ্চিত করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subject Modal */}
      {isSubjectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingSubject ? 'বিষয় সম্পাদনা' : 'নতুন বিষয় সংযোজন'}
              </h3>
              <button onClick={() => setIsSubjectModalOpen(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSubject} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">শ্রেণি নির্বাচন *</label>
                <select
                  value={subjectFormData.classId}
                  onChange={(e) => setSubjectFormData({ ...subjectFormData, classId: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-semibold"
                >
                  {sortClassesByPedagogicalOrder(settings.classes).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">বিষয়ের নাম *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. কুরআন মাজিদ ও তাজবিদ"
                  value={subjectFormData.name}
                  onChange={(e) => setSubjectFormData({ ...subjectFormData, name: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">পূর্ণমান (মোট নম্বর)</label>
                  <BanglaNumberInput
                    min={1}
                    value={subjectFormData.fullMarks}
                    onChange={(val) => setSubjectFormData({ ...subjectFormData, fullMarks: val })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-bold"
                    placeholder="১০০"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">পাস নম্বর</label>
                  <BanglaNumberInput
                    min={0}
                    value={subjectFormData.passMarks}
                    onChange={(val) => setSubjectFormData({ ...subjectFormData, passMarks: val })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-semibold"
                    placeholder="৩৩"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsSubjectModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold"
                >
                  সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Exam Modal */}
      {isExamModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingExam ? 'পরীক্ষা সম্পাদনা' : 'নতুন পরীক্ষা তৈরি'}
              </h3>
              <button onClick={() => setIsExamModalOpen(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveExam} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">পরীক্ষার নাম *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. ১ম সাময়িক পরীক্ষা"
                  value={examFormData.name}
                  onChange={(e) => setExamFormData({ ...examFormData, name: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">শিক্ষাবর্ষ</label>
                <input
                  type="text"
                  value={examFormData.academicYear}
                  onChange={(e) => setExamFormData({ ...examFormData, academicYear: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">শুরুর তারিখ</label>
                  <input
                    type="date"
                    value={examFormData.startDate}
                    onChange={(e) => setExamFormData({ ...examFormData, startDate: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">শেষের তারিখ</label>
                  <input
                    type="date"
                    value={examFormData.endDate}
                    onChange={(e) => setExamFormData({ ...examFormData, endDate: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">বিবরণ / নোট</label>
                <input
                  type="text"
                  placeholder="e.g. ১ম প্রান্তিক মূল্যায়ন"
                  value={examFormData.description || ''}
                  onChange={(e) => setExamFormData({ ...examFormData, description: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300"
                />
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsExamModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold"
                >
                  সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Marksheet Modal */}
      {selectedSummaryForPrint && (
        <PrintableMarksheet
          summary={selectedSummaryForPrint}
          settings={settings}
          onClose={() => setSelectedSummaryForPrint(null)}
          classHighestMarks={classHighestMarks}
        />
      )}

      {/* Printable Tabulation Sheet Modal */}
      {isTabulationModalOpen && selectedExam && (
        <PrintableTabulationSheet
          exam={selectedExam}
          className={currentClassName}
          subjects={classActiveSubjects}
          summaries={studentSummaries}
          settings={settings}
          onClose={() => setIsTabulationModalOpen(false)}
        />
      )}

      {/* Delete Subject Confirmation & Blocker Modal */}
      {deleteSubjectCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl animate-in zoom-in-95">
            {deleteSubjectCandidate.dependentMarksCount > 0 ? (
              // BLOCKED: Dependent marks exist
              <>
                <div className="flex items-center gap-3 text-rose-600">
                  <div className="p-3 rounded-2xl bg-rose-50 border border-rose-100 shrink-0">
                    <AlertTriangle className="w-6 h-6 text-rose-600" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">বিষয় ডিলিট করা সম্ভব নয় (Blocked)</h3>
                    <p className="text-xs text-rose-600 font-semibold">পরীক্ষার নম্বর ও ফলাফল বিদ্যমান</p>
                  </div>
                </div>

                <div className="space-y-2.5 text-xs text-slate-700 bg-rose-50/50 p-4 rounded-2xl border border-rose-100 leading-relaxed">
                  <p>
                    <strong className="text-slate-900">{deleteSubjectCandidate.subject.name}</strong> বিষয়ের অধীনে ইতিমধ্যে{' '}
                    <span className="font-bold text-rose-700">
                      {toBanglaNumber(deleteSubjectCandidate.dependentMarksCount)} টি পরীক্ষার ফলাফল ও নম্বর
                    </span>{' '}
                    রেকর্ড করা হয়েছে।
                  </p>
                  <p className="text-slate-600">
                    পূর্ববর্তী পরীক্ষা ও শিক্ষার্থীদের মার্কশিটের তথ্য অক্ষুণ্ণ রাখতে এই বিষয়টি ডাটাবেজ থেকে মুছে ফেলা যাবে না।
                  </p>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    onClick={() => setDeleteSubjectCandidate(null)}
                    className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer shadow-sm"
                  >
                    বুঝেছি, বন্ধ করুন
                  </button>
                </div>
              </>
            ) : (
              // ALLOWED: Clean confirmation dialog
              <>
                <div className="flex items-center gap-3 text-rose-600">
                  <div className="p-3 rounded-2xl bg-rose-50 border border-rose-100 shrink-0">
                    <Trash2 className="w-6 h-6 text-rose-600" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">বিষয় নিশ্চিত মুছে ফেলবেন?</h3>
                  </div>
                </div>

                <div className="text-xs text-slate-600 bg-slate-50 p-3.5 rounded-2xl border border-slate-100 leading-relaxed">
                  আপনি কি নিশ্চিতভাবে <strong className="text-slate-900">{deleteSubjectCandidate.subject.name}</strong> বিষয়টি কারিকুলাম ও ডাটাবেজ থেকে মুছে ফেলতে চান?
                </div>

                <div className="flex justify-end gap-3 pt-2 text-xs">
                  <button
                    onClick={() => setDeleteSubjectCandidate(null)}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 font-semibold hover:bg-slate-50 cursor-pointer"
                  >
                    বাতিল
                  </button>
                  <button
                    onClick={handleConfirmDeleteSubject}
                    className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer transition shadow-sm"
                  >
                    হ্যাঁ, স্থায়ীভাবে মুছুন
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
