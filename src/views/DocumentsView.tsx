import React, { useState, useEffect } from 'react';
import {
  FileText,
  Award,
  Scroll,
  FileCheck,
  Send,
  UserCheck,
  Calendar,
  MapPin,
  Sparkles,
  History,
  RotateCcw,
  Check,
  BookOpen,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  Filter,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AcademicDocumentData, DocumentType } from '../types';
import { PrintableDocument } from '../components/PrintableDocument';
import { sortClassesByPedagogicalOrder, toBanglaNumber } from '../utils/formatters';

export const DocumentsView: React.FC = () => {
  const { students, settings } = useApp();

  const [activeDocType, setActiveDocType] = useState<DocumentType>('transfer_certificate');
  const [selectedClassId, setSelectedClassId] = useState<string>('all');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [saveSuccessMsg, setSaveSuccessMsg] = useState(false);
  const [isFormatCustomizerOpen, setIsFormatCustomizerOpen] = useState(false);

  // Form State initialized with smart defaults
  const [formData, setFormData] = useState<AcademicDocumentData>({
    id: `doc_${Date.now()}`,
    docType: 'transfer_certificate',
    memoNo: `দিমাকি/ছাপ/${new Date().getFullYear()}/০১`,
    issueDate: new Date().toLocaleDateString('bn-BD', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }),
    studentId: '',
    studentName: 'ফারহান আহমেদ',
    studentNameEn: 'Farhan Ahmed',
    roll: '০১',
    classId: '',
    className: 'নার্সারী / শিশু শ্রেণি',
    sessionYear: String(new Date().getFullYear()),
    birthRegNo: '২০১৮১২৩৪৫৬৭৮৯০১২৩',
    dob: '১৫/০৪/২০১৮',
    fatherName: 'মাওলানা কামরুল ইসলাম',
    motherName: 'ফাতিমা বেগম',
    guardianPhone: '০১৮২৩১৮৬১৬৯',
    village: 'চেয়ারম্যান গলি খালপাড়',
    wardNo: '০১',
    postOffice: 'পতেঙ্গা',
    upazila: 'পতেঙ্গা',
    district: 'চট্টগ্রাম',
    conduct: 'অত্যন্ত প্রশংসনীয় ও সুবোধ',
    leaveReason: 'অভিভাবকের বাসস্থান পরিবর্তন ও উচ্চতর মাদরাসায় ভর্তি',
    duesStatus: 'সম্পূর্ণ পরিশোধিত ও নিষ্পন্ন',
    admissionDate: '০১/০১/২০২৪',
    examName: 'বার্ষিক চূড়ান্ত পরীক্ষা',
    gpaOrGrade: 'জিপিএ ৫.০০ (A+)',
    meritRank: '১',
    applicationSubject: 'ছাড়পত্র (TC) ও প্রশংসাপত্র পাওয়ার জন্য আবেদন',
    applicationBody:
      'আমার অভিভাবকের কর্মস্থল পরিবর্তন হওয়ায় আমাকে চট্টগ্রাম অন্যত্র স্থানান্তরিত হইতে হইতেছে। এমতাবস্থায় অন্যত্র উচ্চতর ক্লাসে যথাসময়ে ভর্তি হওয়ার স্বার্থে আমার একটি ছাড়পত্র ও প্রশংসাপত্র প্রদান করিতে সদয় মর্জি হয়।',
    applicantName: 'মাওলানা কামরুল ইসলাম (অভিভাবক)',
    // Certificate photo layout defaults
    certificateTitle: 'সনদপত্র',
    certificateExamPhrase: 'শ্রেণীর বার্ষিক পরীক্ষায় অংশ গ্রহণ করে জিপিএ',
    certificateAchievedPhrase: 'এর মধ্যে জিপিএ',
    certificateEndPhrase: 'অর্জন করেছে।',
    educationSecretaryTitle: 'শিক্ষা সচিব',
    headmasterTitle: 'প্রধান শিক্ষক',
    madrasaNameBnOverride: '',
    madrasaNameBnFont: 'sutonny_sushree_mj',
    madrasaNameBnSpacing: 'compact',
    madrasaNameEnOverride: '',
    madrasaAddressOverride: '',
    examPassingYear: '২০২৪ ইং',
    outOfGpa: '৫.০০',
    achievedGpa: '৪.০০',
    createdAt: Date.now(),
  });

  // Local storage history of previously generated documents
  const [historyList, setHistoryList] = useState<AcademicDocumentData[]>(() => {
    try {
      const saved = localStorage.getItem('darul_ihsan_documents_history');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Sync memo prefix when docType changes
  useEffect(() => {
    const year = new Date().getFullYear();
    const count = String(historyList.filter((d) => d.docType === activeDocType).length + 1).padStart(2, '0');
    let prefix = 'দিমাকি/ছাপ';
    let subject = 'ছাড়পত্র (TC) পাওয়ার জন্য আবেদন';

    if (activeDocType === 'testimonial') {
      prefix = 'দিমাকি/প্রত্য';
      subject = 'চারিত্রিক প্রত্যয়নপত্র পাওয়ার জন্য আবেদন';
    } else if (activeDocType === 'academic_certificate') {
      prefix = 'দিমাকি/সনদ';
      subject = 'শিক্ষাগত ফলাফল সনদপত্র পাওয়ার জন্য আবেদন';
    } else if (activeDocType === 'application') {
      prefix = 'দিমাকি/আবেদ';
      subject = 'জরুরি পারিবারিক কারণে ৩ দিনের ছুটির আবেদন';
    }

    setFormData((prev) => {
      const next: AcademicDocumentData = {
        ...prev,
        docType: activeDocType,
        memoNo: `${prefix}/${year}/${count}`,
        applicationSubject: prev.applicationSubject || subject,
      };

      if (activeDocType === 'academic_certificate') {
        next.certificateTitle = next.certificateTitle || 'সনদপত্র';
        next.certificateExamPhrase = next.certificateExamPhrase || 'শ্রেণীর বার্ষিক পরীক্ষায় অংশ গ্রহণ করে জিপিএ';
        next.certificateAchievedPhrase = next.certificateAchievedPhrase || 'এর মধ্যে জিপিএ';
        next.certificateEndPhrase = next.certificateEndPhrase || 'অর্জন করেছে।';
        next.educationSecretaryTitle = next.educationSecretaryTitle || 'শিক্ষা সচিব';
        next.headmasterTitle = next.headmasterTitle || 'প্রধান শিক্ষক';
        next.madrasaNameBnOverride = next.madrasaNameBnOverride || '';
        next.madrasaNameBnFont = next.madrasaNameBnFont || 'sutonny_sushree_mj';
        next.madrasaNameBnSpacing = next.madrasaNameBnSpacing || 'compact';
        next.madrasaNameEnOverride = next.madrasaNameEnOverride || '';
        next.madrasaAddressOverride = next.madrasaAddressOverride || '';
        next.examPassingYear = next.examPassingYear || '২০২৪ ইং';
        next.outOfGpa = next.outOfGpa || '৫.০০';
        next.achievedGpa = next.achievedGpa || '৪.০০';

        // Auto-seed with exact reference photo details if default sample is active
        if (!next.studentName || next.studentName === 'ফারহান আহমেদ' || next.studentName === 'মুহাম্মদ আরমান হোসেন') {
          next.studentName = 'ফাতেমা আক্তার সুফিয়া';
          next.fatherName = 'শরীফ হোসেন';
          next.motherName = 'পারুল আক্তার';
          next.upazila = 'ফরিদগঞ্জ';
          next.district = 'চাঁদপুর';
          next.roll = '০৬';
          next.className = '৫ম';
          next.dob = '২৫ - ১০ - ২০১১ ইং';
          next.issueDate = '১০ - ০২ - ২০২৫ ইং';
        }
      }

      return next;
    });
  }, [activeDocType, historyList]);

  // Handle student selection from dropdown with auto-fill
  const handleSelectStudent = (studentId: string) => {
    setSelectedStudentId(studentId);
    if (!studentId) return;

    const student = students.find((s) => s.id === studentId);
    if (!student) return;

    const matchedClass = settings.classes.find((c) => c.id === student.classId);
    const className = matchedClass ? matchedClass.name : student.classId;

    // Parse address if comma separated
    let village = student.address || 'চেয়ারম্যান গলি';
    let postOffice = 'পতেঙ্গা';
    let upazila = 'পতেঙ্গা';
    let district = 'চট্টগ্রাম';

    if (student.address && student.address.includes(',')) {
      const parts = student.address.split(',').map((p) => p.trim());
      if (parts[0]) village = parts[0];
      if (parts[1]) postOffice = parts[1];
      if (parts[2]) upazila = parts[2];
      if (parts[3]) district = parts[3];
    }

    setFormData((prev) => ({
      ...prev,
      studentId: student.id,
      studentName: student.name,
      studentNameEn: student.nameEn || '',
      roll: String(student.roll),
      classId: student.classId,
      className: className,
      fatherName: student.fatherName || prev.fatherName,
      motherName: student.motherName || prev.motherName,
      guardianPhone: student.guardianPhone || prev.guardianPhone,
      dob: student.dob ? toBanglaNumber(student.dob) : prev.dob,
      admissionDate: student.admissionDate ? toBanglaNumber(student.admissionDate) : prev.admissionDate,
      village: village,
      postOffice: postOffice,
      upazila: upazila,
      district: district,
    }));
  };

  // Quick Sample Data filler for fast testing
  const handleFillSample = () => {
    if (activeDocType === 'academic_certificate') {
      setFormData((prev) => ({
        ...prev,
        studentName: 'ফাতেমা আক্তার সুফিয়া',
        studentNameEn: 'Fatema Akhter Sufia',
        fatherName: 'শরীফ হোসেন',
        motherName: 'পারুল আক্তার',
        className: '৫ম',
        roll: '০৬',
        birthRegNo: '২০১১১২৩৪৫৬৭৮৯০১২৩',
        dob: '২৫ - ১০ - ২০১১ ইং',
        village: 'চেয়ারম্যানগলি',
        postOffice: 'পতেঙ্গা',
        upazila: 'ফরিদগঞ্জ',
        district: 'চাঁদপুর',
        examPassingYear: '২০২৪ ইং',
        outOfGpa: '৫.০০',
        achievedGpa: '৪.০০',
        issueDate: '১০ - ০২ - ২০২৫ ইং',
        certificateTitle: 'সনদপত্র',
        certificateExamPhrase: 'শ্রেণীর বার্ষিক পরীক্ষায় অংশ গ্রহণ করে জিপিএ',
        certificateAchievedPhrase: 'এর মধ্যে জিপিএ',
        certificateEndPhrase: 'অর্জন করেছে।',
        educationSecretaryTitle: 'শিক্ষা সচিব',
        headmasterTitle: 'প্রধান শিক্ষক',
        madrasaNameBnOverride: '',
        madrasaNameBnFont: 'sutonny_sushree_mj',
        madrasaNameBnSpacing: 'compact',
        madrasaNameEnOverride: '',
        madrasaAddressOverride: '',
      }));
      return;
    }

    setFormData((prev) => ({
      ...prev,
      studentName: 'মুহাম্মদ আরমান হোসেন',
      studentNameEn: 'Muhammad Arman Hossain',
      fatherName: 'মাওলানা ইলিয়াস আহমেদ',
      motherName: 'রিনা আক্তার',
      className: '৫ম শ্রেণি (হিফজুল কুরআন)',
      roll: '০৩',
      birthRegNo: '২০১৫১২৩৪৫৬৭৮৯১০২৫',
      dob: '১২/০৮/২০১৫',
      village: 'চেয়ারম্যান গলি খালপাড়',
      postOffice: 'পতেঙ্গা',
      upazila: 'পতেঙ্গা',
      district: 'চট্টগ্রাম',
      conduct: 'অত্যন্ত প্রশংসনীয় ও চরিত্রবান',
      leaveReason: 'উচ্চতর মাদরাসায় কাফিয়া জামাতে ভর্তির নিমিত্তে',
      duesStatus: 'সম্পূর্ণ পরিশোধিত ও নিষ্পত্তিপ্রাপ্ত',
      examName: 'বার্ষিক চূড়ান্ত পরীক্ষা',
      gpaOrGrade: 'জিপিএ ৫.০০ (মুমতাজ)',
      meritRank: '৩',
      applicationSubject: 'ছাড়পত্র ও চারিত্রিক প্রশংসাপত্র গ্রহণের আবেদন',
      applicationBody:
        'বিনীত নিবেদন এই যে, আমি অত্র মাদরাসার ৫ম শ্রেণির ছাত্র ছিলাম। বর্তমানে আমি অন্য মাদরাসায় উচ্চতর জামাতে ভর্তি নিশ্চিত করতে ইচ্ছুক। অতএব আমাকে একটি ছাড়পত্র ও প্রশংসাপত্র প্রদান করিলে চিরকৃতজ্ঞ থাকিব।',
    }));
  };

  // Save current document to local history
  const handleSaveToHistory = () => {
    const updated = [formData, ...historyList.filter((item) => item.id !== formData.id)].slice(0, 30);
    setHistoryList(updated);
    try {
      localStorage.setItem('darul_ihsan_documents_history', JSON.stringify(updated));
    } catch (e) {
      console.warn('Could not save history to localStorage:', e);
    }
    setSaveSuccessMsg(true);
    setTimeout(() => setSaveSuccessMsg(false), 3000);
  };

  // Handle class filter selection
  const handleSelectClassFilter = (newClassId: string) => {
    setSelectedClassId(newClassId);
    if (selectedStudentId) {
      const currentStudent = students.find((s) => s.id === selectedStudentId);
      if (currentStudent && newClassId !== 'all' && currentStudent.classId !== newClassId) {
        setSelectedStudentId('');
      }
    }
  };

  // Restore document from history
  const handleLoadFromHistory = (item: AcademicDocumentData) => {
    setFormData(item);
    setActiveDocType(item.docType);
    if (item.classId) {
      setSelectedClassId(item.classId);
    }
    if (item.studentId) {
      setSelectedStudentId(item.studentId);
    }
  };

  const sortedClasses = sortClassesByPedagogicalOrder(settings.classes || []);
  const classOrderMap = new Map(sortedClasses.map((c, idx) => [c.id, idx]));
  const studentsInSelectedClass = students
    .filter((s) => selectedClassId === 'all' || s.classId === selectedClassId)
    .slice()
    .sort((a, b) => {
      const ca = classOrderMap.get(a.classId) ?? 999;
      const cb = classOrderMap.get(b.classId) ?? 999;
      if (ca !== cb) return ca - cb;
      return (Number(a.roll) || 0) - (Number(b.roll) || 0);
    });

  return (
    <div className="space-y-6 pb-16">
      {/* View Header */}
      <div className="bg-white rounded-2xl p-5 shadow-xs border border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700 shadow-xs">
            <Scroll className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
              <span>ডকুমেন্ট ও সনদপত্র জেনারেটর</span>
              <span className="text-xs bg-emerald-100 text-emerald-800 font-bold px-2.5 py-0.5 rounded-full border border-emerald-200">
                A4 রেডি
              </span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 pt-0.5">
              ছাড়পত্র, প্রত্যয়নপত্র, শিক্ষাগত সনদপত্র ও আবেদনপত্র — মার্কশিটের অনুরূপ অফিশিয়াল লেআউটে তৈরি ও ১-ক্লিকে PDF
            </p>
          </div>
        </div>

        {/* Quick Stats & Sample Action */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleFillSample}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer border border-slate-200"
            title="পরীক্ষামূলক নমুনা তথ্য দিয়ে পূরণ করুন"
          >
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span>নমুনা তথ্য পূরণ</span>
          </button>

          <button
            onClick={handleSaveToHistory}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition cursor-pointer border border-blue-200"
            title="ডকুমেন্টটি হিস্টোরিতে সংরক্ষণ করুন"
          >
            {saveSuccessMsg ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" />
                <span>সংরক্ষিত ✓</span>
              </>
            ) : (
              <>
                <History className="w-4 h-4 text-blue-600" />
                <span>হিস্টোরিতে সেভ</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Document Template Selector Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-100 p-1.5 rounded-2xl border border-slate-200">
        <button
          onClick={() => setActiveDocType('transfer_certificate')}
          className={`flex items-center justify-center gap-2 py-3 px-3 rounded-xl font-black text-xs sm:text-sm transition-all cursor-pointer ${
            activeDocType === 'transfer_certificate'
              ? 'bg-[#0F2756] text-white shadow-md'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
          }`}
        >
          <FileCheck className="w-4 h-4" />
          <span>১. ছাড়পত্র (TC)</span>
        </button>

        <button
          onClick={() => setActiveDocType('testimonial')}
          className={`flex items-center justify-center gap-2 py-3 px-3 rounded-xl font-black text-xs sm:text-sm transition-all cursor-pointer ${
            activeDocType === 'testimonial'
              ? 'bg-[#0F2756] text-white shadow-md'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>২. প্রত্যয়নপত্র</span>
        </button>

        <button
          onClick={() => setActiveDocType('academic_certificate')}
          className={`flex items-center justify-center gap-2 py-3 px-3 rounded-xl font-black text-xs sm:text-sm transition-all cursor-pointer ${
            activeDocType === 'academic_certificate'
              ? 'bg-[#0F2756] text-white shadow-md'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
          }`}
        >
          <Scroll className="w-4 h-4" />
          <span>৩. সনদপত্র</span>
        </button>

        <button
          onClick={() => setActiveDocType('application')}
          className={`flex items-center justify-center gap-2 py-3 px-3 rounded-xl font-black text-xs sm:text-sm transition-all cursor-pointer ${
            activeDocType === 'application'
              ? 'bg-[#0F2756] text-white shadow-md'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
          }`}
        >
          <Send className="w-4 h-4" />
          <span>৪. আবেদনপত্র</span>
        </button>
      </div>

      {/* Main Two-Column Studio: Left Input Form + Right Real-time A4 Preview */}
      <div className={`grid grid-cols-1 ${activeDocType === 'academic_certificate' ? 'lg:grid-cols-12' : 'lg:grid-cols-12'} gap-6 items-start`}>
        {/* LEFT COLUMN: Input Form Controls */}
        <div className={`${activeDocType === 'academic_certificate' ? 'lg:col-span-4' : 'lg:col-span-5'} bg-white rounded-2xl p-5 shadow-xs border border-slate-200 space-y-4`}>
          {/* Class & Student Name Selectors in the Same Row */}
          <div className="grid grid-cols-2 gap-2">
            {/* শ্রেণি নির্বাচন */}
            <div className="relative flex items-center gap-1.5 px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50/80 hover:bg-slate-100/80 focus-within:bg-white focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-500/20 min-w-0 transition">
              <Filter className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span className="text-xs text-slate-600 font-bold shrink-0">শ্রেণি:</span>
              <select
                value={selectedClassId}
                onChange={(e) => handleSelectClassFilter(e.target.value)}
                aria-label="শ্রেণি নির্বাচন"
                className="w-full pr-4 text-xs font-bold text-slate-800 bg-transparent cursor-pointer focus:outline-none appearance-none truncate"
              >
                <option value="all">সকল শ্রেণি</option>
                {sortedClasses.map((c) => {
                  const count = students.filter((s) => s.classId === c.id).length;
                  return (
                    <option key={c.id} value={c.id}>
                      {c.name} ({toBanglaNumber(count)})
                    </option>
                  );
                })}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* নাম নির্বাচন */}
            <div className="relative flex items-center gap-1.5 px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50/80 hover:bg-slate-100/80 focus-within:bg-white focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-500/20 min-w-0 transition">
              <UserCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="text-xs text-slate-600 font-bold shrink-0">নাম:</span>
              <select
                value={selectedStudentId}
                onChange={(e) => handleSelectStudent(e.target.value)}
                aria-label="শিক্ষার্থীর নাম নির্বাচন"
                className="w-full pr-4 text-xs font-bold text-slate-800 bg-transparent cursor-pointer focus:outline-none appearance-none truncate"
              >
                <option value="">-- নির্বাচন করুন --</option>
                {studentsInSelectedClass.map((st) => {
                  const clsName = settings.classes.find((c) => c.id === st.classId)?.name;
                  return (
                    <option key={st.id} value={st.id}>
                      {toBanglaNumber(st.roll)}. {st.name}
                      {selectedClassId === 'all' && clsName ? ` (${clsName})` : ''}
                    </option>
                  );
                })}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* =========================================================================
             1. ACADEMIC CERTIFICATE SPECIFIC FORM (ছবির চাহিদা অনুযায়ী সজ্জিত)
             ========================================================================= */}
          {activeDocType === 'academic_certificate' ? (
            <div className="space-y-4">
              {/* SECTION 1: Main Certificate Fields */}
              <div className="space-y-3 bg-emerald-50/40 p-3.5 rounded-xl border border-emerald-200 shadow-2xs">

                {/* 1. Student Name */}
                <div className="space-y-1">
                  <label className="text-xs font-black text-slate-800">শিক্ষার্থীর নাম *</label>
                  <input
                    type="text"
                    value={formData.studentName}
                    onChange={(e) => setFormData({ ...formData, studentName: e.target.value })}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-black text-slate-900 focus:border-emerald-600 focus:outline-none"
                    placeholder="ফাতেমা আক্তার সুফিয়া"
                  />
                </div>

                {/* 2. Father and Mother Name */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">পিতার নাম *</label>
                    <input
                      type="text"
                      value={formData.fatherName}
                      onChange={(e) => setFormData({ ...formData, fatherName: e.target.value })}
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:border-emerald-600 focus:outline-none"
                      placeholder="শরীফ হোসেন"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">মাতার নাম *</label>
                    <input
                      type="text"
                      value={formData.motherName}
                      onChange={(e) => setFormData({ ...formData, motherName: e.target.value })}
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:border-emerald-600 focus:outline-none"
                      placeholder="পারুল আক্তার"
                    />
                  </div>
                </div>

                {/* 3. Upazila/Thana & District */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">উপজেলা / থানা *</label>
                    <input
                      type="text"
                      value={formData.upazila}
                      onChange={(e) => setFormData({ ...formData, upazila: e.target.value })}
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:border-emerald-600 focus:outline-none"
                      placeholder="ফরিদগঞ্জ"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">জেলা *</label>
                    <input
                      type="text"
                      value={formData.district}
                      onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:border-emerald-600 focus:outline-none"
                      placeholder="চাঁদপুর"
                    />
                  </div>
                </div>

                {/* 4. Roll, Class & Passing Year */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">রোল নম্বর *</label>
                    <input
                      type="text"
                      value={formData.roll}
                      onChange={(e) => setFormData({ ...formData, roll: e.target.value })}
                      className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs font-black text-slate-900 focus:border-emerald-600 focus:outline-none text-center"
                      placeholder="০৬"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">পাশের সন / সাল *</label>
                    <input
                      type="text"
                      value={formData.examPassingYear || (formData.sessionYear ? formData.sessionYear + ' ইং' : '২০২৪ ইং')}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          examPassingYear: e.target.value,
                          sessionYear: e.target.value.replace(/[^0-9০-৯]/g, ''),
                        })
                      }
                      className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs font-bold text-slate-900 focus:border-emerald-600 focus:outline-none text-center"
                      placeholder="২০২৪ ইং"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">শ্রেণি *</label>
                    <input
                      type="text"
                      value={formData.className}
                      onChange={(e) => setFormData({ ...formData, className: e.target.value })}
                      className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs font-bold text-slate-900 focus:border-emerald-600 focus:outline-none text-center"
                      placeholder="৫ম"
                    />
                  </div>
                </div>

                {/* 5. Total GPA Scale & Achieved GPA */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">মোট জিপিএ স্কেল</label>
                    <input
                      type="text"
                      value={formData.outOfGpa || '৫.০০'}
                      onChange={(e) => setFormData({ ...formData, outOfGpa: e.target.value })}
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:border-emerald-600 focus:outline-none text-center"
                      placeholder="৫.০০"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-black text-emerald-800">অর্জিত জিপিএ *</label>
                    <input
                      type="text"
                      value={formData.achievedGpa || '৪.০০'}
                      onChange={(e) => setFormData({ ...formData, achievedGpa: e.target.value })}
                      className="w-full bg-emerald-50/80 border-2 border-emerald-500 rounded-lg px-2.5 py-1.5 text-xs font-black text-emerald-950 focus:outline-none text-center"
                      placeholder="৪.০০"
                    />
                  </div>
                </div>

                {/* 6. DOB & Certificate Issue Date */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">তার জন্ম তারিখ *</label>
                    <input
                      type="text"
                      value={formData.dob}
                      onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:border-emerald-600 focus:outline-none"
                      placeholder="২৫ - ১০ - ২০১১ ইং"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">সনদ ইস্যুর তারিখ *</label>
                    <input
                      type="text"
                      value={formData.issueDate}
                      onChange={(e) => setFormData({ ...formData, issueDate: e.target.value })}
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:border-emerald-600 focus:outline-none"
                      placeholder="১০ - ০২ - ২০২৫ ইং"
                    />
                  </div>
                </div>
              </div>

              {/* SECTION 2: Red-Circled Default Boilerplate Phrases (লাল চিহ্নিত লেখার ডিফল্ট ফরমেট) */}
              <div className="border border-rose-300 bg-rose-50/40 rounded-xl overflow-hidden transition-all shadow-2xs">
                <button
                  type="button"
                  onClick={() => setIsFormatCustomizerOpen(!isFormatCustomizerOpen)}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between bg-rose-100/80 hover:bg-rose-100 text-rose-950 font-bold text-xs cursor-pointer transition"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-pulse"></span>
                    <span>লাল চিহ্নিত লেখার ডিফল্ট ফরম্যাট (প্রয়োজনে এডিট করুন)</span>
                  </div>
                  {isFormatCustomizerOpen ? <ChevronUp className="w-4 h-4 text-rose-800" /> : <ChevronDown className="w-4 h-4 text-rose-800" />}
                </button>

                {isFormatCustomizerOpen && (
                  <div className="p-3.5 space-y-3 bg-white text-xs border-t border-rose-200">
                    <p className="text-[11px] text-rose-800 font-semibold bg-rose-50/80 p-2 rounded-lg border border-rose-200 leading-relaxed">
                      💡 ছবিতে যে অংশগুলো লাল দাগ দিয়ে চিহ্নিত করা হয়েছে, সেগুলো নিচে ডিফল্ট ফরম্যাট আকারে সেট করা আছে। আপনার মাদরাসার নিয়মানুযায়ী কোনো শব্দ বা পদবী বদলাতে চাইলে এখান থেকে অনায়াসে এডিট করতে পারেন:
                    </p>

                    <div className="space-y-1">
                      <label className="font-bold text-slate-800">সনদ শিরোনাম (Default Title)</label>
                      <input
                        type="text"
                        value={formData.certificateTitle || 'সনদপত্র'}
                        onChange={(e) => setFormData({ ...formData, certificateTitle: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-900"
                        placeholder="সনদপত্র"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="font-bold text-slate-800">পরীক্ষার বিবরণ বাক্য (রোল ও সালের পর)</label>
                      <input
                        type="text"
                        value={formData.certificateExamPhrase || 'শ্রেণীর বার্ষিক পরীক্ষায় অংশ গ্রহণ করে জিপিএ'}
                        onChange={(e) => setFormData({ ...formData, certificateExamPhrase: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                        placeholder="শ্রেণীর বার্ষিক পরীক্ষায় অংশ গ্রহণ করে জিপিএ"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="font-bold text-slate-800">অর্জিত জিপিএ বাক্য</label>
                        <input
                          type="text"
                          value={formData.certificateAchievedPhrase || 'এর মধ্যে জিপিএ'}
                          onChange={(e) => setFormData({ ...formData, certificateAchievedPhrase: e.target.value })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                          placeholder="এর মধ্যে জিপিএ"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-bold text-slate-800">সমাপ্তি বাক্য</label>
                        <input
                          type="text"
                          value={formData.certificateEndPhrase || 'অর্জন করেছে।'}
                          onChange={(e) => setFormData({ ...formData, certificateEndPhrase: e.target.value })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                          placeholder="অর্জন করেছে।"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="font-bold text-slate-800">বাম স্বাক্ষর পদবী</label>
                        <input
                          type="text"
                          value={formData.educationSecretaryTitle || 'শিক্ষা সচিব'}
                          onChange={(e) => setFormData({ ...formData, educationSecretaryTitle: e.target.value })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-900"
                          placeholder="শিক্ষা সচিব"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-bold text-slate-800">ডান স্বাক্ষর পদবী</label>
                        <input
                          type="text"
                          value={formData.headmasterTitle || 'প্রধান শিক্ষক'}
                          onChange={(e) => setFormData({ ...formData, headmasterTitle: e.target.value })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-900"
                          placeholder="প্রধান শিক্ষক"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="font-bold text-slate-800">মাদরাসার নাম (বাংলা)</label>
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          {formData.madrasaNameBnFont === 'solaiman_lipi'
                            ? 'ফন্ট: সোলায়মানলিপি'
                            : formData.madrasaNameBnFont === 'ki_rag_korla_matra'
                            ? 'ফন্ট: কি রাগ করলা মাত্রা'
                            : 'ফন্ট: SutonnySushreeMJ'}
                        </span>
                      </div>
                      <input
                        type="text"
                        value={formData.madrasaNameBnOverride || ''}
                        onChange={(e) => setFormData({ ...formData, madrasaNameBnOverride: e.target.value })}
                        className={`w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 ${
                          formData.madrasaNameBnFont === 'solaiman_lipi'
                            ? 'font-solaiman'
                            : formData.madrasaNameBnFont === 'ki_rag_korla_matra'
                            ? 'font-rag-korla'
                            : 'font-sutonny-sushree'
                        }`}
                        placeholder={`সেটিংস থেকে অটো: ${settings.name || 'দারুল ইহসান মাদরাসা ও কিন্ডারগার্টেন'}`}
                      />
                      <div className="flex items-center gap-1.5 pt-0.5 flex-wrap">
                        <span className="text-[10.5px] text-slate-500 font-medium">ফন্ট নির্বাচন:</span>
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, madrasaNameBnFont: 'sutonny_sushree_mj' })}
                          className={`text-[10px] px-2 py-0.5 rounded font-bold transition flex items-center gap-1 ${
                            !formData.madrasaNameBnFont || formData.madrasaNameBnFont === 'sutonny_sushree_mj'
                              ? 'bg-emerald-600 text-white shadow-xs ring-1 ring-emerald-700'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {(!formData.madrasaNameBnFont || formData.madrasaNameBnFont === 'sutonny_sushree_mj') && '✓'} SutonnySushreeMJ
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, madrasaNameBnFont: 'ki_rag_korla_matra' })}
                          className={`text-[10px] px-2 py-0.5 rounded font-bold transition flex items-center gap-1 ${
                            formData.madrasaNameBnFont === 'ki_rag_korla_matra'
                              ? 'bg-emerald-600 text-white shadow-xs ring-1 ring-emerald-700'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {formData.madrasaNameBnFont === 'ki_rag_korla_matra' && '✓'} কি রাগ করলা মাত্রা (FontLipi)
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, madrasaNameBnFont: 'solaiman_lipi' })}
                          className={`text-[10px] px-2 py-0.5 rounded font-bold transition flex items-center gap-1 ${
                            formData.madrasaNameBnFont === 'solaiman_lipi'
                              ? 'bg-emerald-600 text-white shadow-xs ring-1 ring-emerald-700'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {formData.madrasaNameBnFont === 'solaiman_lipi' && '✓'} সোলায়মানলিপি
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5 pt-1 flex-wrap">
                        <span className="text-[10.5px] text-slate-500 font-medium">শব্দের গ্যাপ ও মাত্রা:</span>
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, madrasaNameBnSpacing: 'compact' })}
                          className={`text-[10px] px-2 py-0.5 rounded font-bold transition flex items-center gap-1 ${
                            formData.madrasaNameBnSpacing === 'compact' || !formData.madrasaNameBnSpacing
                              ? 'bg-blue-600 text-white shadow-xs ring-1 ring-blue-700'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {(formData.madrasaNameBnSpacing === 'compact' || !formData.madrasaNameBnSpacing) && '✓'} আঁটসাঁট স্বাভাবিক গ্যাপ (অখণ্ড মাত্রা)
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, madrasaNameBnSpacing: 'balanced' })}
                          className={`text-[10px] px-2 py-0.5 rounded font-bold transition flex items-center gap-1 ${
                            formData.madrasaNameBnSpacing === 'balanced'
                              ? 'bg-blue-600 text-white shadow-xs ring-1 ring-blue-700'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {formData.madrasaNameBnSpacing === 'balanced' && '✓'} মাঝারি গ্যাপ
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, madrasaNameBnSpacing: 'justified' })}
                          className={`text-[10px] px-2 py-0.5 rounded font-bold transition flex items-center gap-1 ${
                            formData.madrasaNameBnSpacing === 'justified'
                              ? 'bg-blue-600 text-white shadow-xs ring-1 ring-blue-700'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {formData.madrasaNameBnSpacing === 'justified' && '✓'} প্রসারিত গ্যাপ
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="font-bold text-slate-800">মাদরাসার নাম (ইংরেজি)</label>
                      <input
                        type="text"
                        value={formData.madrasaNameEnOverride || ''}
                        onChange={(e) => setFormData({ ...formData, madrasaNameEnOverride: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                        placeholder={`সেটিংস থেকে অটো: ${settings.englishName || 'Darul Ihsan Madrasah & Kindergarten'}`}
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <label className="font-bold text-slate-800">ঠিকানা ও মোবাইল নম্বর</label>
                        {(formData.madrasaNameBnOverride || formData.madrasaNameEnOverride || formData.madrasaAddressOverride) && (
                          <button
                            type="button"
                            onClick={() =>
                              setFormData({
                                ...formData,
                                madrasaNameBnOverride: '',
                                madrasaNameEnOverride: '',
                                madrasaAddressOverride: '',
                              })
                            }
                            className="text-[10px] text-blue-600 hover:underline font-bold cursor-pointer"
                          >
                            সেটিংস অনুযায়ী অটো করুন
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        value={formData.madrasaAddressOverride || ''}
                        onChange={(e) => setFormData({ ...formData, madrasaAddressOverride: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                        placeholder={`সেটিংস থেকে অটো: ${
                          settings.address
                            ? `${settings.address}${settings.phone ? `। মোবাইল: ${toBanglaNumber(settings.phone)}` : ''}`
                            : 'চেয়ারম্যানগলি, খালপাড়, পতেঙ্গা, চট্টগ্রাম। মোবাইল: ০১৮২৩১৮৬১৬৯, ০১৮২৬৫৩২৬০৪'
                        }`}
                      />
                      <p className="text-[10px] text-slate-500">
                        খালি রাখলে সেটিংস ও ব্যাকআপ মেনুর নাম, ঠিকানা ও মোবাইল নম্বর স্বয়ংক্রিয়ভাবে সব সনদ ও ডকুমেন্টে চলে আসবে।
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* =========================================================================
               2. STANDARD TC / TESTIMONIAL / APPLICATION FORM
               ========================================================================= */
            <div className="space-y-4">
              {/* Primary Student & Family Identity */}
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2 space-y-1">
                  <label className="text-xs font-bold text-slate-700">শিক্ষার্থীর নাম (বাংলায়) *</label>
                  <input
                    type="text"
                    value={formData.studentName}
                    onChange={(e) => setFormData({ ...formData, studentName: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                    placeholder="যেমন: ফারহান আহমেদ"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">পিতার নাম *</label>
                  <input
                    type="text"
                    value={formData.fatherName}
                    onChange={(e) => setFormData({ ...formData, fatherName: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                    placeholder="পিতার নাম"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">মাতার নাম *</label>
                  <input
                    type="text"
                    value={formData.motherName}
                    onChange={(e) => setFormData({ ...formData, motherName: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                    placeholder="মাতার নাম"
                  />
                </div>
              </div>

              {/* Class, Roll & Session */}
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">শ্রেণি *</label>
                  <input
                    type="text"
                    value={formData.className}
                    onChange={(e) => setFormData({ ...formData, className: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                    placeholder="যেমন: শিশু শ্রেণি"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">রোল নম্বর *</label>
                  <input
                    type="text"
                    value={formData.roll}
                    onChange={(e) => setFormData({ ...formData, roll: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                    placeholder="যেমন: ০১"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">শিক্ষাবর্ষ</label>
                  <input
                    type="text"
                    value={formData.sessionYear}
                    onChange={(e) => setFormData({ ...formData, sessionYear: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                    placeholder="২০২৬"
                  />
                </div>
              </div>

              {/* Birth Registration No & Date of Birth */}
              <div className="grid grid-cols-2 gap-3 bg-amber-50/60 p-3 rounded-xl border border-amber-200">
                <div className="space-y-1">
                  <label className="text-xs font-black text-amber-900 flex items-center gap-1">
                    <span>জন্মনিবন্ধন নম্বর (BRN) *</span>
                  </label>
                  <input
                    type="text"
                    value={formData.birthRegNo}
                    onChange={(e) => setFormData({ ...formData, birthRegNo: e.target.value })}
                    className="w-full bg-white border border-amber-300 rounded-lg px-3 py-1.5 text-xs font-mono font-black text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500"
                    placeholder="১৭ ডিজিট জন্মনিবন্ধন নং"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-black text-amber-900 flex items-center gap-1">
                    <span>জন্ম তারিখ *</span>
                  </label>
                  <input
                    type="text"
                    value={formData.dob}
                    onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                    className="w-full bg-white border border-amber-300 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500"
                    placeholder="যেমন: ১৫/০৪/২০১৮"
                  />
                </div>
              </div>

              {/* Address Breakdown Fields */}
              <div className="space-y-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 pb-1 border-b border-slate-200">
                  <MapPin className="w-3.5 h-3.5 text-blue-600" />
                  <span>স্থায়ী ঠিকানা সংক্রান্ত নির্দিষ্ট ফিল্ডস:</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600">গ্রাম / পাড়া / মহল্লা *</label>
                    <input
                      type="text"
                      value={formData.village}
                      onChange={(e) => setFormData({ ...formData, village: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-blue-500 focus:outline-none"
                      placeholder="যেমন: চেয়ারম্যান গলি"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600">ওয়ার্ড নং</label>
                    <input
                      type="text"
                      value={formData.wardNo ?? '০১'}
                      onChange={(e) => setFormData({ ...formData, wardNo: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-blue-500 focus:outline-none"
                      placeholder="যেমন: ০৫"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600">ডাকঘর / পোস্ট অফিস *</label>
                    <input
                      type="text"
                      value={formData.postOffice}
                      onChange={(e) => setFormData({ ...formData, postOffice: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-blue-500 focus:outline-none"
                      placeholder="যেমন: পতেঙ্গা"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600">থানা / উপজেলা *</label>
                    <input
                      type="text"
                      value={formData.upazila}
                      onChange={(e) => setFormData({ ...formData, upazila: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-blue-500 focus:outline-none"
                      placeholder="যেমন: পতেঙ্গা"
                    />
                  </div>

                  <div className="col-span-2 space-y-1">
                    <label className="text-[11px] font-bold text-slate-600">জেলা *</label>
                    <input
                      type="text"
                      value={formData.district}
                      onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-blue-500 focus:outline-none"
                      placeholder="যেমন: চট্টগ্রাম"
                    />
                  </div>
                </div>
              </div>

              {/* Memo / Ref No & Issue Date */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">স্মারক নম্বর *</label>
                  <input
                    type="text"
                    value={formData.memoNo}
                    onChange={(e) => setFormData({ ...formData, memoNo: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-mono font-bold text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                    placeholder="দিমাকি/২০২৬/০১"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">প্রদানের তারিখ *</label>
                  <input
                    type="text"
                    value={formData.issueDate}
                    onChange={(e) => setFormData({ ...formData, issueDate: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                    placeholder="০৭ নভেম্বর, ২০২৬"
                  />
                </div>
              </div>

              {/* Transfer Certificate specific fields */}
              {activeDocType === 'transfer_certificate' && (
                <div className="space-y-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-xs font-bold text-slate-800">ছাড়পত্র সম্পর্কিত তথ্য:</p>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600">মাদরাসা ছাড়ার কারণ</label>
                    <input
                      type="text"
                      value={formData.leaveReason}
                      onChange={(e) => setFormData({ ...formData, leaveReason: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                      placeholder="যেমন: অভিভাবকের বাসস্থান পরিবর্তন ও উচ্চতর মাদরাসায় ভর্তি"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600">আচরণগত মূল্যায়ন</label>
                      <input
                        type="text"
                        value={formData.conduct}
                        onChange={(e) => setFormData({ ...formData, conduct: e.target.value })}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                        placeholder="অত্যন্ত প্রশংসনীয় ও সন্তোষজনক"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600">পাওনাদি অবস্থা</label>
                      <input
                        type="text"
                        value={formData.duesStatus}
                        onChange={(e) => setFormData({ ...formData, duesStatus: e.target.value })}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                        placeholder="সম্পূর্ণ পরিশোধিত ও নিষ্পন্ন"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Testimonial specific fields */}
              {activeDocType === 'testimonial' && (
                <div className="space-y-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <label className="text-xs font-bold text-slate-800">চারিত্রিক প্রশংসামূলক মন্তব্য</label>
                  <input
                    type="text"
                    value={formData.conduct}
                    onChange={(e) => setFormData({ ...formData, conduct: e.target.value })}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                    placeholder="উত্তম, নীতিপরায়ণ ও চরিত্রবান"
                  />
                </div>
              )}

              {/* Application specific fields */}
              {activeDocType === 'application' && (
                <div className="space-y-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-xs font-bold text-slate-800">আবেদনের বিবরণ:</p>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600">আবেদনের বিষয় *</label>
                    <input
                      type="text"
                      value={formData.applicationSubject}
                      onChange={(e) => setFormData({ ...formData, applicationSubject: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                      placeholder="যেমন: ৩ দিনের ছুটির জন্য আবেদন"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600">আবেদনের মূল বক্তব্য</label>
                    <textarea
                      rows={3}
                      value={formData.applicationBody}
                      onChange={(e) => setFormData({ ...formData, applicationBody: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none leading-relaxed"
                      placeholder="বিস্তারিত বক্তব্য লিখুন..."
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600">আবেদনকারীর নাম ও পরিচয়</label>
                    <input
                      type="text"
                      value={formData.applicantName}
                      onChange={(e) => setFormData({ ...formData, applicantName: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                      placeholder="মাওলানা কামরুল ইসলাম (অভিভাবক)"
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Real-Time High-Resolution A4 Preview (Expanded width for Landscape Certificate) */}
        <div className={`${activeDocType === 'academic_certificate' ? 'lg:col-span-8' : 'lg:col-span-7'} flex flex-col w-full min-w-0 max-w-full overflow-hidden`}>
          <PrintableDocument data={formData} settings={settings} />
        </div>
      </div>

      {/* BOTTOM SECTION: Previously Generated Documents History */}
      {historyList.length > 0 && (
        <div className="bg-white rounded-2xl p-5 shadow-xs border border-slate-200 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
              <History className="w-4 h-4 text-blue-600" />
              <span>সম্প্রতি প্রস্তুতকৃত ডকুমেন্টসমূহ ({toBanglaNumber(historyList.length)}টি সংরক্ষিত)</span>
            </h3>
            <span className="text-[11px] text-slate-400">ক্লিক করে যেকোনো পূর্ববর্তী ডকুমেন্ট পুনরায় খুলুন বা প্রিন্ট করুন</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {historyList.map((doc) => (
              <div
                key={doc.id}
                onClick={() => handleLoadFromHistory(doc)}
                className="p-3 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/50 transition cursor-pointer flex flex-col justify-between group"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-blue-100 text-blue-800">
                      {doc.docType === 'transfer_certificate'
                        ? 'ছাড়পত্র'
                        : doc.docType === 'testimonial'
                        ? 'প্রত্যয়নপত্র'
                        : doc.docType === 'academic_certificate'
                        ? 'সনদপত্র'
                        : 'আবেদনপত্র'}
                    </span>
                    <span className="text-[10.5px] font-mono text-slate-400">{doc.memoNo}</span>
                  </div>
                  <p className="font-bold text-slate-900 text-xs sm:text-sm group-hover:text-blue-700 transition">
                    {doc.studentName}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    শ্রেণি: {doc.className} | রোল: {toBanglaNumber(doc.roll || '—')}
                  </p>
                </div>
                <div className="pt-2 mt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
                  <span>{doc.issueDate}</span>
                  <span className="text-blue-600 font-bold group-hover:underline">লোড করুন →</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
