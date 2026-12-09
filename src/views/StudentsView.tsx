import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Student, StudentStatus } from '../types';
import {
  toBanglaNumber,
  toEnglishNumber,
  formatCurrency,
  formatBanglaDate,
  getTodayDateString,
  exportToCSV,
  generateStudentId,
  compressAndResizeImage,
  getClassSortRank,
  sortClassesByPedagogicalOrder,
  cleanBanglaPhoneNumber,
} from '../utils/formatters';
import { BanglaNumberInput } from '../components/BanglaNumberInput';
import {
  Search,
  Plus,
  Filter,
  Download,
  Edit2,
  Trash2,
  Archive,
  ArchiveRestore,
  Phone,
  AlertCircle,
  X,
  List,
  LayoutGrid,
  MoreVertical,
  User,
  GraduationCap,
  MessageCircle,
  Camera,
  Upload,
  Calendar,
  MapPin,
  FileText,
  BadgeCheck,
  CheckCircle,
  Clock,
  ChevronDown,
} from 'lucide-react';

export const StudentsView: React.FC = () => {
  const {
    students,
    settings,
    saveStudentAction,
    deleteStudentAction,
    userRole,
    hasPermission,
  } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<StudentStatus | 'all'>('all');

  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<Student | null>(null);
  const [openMenuStudentId, setOpenMenuStudentId] = useState<string | null>(null);

  useEffect(() => {
    const handleClickOutside = () => setOpenMenuStudentId(null);
    if (openMenuStudentId) {
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [openMenuStudentId]);

  const [formData, setFormData] = useState<Partial<Student>>({
    id: '',
    name: '',
    nameEn: '',
    photo: '',
    fatherName: '',
    motherName: '',
    classId: settings.classes[0]?.id || 'nurani_shishu',
    section: '',
    roll: 1,
    admissionDate: getTodayDateString(),
    dob: '',
    gender: 'male',
    guardianPhone: '',
    emergencyContact: '',
    address: '',
    permanentAddress: '',
    monthlyFee: settings.classes[0]?.defaultFee || 1000,
    status: 'active',
    notes: '',
  });

  const [formError, setFormError] = useState<string | null>(null);
  const [isCompressingPhoto, setIsCompressingPhoto] = useState(false);

  const filteredStudents = useMemo(() => {
    return students
      .filter((s) => {
        const clsObj = settings.classes.find(
          (c) => c.id === s.classId || (c.id === 'nurani_shishu' && s.classId === 'class_1791796309137')
        );
        const clsName =
          clsObj?.name ||
          (s.classId === 'class_1791796309137' || s.classId === 'nurani_shishu'
            ? 'নার্সারী / শিশু শ্রেণি'
            : s.classId);

        const term = searchTerm.toLowerCase().trim();
        const matchSearch =
          !term ||
          (s.name && s.name.toLowerCase().includes(term)) ||
          (s.nameEn && s.nameEn.toLowerCase().includes(term)) ||
          (s.id && s.id.toLowerCase().includes(term)) ||
          (clsName && clsName.toLowerCase().includes(term)) ||
          (s.guardianPhone && s.guardianPhone.includes(term)) ||
          (s.emergencyContact && s.emergencyContact.includes(term)) ||
          (s.roll !== undefined && s.roll !== null && String(s.roll).includes(term));

        const matchClass =
          selectedClass === 'all' ||
          s.classId === selectedClass ||
          (selectedClass === 'nurani_shishu' && s.classId === 'class_1791796309137');

        const matchStatus =
          selectedStatus === 'all' ||
          s.status === selectedStatus ||
          (!s.status && selectedStatus === 'active');

        return matchSearch && matchClass && matchStatus;
      })
      .sort((a, b) => {
        // When filtered by class or for students of the same class, sort by roll ascending: 1, 2, 3...
        if (a.classId === b.classId) {
          return (Number(a.roll) || 0) - (Number(b.roll) || 0);
        }
        // If 'all' classes are selected, sort by pedagogical class rank first (Nursery/Shishu first, then 1st, 2nd, 3rd...), then by roll ascending
        const classA = settings.classes.find((c) => c.id === a.classId);
        const classB = settings.classes.find((c) => c.id === b.classId);
        const rankA = getClassSortRank(classA || { id: a.classId, name: a.classId });
        const rankB = getClassSortRank(classB || { id: b.classId, name: b.classId });
        if (rankA !== rankB) {
          return rankA - rankB;
        }
        const orderA = settings.classes.findIndex((c) => c.id === a.classId);
        const orderB = settings.classes.findIndex((c) => c.id === b.classId);
        if (orderA !== -1 && orderB !== -1 && orderA !== orderB) {
          return orderA - orderB;
        }
        return (Number(a.roll) || 0) - (Number(b.roll) || 0);
      });
  }, [students, searchTerm, selectedClass, selectedStatus, settings.classes]);

  const handleOpenAddModal = () => {
    const defaultCls = settings.classes[0]?.id || 'nurani_shishu';
    const classStudents = students.filter((s) => s.classId === defaultCls);
    const nextRoll = classStudents.length > 0 ? Math.max(...classStudents.map((s) => s.roll || 0)) + 1 : 1;
    const suggestedId = generateStudentId(defaultCls, nextRoll);

    setEditingStudent(null);
    setFormData({
      id: suggestedId,
      name: '',
      nameEn: '',
      photo: '',
      fatherName: '',
      motherName: '',
      classId: defaultCls,
      section: '',
      roll: nextRoll,
      admissionDate: getTodayDateString(),
      dob: '',
      gender: 'male',
      guardianPhone: '',
      emergencyContact: '',
      address: '',
      permanentAddress: '',
      monthlyFee: settings.classes[0]?.defaultFee || 1200,
      status: 'active',
      notes: '',
    });
    setFormError(null);
    setIsFormModalOpen(true);
  };

  const handleOpenEditModal = (student: Student) => {
    setEditingStudent(student);
    setFormData({ ...student });
    setFormError(null);
    setIsFormModalOpen(true);
  };

  const handleClassChangeInForm = (newClassId: string) => {
    const clsConfig = settings.classes.find((c) => c.id === newClassId);
    const classStudents = students.filter((s) => s.classId === newClassId);
    const nextRoll = classStudents.length > 0 ? Math.max(...classStudents.map((s) => s.roll || 0)) + 1 : 1;

    setFormData((prev) => ({
      ...prev,
      classId: newClassId,
      monthlyFee: clsConfig ? clsConfig.defaultFee : prev.monthlyFee,
      roll: prev.id && editingStudent ? prev.roll : nextRoll,
    }));
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsCompressingPhoto(true);
      const compressed = await compressAndResizeImage(file, 400, 400, 0.85);
      setFormData((prev) => ({ ...prev, photo: compressed }));
    } catch (err) {
      console.error('Error compressing student image:', err);
      alert('ছবি আপলোড করতে ত্রুটি হয়েছে।');
    } finally {
      setIsCompressingPhoto(false);
    }
  };

  const handleRemovePhoto = () => {
    setFormData((prev) => ({ ...prev, photo: '' }));
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formData.name?.trim()) {
      setFormError('শিক্ষার্থীর পুরো নাম আবশ্যক।');
      return;
    }
    if (!formData.classId) {
      setFormError('শ্রেণি নির্বাচন করুন।');
      return;
    }
    if (!formData.guardianPhone || formData.guardianPhone.length < 11) {
      setFormError('সঠিক ১১ ডিজিটের অভিভাবকের মোবাইল নম্বর দিন (যেমন: 01711223344)।');
      return;
    }

    // Auto-generate or preserve internal ID for safe database relationships
    let studentId = editingStudent?.id;
    if (!studentId) {
      const baseId =
        formData.id?.trim() ||
        generateStudentId(formData.classId!, Number(formData.roll) || 1);
      studentId = baseId;
      let counter = 1;
      while (students.some((s) => s.id === studentId)) {
        studentId = `${baseId}_${counter}`;
        counter++;
      }
    }

    // Check duplicate Roll in same class
    const duplicateRoll = students.find(
      (s) =>
        s.classId === formData.classId &&
        s.roll === Number(formData.roll) &&
        s.status === 'active' &&
        s.id !== (editingStudent?.id || studentId)
    );

    if (duplicateRoll) {
      setFormError(`এই শ্রেণিতে রোল নং "${toBanglaNumber(formData.roll)}" ইতিমধ্যেই শিক্ষার্থী "${duplicateRoll.name}" এর জন্য বিদ্যমান।`);
      return;
    }

    try {
      const studentToSave: Student = {
        id: studentId,
        name: formData.name!.trim(),
        nameEn: formData.nameEn?.trim() || '',
        photo: formData.photo || '',
        fatherName: formData.fatherName?.trim() || '',
        motherName: formData.motherName?.trim() || '',
        classId: formData.classId!,
        section: editingStudent?.section || '',
        roll: Number(formData.roll) || 1,
        admissionDate: formData.admissionDate || getTodayDateString(),
        dob: formData.dob || '',
        gender: (formData.gender as any) || 'male',
        guardianPhone: formData.guardianPhone.trim(),
        emergencyContact: formData.emergencyContact?.trim() || '',
        address: formData.address?.trim() || '',
        permanentAddress: formData.permanentAddress?.trim() || '',
        monthlyFee: Number(formData.monthlyFee) || 0,
        status: (formData.status as StudentStatus) || 'active',
        notes: formData.notes?.trim() || '',
        createdAt: editingStudent?.createdAt || Date.now(),
        updatedAt: Date.now(),
      };

      await saveStudentAction(studentToSave);
      setIsFormModalOpen(false);
    } catch (err: any) {
      setFormError(err.message || 'সংরক্ষণ করতে সমস্যা হয়েছে');
    }
  };

  const handleToggleArchive = async (student: Student) => {
    const updatedStatus: StudentStatus = student.status === 'archived' ? 'active' : 'archived';
    await saveStudentAction({ ...student, status: updatedStatus });
  };

  const handleConfirmDelete = async () => {
    if (deleteCandidate) {
      await deleteStudentAction(deleteCandidate.id);
      setDeleteCandidate(null);
      if (viewingStudent?.id === deleteCandidate.id) {
        setViewingStudent(null);
      }
    }
  };

  const handleExportCSV = () => {
    const headers = [
      'নাম (বাংলা)',
      'নাম (ইংরেজি)',
      'পিতার নাম',
      'মাতার নাম',
      'শ্রেণি',
      'রোল',
      'জন্ম তারিখ',
      'লিঙ্গ',
      'অভিভাবকের মোবাইল নম্বর',
      'জরুরি যোগাযোগ',
      'মাসিক বেতন',
      'ভর্তির তারিখ',
      'বর্তমান অবস্থা',
      'বর্তমান ঠিকানা',
      'স্থায়ী ঠিকানা',
    ];

    const rows = filteredStudents.map((s) => {
      const clsName =
        settings.classes.find((c) => c.id === s.classId)?.name ||
        (s.classId === 'class_1791796309137' || s.classId === 'nurani_shishu'
          ? 'নার্সারী / শিশু শ্রেণি'
          : s.classId);
      return [
        s.name,
        s.nameEn || '',
        s.fatherName,
        s.motherName,
        clsName,
        s.roll,
        s.dob || '',
        s.gender === 'female' ? 'ছাত্রী' : 'ছাত্র',
        s.guardianPhone,
        s.emergencyContact || '',
        s.monthlyFee,
        s.admissionDate,
        s.status === 'active' ? 'সক্রিয়' : s.status === 'archived' ? 'আর্কাইভকৃত' : 'নিষ্ক্রিয়',
        s.address,
        s.permanentAddress || '',
      ];
    });

    exportToCSV(`madrasa_students_${getTodayDateString()}`, headers, rows);
  };

  const cleanPhoneForWhatsApp = (phone?: string) => {
    if (!phone) return '';
    const eng = toEnglishNumber(phone.trim());
    let clean = eng.replace(/[^0-9]/g, '');
    if (clean.startsWith('0')) {
      clean = '88' + clean;
    } else if (clean.length === 10 && !clean.startsWith('0')) {
      clean = '880' + clean;
    }
    return clean;
  };

  return (
    <div className="space-y-3">
      {/* Unified Executive Students Card (Header + Search & Filters in ONE Single White Card) */}
      <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200/90 shadow-2xs space-y-2.5">
        {/* Row 1: Header - Title, Counts & Action Buttons */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 sm:gap-2 shrink min-w-0 flex-nowrap">
            <h2 className="page-heading text-lg sm:text-2xl font-black text-slate-950 tracking-tight font-solaiman shrink-0">
              শিক্ষার্থী
            </h2>
            <span className="inline-flex items-center px-1.5 sm:px-2 py-0.5 rounded-md text-[10.5px] sm:text-xs font-bold bg-blue-50 text-blue-700 border border-blue-100/80 whitespace-nowrap shrink-0">
              মোট {toBanglaNumber(students.length)} জন
            </span>
            <span className="inline-flex items-center px-1.5 sm:px-2 py-0.5 rounded-md text-[10.5px] sm:text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-100/80 whitespace-nowrap shrink-0">
              সক্রিয় {toBanglaNumber(students.filter(s => s.status === 'active').length)} জন
            </span>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              onClick={handleExportCSV}
              title="এক্সেল / CSV রপ্তানি"
              className="flex items-center justify-center p-1.5 sm:px-3 sm:py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 hover:text-emerald-700 border border-slate-200 text-xs sm:text-sm font-bold shadow-2xs transition active:scale-95 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-600 shrink-0" />
              <span className="hidden sm:inline">এক্সেল</span>
            </button>

            {hasPermission('create_students') && (
              <button
                onClick={handleOpenAddModal}
                className="flex items-center justify-center gap-1 px-3 sm:px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm shadow-sm transition active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.5] shrink-0" />
                <span>নতুন ভর্তি</span>
              </button>
            )}
          </div>
        </div>

        {/* Subtle Divider */}
        <div className="border-t border-slate-100" />

        {/* Row 2: Compact Search Bar */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="নাম, রোল বা মোবাইল দিয়ে খুঁজুন..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-9 py-2 sm:py-2.5 text-xs sm:text-sm rounded-xl bg-slate-50 hover:bg-slate-100/70 focus:bg-white text-slate-800 placeholder:text-slate-400 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs font-medium transition"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Row 3: Compact Filter Pills */}
        <div className="flex items-center gap-2">
          {/* Class Select Pill */}
          <div className="relative flex-1">
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="w-full pl-3 pr-7 py-1.5 sm:py-2 text-xs rounded-lg bg-slate-50 hover:bg-slate-100/70 text-slate-800 border border-slate-200 font-semibold cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none shadow-2xs truncate transition"
            >
              <option value="all">সকল শ্রেণি</option>
              {sortClassesByPedagogicalOrder(settings.classes).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Status Select Pill */}
          <div className="relative flex-1">
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value as any)}
              className="w-full pl-3 pr-7 py-1.5 sm:py-2 text-xs rounded-lg bg-slate-50 hover:bg-slate-100/70 text-slate-800 border border-slate-200 font-semibold cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none shadow-2xs truncate transition"
            >
              <option value="all">সকল অবস্থা</option>
              <option value="active">সক্রিয়</option>
              <option value="inactive">নিষ্ক্রিয়</option>
              <option value="archived">আর্কাইভ</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Reset Filters button if any active */}
          {(selectedClass !== 'all' || selectedStatus !== 'all' || searchTerm) && (
            <button
              onClick={() => {
                setSelectedClass('all');
                setSelectedStatus('all');
                setSearchTerm('');
              }}
              title="ফিল্টার রিসেট করুন"
              className="px-2.5 py-1.5 sm:py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold shrink-0 transition cursor-pointer"
            >
              রিসেট
            </button>
          )}
        </div>
      </div>

      {/* Student List View matching reference design */}
      <div className="space-y-2 pt-0">
        {filteredStudents.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center text-slate-400 space-y-3">
            <div className="w-16 h-16 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
              <GraduationCap className="w-8 h-8" />
            </div>
            <p className="text-base font-bold text-slate-700">কোনো শিক্ষার্থী পাওয়া যায়নি</p>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              অনুসন্ধানের শব্দ পরিবর্তন করুন অথবা "নতুন ভর্তি" বাটনে ক্লিক করে শিক্ষার্থী যোগ করুন।
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-100 shadow-xs divide-y divide-slate-100">
            {filteredStudents.map((s) => {
              const waNumber = cleanPhoneForWhatsApp(s.guardianPhone);
              const clsObj = settings.classes.find(
                (c) => c.id === s.classId || (c.id === 'nurani_shishu' && s.classId === 'class_1791796309137')
              );
              const clsName =
                clsObj?.name ||
                (s.classId === 'class_1791796309137' || s.classId === 'nurani_shishu'
                  ? 'নূরানী'
                  : s.classId || 'নূরানী');

              return (
                <div
                  key={s.id}
                  className="flex items-center justify-between px-3.5 sm:px-4 py-3 sm:py-3.5 hover:bg-slate-50/80 transition-colors relative"
                >
                  {/* Left: Imo-style circular avatar + Name + Roll/Class */}
                  <div
                    onClick={() => setViewingStudent(s)}
                    className="flex items-center gap-3 sm:gap-3.5 min-w-0 flex-1 cursor-pointer"
                  >
                    {/* Circular Avatar Photo */}
                    <div className="relative shrink-0">
                      {s.photo ? (
                        <img
                          src={s.photo}
                          alt={s.name}
                          className="w-12.5 h-12.5 sm:w-13.5 sm:h-13.5 rounded-full object-cover border border-slate-200 shadow-xs"
                        />
                      ) : (
                        <div className="w-12.5 h-12.5 sm:w-13.5 sm:h-13.5 rounded-full bg-gradient-to-br from-blue-100 to-indigo-100 text-blue-900 font-bold text-lg sm:text-xl flex items-center justify-center border border-blue-200 shadow-xs">
                          {s.name.trim().charAt(0) || <User className="w-6 h-6 text-slate-500" />}
                        </div>
                      )}
                    </div>

                    {/* Student Name & Roll • Class Subtitle */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                        <span className="text-[15px] sm:text-base font-bold text-slate-900 truncate leading-snug">
                          {s.name}
                        </span>
                        {s.status === 'inactive' && (
                          <span className="text-[10px] text-rose-600 bg-rose-50 border border-rose-100 px-1.5 py-0.2 rounded-full font-bold shrink-0">
                            নিষ্ক্রিয়
                          </span>
                        )}
                        {s.status === 'archived' && (
                          <span className="text-[10px] text-slate-600 bg-slate-100 border border-slate-200 px-1.5 py-0.2 rounded-full font-bold shrink-0">
                            আর্কাইভ
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-[13px] text-slate-500 font-medium truncate mt-0.5">
                        রোল: {toBanglaNumber(s.roll !== undefined && s.roll !== null ? s.roll : 1)} • শ্রেণি: {clsName}
                      </p>
                    </div>
                  </div>

                  {/* Right: Green WhatsApp/Call, Blue Emergency Phone & 3-Dot Action Buttons */}
                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-2">
                    {/* Green WhatsApp Call / Chat Button (1st Mobile Number: s.guardianPhone) */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (!s.guardianPhone) {
                          alert('১ম মোবাইল নম্বর সংরক্ষিত নেই');
                          return;
                        }
                        const clean = cleanPhoneForWhatsApp(s.guardianPhone);
                        if (!clean || clean.length < 10) {
                          window.location.href = `tel:${s.guardianPhone}`;
                          return;
                        }
                        window.open(`https://wa.me/${clean}`, '_blank');
                      }}
                      className="w-9 h-9 sm:w-9.5 sm:h-9.5 rounded-full bg-[#e8faf0] hover:bg-[#d1f4e0] text-[#16a34a] border border-emerald-200/80 flex items-center justify-center transition active:scale-95 shadow-2xs cursor-pointer"
                      title={
                        s.guardianPhone
                          ? `হোয়াটসঅ্যাপ কল / বার্তা (১ম নম্বর: ${s.guardianPhone})`
                          : '১ম মোবাইল নম্বর নেই'
                      }
                    >
                      <svg className="w-4.5 h-4.5 fill-current" viewBox="0 0 24 24">
                        <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z"/>
                      </svg>
                    </button>

                    {/* Blue Emergency Call Button (2nd Phone Number: s.emergencyContact) */}
                    {(() => {
                      const emergencyPhone = s.emergencyContact || s.guardianPhone;
                      const hasEmergency = !!s.emergencyContact;
                      return (
                        <a
                          href={emergencyPhone ? `tel:${emergencyPhone}` : '#'}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!emergencyPhone) {
                              e.preventDefault();
                              alert('কোনো জরুরী ফোন নম্বর সংরক্ষিত নেই');
                            }
                          }}
                          className="w-9 h-9 sm:w-9.5 sm:h-9.5 rounded-full bg-[#f0f7ff] hover:bg-blue-100 text-[#2563eb] border border-blue-200/80 flex items-center justify-center transition active:scale-95 shadow-2xs cursor-pointer"
                          title={
                            hasEmergency
                              ? `জরুরী কল (২য় নম্বর: ${s.emergencyContact})`
                              : s.guardianPhone
                              ? `জরুরী কল (১ম নম্বর: ${s.guardianPhone})`
                              : 'জরুরী নম্বর নেই'
                          }
                        >
                          <Phone className="w-4 h-4 fill-current" />
                        </a>
                      );
                    })()}

                    {/* 3-Dot Menu Button */}
                    <div className="relative">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenMenuStudentId(openMenuStudentId === s.id ? null : s.id);
                        }}
                        className="w-9 h-9 sm:w-9.5 sm:h-9.5 rounded-full hover:bg-slate-100 text-slate-500 hover:text-slate-800 flex items-center justify-center transition cursor-pointer"
                        title="মেনু"
                      >
                        <MoreVertical className="w-4.5 h-4.5" />
                      </button>

                      {/* Dropdown Menu Popup: বার্তা পাঠান, সম্পাদনা করুন, মুছে ফেলুন */}
                      {openMenuStudentId === s.id && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute right-0 top-full mt-1.5 w-44 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-40 animate-in fade-in zoom-in-95"
                        >
                          {/* বার্তা পাঠান */}
                          <button
                            onClick={() => {
                              setOpenMenuStudentId(null);
                              if (s.guardianPhone) {
                                window.open(`https://wa.me/${cleanPhoneForWhatsApp(s.guardianPhone)}`, '_blank');
                              } else {
                                alert('অভিভাবকের মোবাইল নম্বর পাওয়া যায়নি');
                              }
                            }}
                            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition text-left cursor-pointer"
                          >
                            <MessageCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>বার্তা পাঠান</span>
                          </button>

                          {/* সম্পাদনা করুন */}
                          {hasPermission('edit_students') && (
                            <button
                              onClick={() => {
                                setOpenMenuStudentId(null);
                                handleOpenEditModal(s);
                              }}
                              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 transition text-left cursor-pointer"
                            >
                              <Edit2 className="w-4 h-4 text-indigo-600 shrink-0" />
                              <span>সম্পাদনা করুন</span>
                            </button>
                          )}

                          {/* মুছে ফেলুন */}
                          {hasPermission('delete_students') && (
                            <button
                              onClick={() => {
                                setOpenMenuStudentId(null);
                                setDeleteCandidate(s);
                              }}
                              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-rose-600 hover:bg-rose-50 transition text-left cursor-pointer border-t border-slate-100"
                            >
                              <Trash2 className="w-4 h-4 text-rose-600 shrink-0" />
                              <span>মুছে ফেলুন</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Student Modal */}
      {isFormModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95">
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800">
              <h3 className="font-bold text-base flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-emerald-400" />
                <span>{editingStudent ? 'শিক্ষার্থীর তথ্য হালনাগাদ / সম্পাদনা' : 'নতুন শিক্ষার্থী ভর্তি আবেদন ফরম'}</span>
              </h3>
              <button
                onClick={() => setIsFormModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStudent} className="p-6 space-y-4 text-xs sm:text-sm max-h-[85vh] overflow-y-auto">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2 text-xs font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Photo Upload Section */}
              <div className="bg-blue-50/50 p-4 rounded-2xl border border-blue-100 flex flex-col sm:flex-row items-center gap-4">
                <div className="relative shrink-0">
                  {formData.photo ? (
                    <img
                      src={formData.photo}
                      alt="Student"
                      className="w-20 h-20 rounded-2xl object-cover border-2 border-blue-300 shadow-sm"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-2xl bg-white border-2 border-dashed border-blue-300 flex flex-col items-center justify-center text-blue-500">
                      <Camera className="w-6 h-6 mb-1 text-blue-400" />
                      <span className="text-[10px] font-semibold">ছবি দিন</span>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5 text-center sm:text-left flex-1">
                  <div className="font-bold text-slate-800 text-xs sm:text-sm">শিক্ষার্থীর পাসপোর্ট সাইজ ছবি</div>
                  <p className="text-[11px] text-slate-500">
                    ক্যামেরা দিয়ে ছবি তুলুন অথবা গ্যালারি থেকে সিলেক্ট করুন (স্বয়ংক্রিয়ভাবে রিসাইজ ও কম্প্রেস হবে)।
                  </p>
                  <div className="flex items-center gap-2 pt-1 justify-center sm:justify-start">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs cursor-pointer shadow-xs transition">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{isCompressingPhoto ? 'প্রসেসিং...' : 'ছবি আপলোড / তুলুন'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="user"
                        onChange={handlePhotoUpload}
                        className="hidden"
                        disabled={isCompressingPhoto}
                      />
                    </label>
                    {formData.photo && (
                      <button
                        type="button"
                        onClick={handleRemovePhoto}
                        className="px-3 py-1.5 rounded-xl bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold cursor-pointer transition"
                      >
                        ছবি মুছুন
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Basic Academic Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    শিক্ষার্থীর পুরো নাম (বাংলায়)*
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name || ''}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-blue-600"
                    placeholder="যেমন: মোহাম্মদ আব্দুল্লাহ"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    নাম (ইংরেজিতে)
                  </label>
                  <input
                    type="text"
                    value={formData.nameEn || ''}
                    onChange={(e) => setFormData({ ...formData, nameEn: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-blue-600"
                    placeholder="e.g. Md. Abdullah"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">শ্রেণি / বিভাগ*</label>
                  <select
                    value={formData.classId}
                    onChange={(e) => handleClassChangeInForm(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-medium focus:outline-blue-600"
                  >
                    {sortClassesByPedagogicalOrder(settings.classes).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">রোল নং*</label>
                  <BanglaNumberInput
                    required
                    min={1}
                    value={formData.roll || 1}
                    onChange={(val) => setFormData({ ...formData, roll: val })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold focus:outline-blue-600"
                    placeholder="রোল নম্বর"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">লিঙ্গ</label>
                  <select
                    value={formData.gender || 'male'}
                    onChange={(e) => setFormData({ ...formData, gender: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-medium focus:outline-blue-600"
                  >
                    <option value="male">ছাত্র (Male)</option>
                    <option value="female">ছাত্রী (Female)</option>
                    <option value="other">অন্যান্য (Other)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">জন্ম তারিখ</label>
                  <input
                    type="date"
                    value={formData.dob || ''}
                    onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">ভর্তির তারিখ</label>
                  <input
                    type="date"
                    value={formData.admissionDate || ''}
                    onChange={(e) => setFormData({ ...formData, admissionDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">পিতার নাম</label>
                  <input
                    type="text"
                    value={formData.fatherName || ''}
                    onChange={(e) => setFormData({ ...formData, fatherName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-blue-600"
                    placeholder="পিতার নাম"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">মাতার নাম</label>
                  <input
                    type="text"
                    value={formData.motherName || ''}
                    onChange={(e) => setFormData({ ...formData, motherName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-blue-600"
                    placeholder="মাতার নাম"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    অভিভাবকের মোবাইল নম্বর*
                  </label>
                  <input
                    type="tel"
                    required
                    value={formData.guardianPhone || ''}
                    onChange={(e) => setFormData({ ...formData, guardianPhone: cleanBanglaPhoneNumber(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono focus:outline-blue-600"
                    placeholder="017XXXXXXXX"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">জরুরি যোগাযোগ নম্বর</label>
                  <input
                    type="tel"
                    value={formData.emergencyContact || ''}
                    onChange={(e) => setFormData({ ...formData, emergencyContact: cleanBanglaPhoneNumber(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono focus:outline-blue-600"
                    placeholder="জরুরি ফোন নম্বর"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    মাসিক বেতন (৳)*
                  </label>
                  <BanglaNumberInput
                    required
                    min={0}
                    value={formData.monthlyFee || 0}
                    onChange={(val) => setFormData({ ...formData, monthlyFee: val })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-blue-800 focus:outline-blue-600"
                    placeholder="বেতন (যেমন: ১২০০)"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">বর্তমান অবস্থা</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-medium focus:outline-blue-600"
                  >
                    <option value="active">সক্রিয় (Active)</option>
                    <option value="inactive">নিষ্ক্রিয় (Inactive)</option>
                    <option value="archived">আর্কাইভ (Archived)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">বর্তমান ঠিকানা</label>
                <input
                  type="text"
                  value={formData.address || ''}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-blue-600"
                  placeholder="গ্রাম/রোড, থানা, জেলা"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">স্থায়ী ঠিকানা</label>
                <input
                  type="text"
                  value={formData.permanentAddress || ''}
                  onChange={(e) => setFormData({ ...formData, permanentAddress: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-blue-600"
                  placeholder="স্থায়ী ঠিকানা..."
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">বিশেষ মন্তব্য বা নোট</label>
                <textarea
                  rows={2}
                  value={formData.notes || ''}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-blue-600"
                  placeholder="শিক্ষার্থী সম্পর্কিত বিশেষ আচরণ বা নোট..."
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsFormModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer font-semibold transition"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-md shadow-blue-600/30 cursor-pointer transition active:scale-95"
                >
                  {editingStudent ? 'হালনাগাদ সম্পন্ন করুন' : 'ভর্তি চূড়ান্ত করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Comprehensive Student Profile Modal */}
      {viewingStudent && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl overflow-hidden animate-in fade-in">
            {/* Header banner */}
            <div className="bg-slate-900 text-white p-6 relative border-b border-slate-800">
              <button
                onClick={() => setViewingStudent(null)}
                className="absolute top-4 right-4 text-slate-400 hover:text-white cursor-pointer p-1 rounded-xl bg-white/10 hover:bg-white/20 transition"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
                {viewingStudent.photo ? (
                  <img
                    src={viewingStudent.photo}
                    alt={viewingStudent.name}
                    className="w-20 h-20 rounded-2xl object-cover border-2 border-white/40 shadow-md"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-2xl bg-blue-700 border-2 border-white/30 flex items-center justify-center text-white text-2xl font-bold shadow-md">
                    {viewingStudent.name.charAt(0) || <User className="w-10 h-10" />}
                  </div>
                )}

                <div className="text-center sm:text-left flex-1">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <h3 className="font-extrabold text-lg sm:text-xl leading-tight">
                      {viewingStudent.name}
                    </h3>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                        viewingStudent.status === 'active'
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                          : viewingStudent.status === 'inactive'
                          ? 'bg-rose-500/25 text-rose-200 border-rose-400/50'
                          : 'bg-slate-400/25 text-slate-200 border-slate-300/40'
                      }`}
                    >
                      {viewingStudent.status === 'active'
                        ? 'সক্রিয়'
                        : viewingStudent.status === 'inactive'
                        ? 'নিষ্ক্রিয়'
                        : 'আর্কাইভকৃত'}
                    </span>
                  </div>

                  {viewingStudent.nameEn && (
                    <p className="text-xs text-blue-200 mt-0.5">{viewingStudent.nameEn}</p>
                  )}

                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-2 text-xs">
                    <span className="bg-white/15 px-2.5 py-0.5 rounded-lg font-semibold">
                      রোল: {toBanglaNumber(viewingStudent.roll)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Profile Details Content */}
            <div className="p-6 space-y-4 text-xs sm:text-sm max-h-[75vh] overflow-y-auto">
              {/* Academic Highlights */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-blue-50/70 p-3.5 rounded-2xl border border-blue-100 text-center">
                <div className="bg-white p-2.5 rounded-xl border border-blue-100/60 shadow-xs">
                  <span className="text-slate-400 block text-[10px] font-medium">শ্রেণি</span>
                  <span className="font-bold text-blue-950 text-xs">
                    {settings.classes.find((c) => c.id === viewingStudent.classId)?.name || viewingStudent.classId}
                  </span>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-blue-100/60 shadow-xs">
                  <span className="text-slate-400 block text-[10px] font-medium">ক্লাস রোল</span>
                  <span className="font-extrabold text-blue-700 text-base">{toBanglaNumber(viewingStudent.roll)}</span>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-blue-100/60 shadow-xs">
                  <span className="text-slate-400 block text-[10px] font-medium">মাসিক বেতন</span>
                  <span className="font-extrabold text-emerald-700 text-sm">{formatCurrency(viewingStudent.monthlyFee)}</span>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-blue-100/60 shadow-xs">
                  <span className="text-slate-400 block text-[10px] font-medium">ভর্তির তারিখ</span>
                  <span className="font-semibold text-slate-700 text-xs">{formatBanglaDate(viewingStudent.admissionDate)}</span>
                </div>
              </div>

              {/* Personal Information */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
                <h4 className="font-bold text-xs uppercase tracking-wider text-blue-900 flex items-center gap-1.5 border-b border-slate-100 pb-2">
                  <User className="w-3.5 h-3.5 text-blue-600" />
                  <span>ব্যক্তিগত ও অভিভাবকের তথ্য</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <div>
                    <span className="text-slate-400 block text-[11px]">পিতার নাম:</span>
                    <span className="font-semibold text-slate-800">{viewingStudent.fatherName || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">মাতার নাম:</span>
                    <span className="font-semibold text-slate-800">{viewingStudent.motherName || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">জন্ম তারিখ:</span>
                    <span className="font-semibold text-slate-800">
                      {viewingStudent.dob ? formatBanglaDate(viewingStudent.dob) : '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">লিঙ্গ:</span>
                    <span className="font-semibold text-slate-800">
                      {viewingStudent.gender === 'female' ? 'ছাত্রী' : 'ছাত্র'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">অভিভাবকের মোবাইল:</span>
                    <a
                      href={`tel:${viewingStudent.guardianPhone}`}
                      className="font-bold text-blue-700 hover:underline inline-flex items-center gap-1 font-mono"
                    >
                      <Phone className="w-3 h-3 text-blue-600" />
                      <span>{viewingStudent.guardianPhone}</span>
                    </a>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">জরুরি যোগাযোগ:</span>
                    <span className="font-mono font-medium text-slate-700">
                      {viewingStudent.emergencyContact || '—'}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 space-y-1">
                  <div>
                    <span className="text-slate-400 block text-[11px]">বর্তমান ঠিকানা:</span>
                    <span className="font-medium text-slate-800">{viewingStudent.address || '—'}</span>
                  </div>
                  {viewingStudent.permanentAddress && (
                    <div>
                      <span className="text-slate-400 block text-[11px]">স্থায়ী ঠিকানা:</span>
                      <span className="font-medium text-slate-800">{viewingStudent.permanentAddress}</span>
                    </div>
                  )}
                </div>

                {viewingStudent.notes && (
                  <div className="bg-amber-50 p-3 rounded-xl border border-amber-200 text-amber-900 text-xs mt-2">
                    <strong className="block text-[11px] text-amber-700 mb-0.5">মন্তব্য / নোট:</strong>
                    {viewingStudent.notes}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <a
                    href={`tel:${viewingStudent.guardianPhone}`}
                    className="px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>কল করুন</span>
                  </a>
                  <a
                    href={`https://wa.me/${cleanPhoneForWhatsApp(viewingStudent.guardianPhone)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>হোয়াটসঅ্যাপ</span>
                  </a>
                </div>

                <button
                  onClick={() => {
                    setViewingStudent(null);
                    handleOpenEditModal(viewingStudent);
                  }}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer text-xs transition shadow-sm"
                >
                  সম্পাদনা করুন
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteCandidate && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-100">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">শিক্ষার্থী তথ্য নিশ্চিত মুছে ফেলবেন?</h3>
                <p className="text-xs text-slate-500">ডাটাবেজ থেকে স্থায়ীভাবে মুছে যাবে</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
              আপনি কি নিশ্চিতভাবে <strong>{deleteCandidate.name}</strong> (রোল: {toBanglaNumber(deleteCandidate.roll)}) এর সকল তথ্য মুছে ফেলতে চান? এটি আর ফিরিয়ে আনা যাবে না।
            </p>
            <div className="pt-2 flex justify-end gap-3 text-xs">
              <button
                onClick={() => setDeleteCandidate(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 font-semibold hover:bg-slate-50 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer transition shadow-sm"
              >
                হ্যাঁ, স্থায়ীভাবে মুছুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
