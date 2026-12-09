import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { SyllabusItem, QuestionPatternItem } from '../types';
import { getDefaultSyllabus } from '../utils/defaultSyllabus';
import { toBanglaNumber, getRunningAcademicYear, sortExamsCanonicalOrder } from '../utils/formatters';
import { PrintableSyllabus } from '../components/PrintableSyllabus';
import {
  BookOpen,
  Plus,
  Printer,
  Search,
  Filter,
  Edit2,
  Trash2,
  CheckCircle2,
  HelpCircle,
  FileText,
  RotateCcw,
  Sparkles,
  Layers,
  Award,
  ChevronRight,
  BookMarked,
  ListOrdered,
  Percent,
  X,
  Save,
} from 'lucide-react';

const SYLLABUS_STORAGE_KEY = 'darul_ihsan_syllabus_data';

export const SyllabusView: React.FC = () => {
  const { settings, subjects: appSubjects, exams: appExams, userRole, hasPermission } = useApp();

  const [syllabusList, setSyllabusList] = useState<SyllabusItem[]>(() => {
    try {
      const saved = localStorage.getItem(SYLLABUS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.error('Failed to parse syllabus cache', e);
    }
    return getDefaultSyllabus();
  });

  const canEdit = userRole === 'admin' || hasPermission('manage_syllabus') || hasPermission('manage_subjects');

  // Active filters
  const classes = useMemo(() => settings.classes || [], [settings.classes]);
  const [selectedClassId, setSelectedClassId] = useState<string>(() => classes[0]?.id || 'nurani_shishu');
  const [selectedExamId, setSelectedExamId] = useState<string>('exam_term_1');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Print modal state
  const [isPrintModalOpen, setIsPrintModalOpen] = useState<boolean>(false);

  // Edit / Add modal state
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<SyllabusItem | null>(null);

  // Form state
  const [formSubjectName, setFormSubjectName] = useState('');
  const [formBookName, setFormBookName] = useState('');
  const [formCoverage, setFormCoverage] = useState('');
  const [formTopicsText, setFormTopicsText] = useState('');
  const [formWrittenMarks, setFormWrittenMarks] = useState<number>(70);
  const [formOralMarks, setFormOralMarks] = useState<number>(20);
  const [formAssignmentMarks, setFormAssignmentMarks] = useState<number>(10);
  const [formPassMarks, setFormPassMarks] = useState<number>(33);
  const [formInstructions, setFormInstructions] = useState('');
  const [formQuestionPatterns, setFormQuestionPatterns] = useState<QuestionPatternItem[]>([
    { type: 'সংক্ষিপ্ত প্রশ্নোত্তর', count: '৫টি প্রশ্ন', marks: 20 },
    { type: 'বর্ণনামূলক প্রশ্ন', count: '৩টি প্রশ্ন', marks: 30 },
    { type: 'শূন্যস্থান / সঠিক উত্তর', count: '১০টি', marks: 20 },
    { type: 'মৌখিক পাঠ ও আবৃত্তি', count: 'মৌখিক', marks: 20 },
  ]);

  // Persist whenever syllabusList changes
  useEffect(() => {
    try {
      localStorage.setItem(SYLLABUS_STORAGE_KEY, JSON.stringify(syllabusList));
      window.dispatchEvent(new CustomEvent('syllabus_updated', { detail: syllabusList }));
    } catch (e) {
      console.error('Failed to save syllabus to localStorage', e);
    }
  }, [syllabusList]);

  // Exam list in strict canonical order: 1st Term, 2nd Term / Half-Yearly, Annual
  const availableExams = useMemo(() => {
    if (appExams && appExams.length > 0) {
      return sortExamsCanonicalOrder(appExams);
    }
    return [
      { id: 'exam_term_1', name: '১ম সাময়িক পরীক্ষা', academicYear: '২০২৬' },
      { id: 'exam_term_2', name: '২য় সাময়িক / অর্ধবার্ষিক পরীক্ষা', academicYear: '২০২৬' },
      { id: 'exam_annual', name: 'বার্ষিক পরীক্ষা', academicYear: '২০২৬' },
    ];
  }, [appExams]);

  const selectedClassName = useMemo(() => {
    return classes.find((c) => c.id === selectedClassId)?.name || selectedClassId;
  }, [classes, selectedClassId]);

  const selectedExamName = useMemo(() => {
    return availableExams.find((e) => e.id === selectedExamId)?.name || '১ম সাময়িক পরীক্ষা';
  }, [availableExams, selectedExamId]);

  // Filtered syllabus items
  const filteredItems = useMemo(() => {
    return syllabusList.filter((item) => {
      const matchClass = item.classId === selectedClassId;
      const matchExam = item.examId === selectedExamId;
      if (!matchClass || !matchExam) return false;

      if (!searchQuery.trim()) return true;
      const query = searchQuery.toLowerCase().trim();
      return (
        item.subjectName.toLowerCase().includes(query) ||
        (item.bookName && item.bookName.toLowerCase().includes(query)) ||
        item.syllabusCoverage.toLowerCase().includes(query) ||
        item.topics.some((t) => t.toLowerCase().includes(query))
      );
    });
  }, [syllabusList, selectedClassId, selectedExamId, searchQuery]);

  // Totals
  const totalFullMarks = useMemo(() => {
    return filteredItems.reduce((acc, curr) => acc + (curr.marksDistribution?.totalMarks || 100), 0);
  }, [filteredItems]);

  const totalWrittenMarks = useMemo(() => {
    return filteredItems.reduce((acc, curr) => acc + (curr.marksDistribution?.written || 0), 0);
  }, [filteredItems]);

  const totalOralMarks = useMemo(() => {
    return filteredItems.reduce((acc, curr) => acc + (curr.marksDistribution?.oral || 0), 0);
  }, [filteredItems]);

  // Reset to default
  const handleResetToDefault = () => {
    if (window.confirm('আপনি কি পূর্বনির্ধারিত আদর্শ সিলেবাস পুনরায় লোড করতে চান?')) {
      const defaults = getDefaultSyllabus();
      setSyllabusList(defaults);
      localStorage.setItem(SYLLABUS_STORAGE_KEY, JSON.stringify(defaults));
    }
  };

  // Open Add modal
  const handleOpenAddModal = () => {
    setEditingItem(null);
    setFormSubjectName('');
    setFormBookName('');
    setFormCoverage('');
    setFormTopicsText('');
    setFormWrittenMarks(70);
    setFormOralMarks(20);
    setFormAssignmentMarks(10);
    setFormPassMarks(33);
    setFormInstructions('');
    setFormQuestionPatterns([
      { type: 'সংক্ষিপ্ত প্রশ্নোত্তর', count: '৫টি', marks: 25 },
      { type: 'রচনামূলক প্রশ্ন', count: '২টি', marks: 25 },
      { type: 'বহুনির্বাচনী / শূন্যস্থান', count: '১০টি', marks: 20 },
      { type: 'মৌখিক পাঠ ও ক্বিরাত', count: 'মৌখিক', marks: 20 },
    ]);
    setIsModalOpen(true);
  };

  // Open Edit modal
  const handleOpenEditModal = (item: SyllabusItem) => {
    setEditingItem(item);
    setFormSubjectName(item.subjectName);
    setFormBookName(item.bookName || '');
    setFormCoverage(item.syllabusCoverage || '');
    setFormTopicsText((item.topics || []).join('\n'));
    setFormWrittenMarks(item.marksDistribution?.written || 70);
    setFormOralMarks(item.marksDistribution?.oral || 20);
    setFormAssignmentMarks(item.marksDistribution?.practicalOrAssignment || 10);
    setFormPassMarks(item.marksDistribution?.passMarks || 33);
    setFormInstructions(item.specialInstructions || '');
    setFormQuestionPatterns(
      item.questionPatterns && item.questionPatterns.length > 0
        ? [...item.questionPatterns]
        : [{ type: 'লিখিত পরীক্ষা', count: 'পূর্ণ প্রশ্ন', marks: 70 }]
    );
    setIsModalOpen(true);
  };

  // Delete item
  const handleDeleteItem = (id: string) => {
    if (window.confirm('আপনি কি এই বিষয়ের সিলেবাসটি মুছে ফেলতে চান?')) {
      setSyllabusList((prev) => prev.filter((item) => item.id !== id));
    }
  };

  // Save modal
  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formSubjectName.trim()) {
      alert('অনুগ্রহ করে বিষয়ের নাম লিখুন।');
      return;
    }
    if (!formCoverage.trim()) {
      alert('অনুগ্রহ করে কতটুকু পড়ানো হবে বা অধ্যায় লিখুন।');
      return;
    }

    const topicsArray = formTopicsText
      .split('\n')
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    const calculatedTotal = formWrittenMarks + formOralMarks + formAssignmentMarks;

    const newItem: SyllabusItem = {
      id: editingItem ? editingItem.id : `syl_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      madrasaId: settings.madrasaId || 'madrasa_2',
      classId: selectedClassId,
      examId: selectedExamId,
      subjectId: editingItem?.subjectId || `sub_${Date.now()}`,
      subjectName: formSubjectName.trim(),
      bookName: formBookName.trim() || undefined,
      syllabusCoverage: formCoverage.trim(),
      topics: topicsArray,
      questionPatterns: formQuestionPatterns.filter((qp) => qp.type.trim().length > 0),
      marksDistribution: {
        written: formWrittenMarks,
        oral: formOralMarks,
        practicalOrAssignment: formAssignmentMarks,
        totalMarks: calculatedTotal || 100,
        passMarks: formPassMarks,
      },
      specialInstructions: formInstructions.trim() || undefined,
      updatedAt: Date.now(),
    };

    if (editingItem) {
      setSyllabusList((prev) => prev.map((item) => (item.id === editingItem.id ? newItem : item)));
    } else {
      setSyllabusList((prev) => [...prev, newItem]);
    }

    setIsModalOpen(false);
  };

  // Manage question pattern rows
  const handleAddQuestionPattern = () => {
    setFormQuestionPatterns((prev) => [...prev, { type: '', count: '', marks: 10 }]);
  };

  const handleUpdateQuestionPattern = (index: number, field: keyof QuestionPatternItem, value: any) => {
    setFormQuestionPatterns((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const handleRemoveQuestionPattern = (index: number) => {
    setFormQuestionPatterns((prev) => prev.filter((_, idx) => idx !== index));
  };

  return (
    <div className="space-y-5 animate-in fade-in pb-12 font-sans text-slate-800">
      {/* Top Banner & Header */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-800 text-white flex items-center justify-center shrink-0 shadow-md">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[11px] font-bold border border-emerald-200 mb-1">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                <span>পাঠ পরিকল্পনা ও মূল্যায়ন কাঠামো</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 font-solaiman leading-tight">
                সিলেবাস ও কারিকুলাম ব্যবস্থাপনা
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 font-normal mt-0.5">
                ১ম সাময়িক, ২য় সাময়িক ও বার্ষিক পরীক্ষার বিষয়ভিত্তিক পাঠ্যসূচি, প্রশ্নের ধরন ও নম্বর বণ্টন
              </p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setIsPrintModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold transition cursor-pointer shadow-xs"
            >
              <Printer className="w-4 h-4" />
              <span>সিলেবাস প্রিন্ট ও PDF</span>
            </button>

            {canEdit && (
              <button
                onClick={handleOpenAddModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold transition cursor-pointer shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>নতুন বিষয় যোগ করুন</span>
              </button>
            )}

            <button
              onClick={handleResetToDefault}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition cursor-pointer"
              title="আদর্শ সিলেবাস পুনরায় লোড করুন"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Exam Selection Dropdown & Search */}
        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <span className="text-xs font-bold text-slate-700 shrink-0">পরীক্ষা নির্বাচন:</span>
            <div className="relative w-full sm:w-72">
              <select
                value={selectedExamId}
                onChange={(e) => setSelectedExamId(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-white focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700 font-bold text-xs sm:text-sm text-slate-900 cursor-pointer transition shadow-2xs"
              >
                {availableExams.map((exam) => (
                  <option key={exam.id} value={exam.id}>
                    {exam.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quick search input */}
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="বিষয় বা পাঠ্যসূচি খুঁজুন..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Class Selector Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
        {classes.map((cls) => {
          const isSelected = cls.id === selectedClassId;
          const countInClass = syllabusList.filter((s) => s.classId === cls.id && s.examId === selectedExamId).length;
          return (
            <button
              key={cls.id}
              onClick={() => setSelectedClassId(cls.id)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap border shrink-0 flex items-center gap-2 ${
                isSelected
                  ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <span>{cls.name}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                  isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {toBanglaNumber(countInClass)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Overview Metric Stats Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
          <span className="text-[11px] text-slate-500 block font-semibold">নির্ধারিত বিষয়</span>
          <span className="text-lg sm:text-xl font-black text-slate-900">
            {toBanglaNumber(filteredItems.length)} টি বিষয়
          </span>
        </div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
          <span className="text-[11px] text-emerald-700 block font-semibold">মোট পরীক্ষার নম্বর</span>
          <span className="text-lg sm:text-xl font-black text-emerald-800">
            {toBanglaNumber(totalFullMarks)} নম্বর
          </span>
        </div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
          <span className="text-[11px] text-blue-700 block font-semibold">লিখিত নম্বর বণ্টন</span>
          <span className="text-lg sm:text-xl font-black text-blue-800">
            {toBanglaNumber(totalWrittenMarks)} নম্বর
          </span>
        </div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
          <span className="text-[11px] text-teal-700 block font-semibold">মৌখিক ও ক্লাস টেস্ট</span>
          <span className="text-lg sm:text-xl font-black text-teal-800">
            {toBanglaNumber(totalOralMarks)} নম্বর
          </span>
        </div>
      </div>

      {/* Subject Syllabus Cards List */}
      {filteredItems.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <BookOpen className="w-7 h-7" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-800">
              {selectedClassName} এর জন্য কোনো সিলেবাস পাওয়া যায়নি
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
              {selectedExamName} এ এই শ্রেণির জন্য এখনো কোনো বিষয়ের পাঠ্যসূচি বা নম্বর বণ্টন যোগ করা হয়নি।
            </p>
          </div>
          <div className="pt-2 flex justify-center gap-3">
            {canEdit && (
              <button
                onClick={handleOpenAddModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold transition cursor-pointer shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>নতুন বিষয় যোগ করুন</span>
              </button>
            )}
            <button
              onClick={handleResetToDefault}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>নমুনা সিলেবাস লোড করুন</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredItems.map((item, index) => {
            const calculatedTotal =
              (item.marksDistribution?.written || 0) +
              (item.marksDistribution?.oral || 0) +
              (item.marksDistribution?.practicalOrAssignment || 0);

            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-xs transition overflow-hidden"
              >
                {/* Subject Header Bar */}
                <div className="bg-gradient-to-r from-slate-50 to-white p-4 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-xl bg-emerald-800 text-white font-bold flex items-center justify-center text-xs shadow-2xs">
                      {toBanglaNumber(index + 1)}
                    </span>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-black text-slate-900 font-solaiman">{item.subjectName}</h3>
                        {item.bookName && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-lg border border-slate-200">
                            <BookMarked className="w-3 h-3 text-slate-500" />
                            <span>{item.bookName}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="text-right">
                      <span className="text-[11px] text-slate-500 block font-medium">পূর্ণমান ও পাস</span>
                      <span className="text-xs font-black text-emerald-900">
                        ১০০ নম্বরে পাস {toBanglaNumber(item.marksDistribution?.passMarks || 33)}
                      </span>
                    </div>

                    {canEdit && (
                      <div className="flex items-center gap-1 ml-2 border-l border-slate-200 pl-2">
                        <button
                          onClick={() => handleOpenEditModal(item)}
                          className="p-1.5 rounded-lg hover:bg-slate-100 text-blue-700 transition cursor-pointer"
                          title="সম্পাদনা করুন"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteItem(item.id)}
                          className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600 transition cursor-pointer"
                          title="মুছে ফেলুন"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Subject Body Details */}
                <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
                  {/* Left Column: Syllabus Coverage & Topics */}
                  <div className="lg:col-span-7 space-y-3.5">
                    {/* Coverage Banner */}
                    <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200/80">
                      <div className="flex items-center gap-1.5 text-blue-900 text-xs font-bold mb-1">
                        <FileText className="w-4 h-4 text-blue-700" />
                        <span>কতটুকু পড়ানো হবে / পাঠ্যসূচি সীমা:</span>
                      </div>
                      <p className="text-xs sm:text-sm font-black text-slate-900 font-solaiman leading-relaxed">
                        {item.syllabusCoverage}
                      </p>
                    </div>

                    {/* Topics List */}
                    {item.topics && item.topics.length > 0 && (
                      <div>
                        <span className="text-xs font-bold text-slate-700 block mb-1.5 flex items-center gap-1">
                          <ListOrdered className="w-3.5 h-3.5 text-emerald-700" />
                          <span>মূল পাঠ্যসূচি ও অধ্যায় বিস্তারিত:</span>
                        </span>
                        <div className="grid grid-cols-1 gap-1.5">
                          {item.topics.map((topic, tIdx) => (
                            <div
                              key={tIdx}
                              className="text-xs text-slate-800 bg-slate-50/80 px-3 py-1.5 rounded-lg border border-slate-200/60 flex items-start gap-2 font-medium"
                            >
                              <span className="text-emerald-700 font-bold mt-0.5">•</span>
                              <span className="leading-snug">{topic}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Special Instructions */}
                    {item.specialInstructions && (
                      <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/70 text-xs text-amber-900">
                        <span className="font-bold block mb-0.5 text-[11px] text-amber-800">
                          শিক্ষক ও শিক্ষার্থীর জন্য বিশেষ নির্দেশনা:
                        </span>
                        <p className="leading-relaxed">{item.specialInstructions}</p>
                      </div>
                    )}
                  </div>

                  {/* Right Column: Question Pattern & Marks Distribution */}
                  <div className="lg:col-span-5 space-y-3">
                    {/* Question Pattern Box */}
                    <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                      <div className="bg-slate-100 px-3 py-2 border-b border-slate-200 flex items-center justify-between text-xs font-bold text-slate-700">
                        <span className="flex items-center gap-1">
                          <HelpCircle className="w-3.5 h-3.5 text-blue-700" />
                          <span>প্রশ্নের ধরণ ও নম্বর কাঠামো</span>
                        </span>
                        <span className="text-[10px] text-slate-500 font-semibold">পরীক্ষার প্রশ্নপত্র</span>
                      </div>

                      <div className="p-2.5 divide-y divide-slate-100">
                        {item.questionPatterns && item.questionPatterns.length > 0 ? (
                          item.questionPatterns.map((qp, qIdx) => (
                            <div key={qIdx} className="py-1.5 flex items-center justify-between text-xs">
                              <div>
                                <span className="font-bold text-slate-800 block text-xs">{qp.type}</span>
                                {qp.count && (
                                  <span className="text-[11px] text-slate-500 block font-normal">{qp.count}</span>
                                )}
                              </div>
                              <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 font-black text-xs whitespace-nowrap">
                                {toBanglaNumber(qp.marks)} নম্বর
                              </span>
                            </div>
                          ))
                        ) : (
                          <div className="py-2 text-center text-slate-400 text-xs">প্রশ্ন কাঠামো নির্ধারিত নেই</div>
                        )}
                      </div>
                    </div>

                    {/* Marks Distribution Bars */}
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                        <span className="flex items-center gap-1">
                          <Percent className="w-3.5 h-3.5 text-emerald-700" />
                          <span>নম্বর বণ্টন ও মূল্যায়ন পদ্ধতি</span>
                        </span>
                        <span className="text-emerald-900 font-black">
                          মোট: {toBanglaNumber(item.marksDistribution?.totalMarks || 100)}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-center text-xs pt-1">
                        <div className="p-2 rounded-lg bg-white border border-slate-200">
                          <span className="text-[10px] text-slate-500 block font-semibold">লিখিত</span>
                          <span className="text-sm font-black text-slate-900">
                            {toBanglaNumber(item.marksDistribution?.written || 0)}
                          </span>
                        </div>
                        <div className="p-2 rounded-lg bg-white border border-slate-200">
                          <span className="text-[10px] text-slate-500 block font-semibold">মৌখিক</span>
                          <span className="text-sm font-black text-emerald-800">
                            {toBanglaNumber(item.marksDistribution?.oral || 0)}
                          </span>
                        </div>
                        <div className="p-2 rounded-lg bg-white border border-slate-200">
                          <span className="text-[10px] text-slate-500 block font-semibold">ক্লাস টেস্ট</span>
                          <span className="text-sm font-black text-blue-800">
                            {toBanglaNumber(item.marksDistribution?.practicalOrAssignment || 0)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Syllabus Item Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full p-5 sm:p-6 space-y-4 my-auto max-h-[90vh] overflow-y-auto border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-emerald-800" />
                <h3 className="text-base font-bold text-slate-900">
                  {editingItem ? 'সিলেবাস সম্পাদনা করুন' : 'নতুন বিষয়ের সিলেবাস যোগ করুন'}
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">বিষয়ের নাম *</label>
                  <input
                    type="text"
                    required
                    placeholder="যেমন: কুরআন মাজিদ ও তাজবিদ"
                    value={formSubjectName}
                    onChange={(e) => setFormSubjectName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">পাঠ্যবইয়ের নাম (ঐচ্ছিক)</label>
                  <input
                    type="text"
                    placeholder="যেমন: সহজ নূরানী কায়দা"
                    value={formBookName}
                    onChange={(e) => setFormBookName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  কতটুকু পড়ানো হবে / পাঠ্যসূচি সীমা (অধ্যায় ও পৃষ্ঠা) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="যেমন: পৃষ্ঠা ১ থেকে ১০ (হরফ পরিচিতি ও হরকত) অথবা অধ্যায় ১-৪"
                  value={formCoverage}
                  onChange={(e) => setFormCoverage(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-700 font-medium"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  মূল আলোচ্য সূচি ও বিষয়বস্তু (প্রতি লাইনে একটি করে বিষয় লিখুন)
                </label>
                <textarea
                  rows={4}
                  placeholder={`আরবি ২৯টি হরফের সঠিক মাখরাজ ও উচ্চারণ পরিচয়\nহরকত ও তানভিনের নিয়ম\nসুরা ফাতিহা ও সুরা নাস মুখস্থ`}
                  value={formTopicsText}
                  onChange={(e) => setFormTopicsText(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-700 font-sans leading-relaxed"
                />
              </div>

              {/* Question Patterns Editor */}
              <div className="border border-slate-200 rounded-xl p-3 bg-slate-50/70 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">প্রশ্নের ধরণ ও নম্বর কাঠামো</span>
                  <button
                    type="button"
                    onClick={handleAddQuestionPattern}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 hover:text-emerald-900 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>ধরণ যোগ করুন</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {formQuestionPatterns.map((qp, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="প্রশ্নের ধরণ (যেমন: রচনামূলক প্রশ্ন)"
                        value={qp.type}
                        onChange={(e) => handleUpdateQuestionPattern(idx, 'type', e.target.value)}
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                      />
                      <input
                        type="text"
                        placeholder="কয়টি (যেমন: ৫টি)"
                        value={qp.count || ''}
                        onChange={(e) => handleUpdateQuestionPattern(idx, 'count', e.target.value)}
                        className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                      />
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          placeholder="নম্বর"
                          value={qp.marks}
                          onChange={(e) => handleUpdateQuestionPattern(idx, 'marks', Number(e.target.value))}
                          className="w-16 px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-center font-bold"
                        />
                        <span className="text-[11px] text-slate-500">নম্বর</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveQuestionPattern(idx)}
                        className="p-1 rounded text-rose-500 hover:bg-rose-50"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Marks Distribution Inputs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">লিখিত নম্বর</label>
                  <input
                    type="number"
                    value={formWrittenMarks}
                    onChange={(e) => setFormWrittenMarks(Number(e.target.value))}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-center font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">মৌখিক নম্বর</label>
                  <input
                    type="number"
                    value={formOralMarks}
                    onChange={(e) => setFormOralMarks(Number(e.target.value))}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-center font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">ক্লাস টেস্ট / খাতা</label>
                  <input
                    type="number"
                    value={formAssignmentMarks}
                    onChange={(e) => setFormAssignmentMarks(Number(e.target.value))}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-center font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">পাস নম্বর</label>
                  <input
                    type="number"
                    value={formPassMarks}
                    onChange={(e) => setFormPassMarks(Number(e.target.value))}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-center font-bold text-rose-700"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">বিশেষ নির্দেশনা (ঐচ্ছিক)</label>
                <input
                  type="text"
                  placeholder="যেমন: তাজবিদের সঠিক উচ্চারণের ওপর বিশেষ নজর দিতে হবে"
                  value={formInstructions}
                  onChange={(e) => setFormInstructions(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold transition shadow-xs"
                >
                  <Save className="w-4 h-4" />
                  <span>সংরক্ষণ করুন</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Syllabus Modal */}
      {isPrintModalOpen && (
        <PrintableSyllabus
          syllabusList={filteredItems}
          settings={settings}
          classNameText={selectedClassName}
          examNameText={selectedExamName}
          onClose={() => setIsPrintModalOpen(false)}
        />
      )}
    </div>
  );
};
