import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import {
  Teacher,
  TeacherAttendanceRecord,
  AttendanceStatus,
  TeacherPermissions,
  DEFAULT_STAFF_PERMISSIONS,
  FULL_ADMIN_PERMISSIONS,
} from '../types';
import {
  toBanglaNumber,
  formatCurrency,
  formatBanglaDate,
  getTodayDateString,
  exportToCSV,
  isFriday,
  getDayOfWeekBangla,
  cleanBanglaPhoneNumber,
  calculateWorkingHours,
} from '../utils/formatters';
import {
  getTeacherAttendanceForDate,
} from '../db/indexedDB';
import { PermissionsManager } from '../components/PermissionsManager';
import { BanglaNumberInput } from '../components/BanglaNumberInput';
import {
  Users2,
  Plus,
  Search,
  Download,
  Edit2,
  Trash2,
  Phone,
  Mail,
  Calendar,
  Save,
  CheckCircle2,
  X,
  AlertCircle,
  Briefcase,
  ShieldCheck,
  Shield,
  Key,
  Lock,
  Eye,
  EyeOff,
  UserCheck,
  Check,
  ArrowRight,
  CalendarDays,
  Clock,
} from 'lucide-react';

interface PermissionCategory {
  id: string;
  title: string;
  description: string;
  items: {
    key: keyof TeacherPermissions;
    label: string;
    description: string;
  }[];
}

const PERMISSION_CATEGORIES: PermissionCategory[] = [
  {
    id: 'dashboard',
    title: '📊 ড্যাশবোর্ড ও সার্বিক পরিসংখ্যান',
    description: 'প্রধান ড্যাশবোর্ড এবং প্রাতিষ্ঠানিক পরিসংখ্যান দেখা',
    items: [
      {
        key: 'view_dashboard',
        label: 'ড্যাশবোর্ড দর্শন',
        description: 'মোট শিক্ষার্থী, আয়-ব্যয় ও উপস্থিতির পরিসংখ্যান দেখা',
      },
    ],
  },
  {
    id: 'students',
    title: '👨‍🎓 শিক্ষার্থী ব্যবস্থাপনা',
    description: 'শিক্ষার্থীদের ভর্তি, তথ্য সংশোধন ও তালিকা নিয়ন্ত্রণ',
    items: [
      {
        key: 'view_students',
        label: 'শিক্ষার্থীদের তালিকা দেখা',
        description: 'সকল শ্রেণির শিক্ষার্থীদের তথ্য ও প্রোফাইল দেখা',
      },
      {
        key: 'create_students',
        label: 'নতুন শিক্ষার্থী ভর্তি ও যোগ',
        description: 'নতুন ছাত্র/ছাত্রী নিবন্ধন ও ডাটাবেজে যোগ করা',
      },
      {
        key: 'edit_students',
        label: 'শিক্ষার্থীর তথ্য সম্পাদনা',
        description: 'নাম, রোল, শ্রেণি বা অভিভাবকের তথ্য পরিবর্তন করা',
      },
      {
        key: 'edit_student_photos',
        label: 'ছবি ও ব্যক্তিগত ডাটা পরিবর্তন',
        description: 'শিক্ষার্থীর ছবি তোলা/আপলোড ও সংবেদনশীল তথ্য হালনাগাদ',
      },
      {
        key: 'delete_students',
        label: 'শিক্ষার্থী অপসারণ (Delete)',
        description: 'ডাটাবেজ থেকে শিক্ষার্থীর রেকর্ড স্থায়ীভাবে মুছে ফেলা',
      },
    ],
  },
  {
    id: 'academic',
    title: '📚 শ্রেণি, বিষয় ও সিলেবাস',
    description: 'একাডেমিক কাঠামো ও সিলেবাস অগ্রগতি নিয়ন্ত্রণ',
    items: [
      {
        key: 'manage_classes',
        label: 'শ্রেণি ব্যবস্থাপনা',
        description: 'নতুন শ্রেণি তৈরি, শাখা ও মাসিক ডিফল্ট ফি নির্ধারণ',
      },
      {
        key: 'manage_subjects',
        label: 'বিষয় ব্যবস্থাপনা',
        description: 'শ্রেণিভিত্তিক বিষয় যোগ, সম্পাদনা ও ডিলিট করা',
      },
      {
        key: 'manage_syllabus',
        label: 'সিলেবাস ও প্রোগ্রেস',
        description: 'সিলেবাস প্রণয়ন এবং পাঠদান সমাপ্তি আপডেট করা',
      },
    ],
  },
  {
    id: 'attendance',
    title: '⏱️ উপস্থিতি ও হাজিরা খাতা',
    description: 'সকাল ও বিকাল সেশনের ডিজিটাল হাজিরা গ্রহণ',
    items: [
      {
        key: 'morning_attendance',
        label: 'সকাল সেশনের হাজিরা',
        description: 'সকালের ক্লাসের উপস্থিতি ও অনুপস্থিতি গ্রহণ করা',
      },
      {
        key: 'afternoon_attendance',
        label: 'বিকাল সেশনের হাজিরা',
        description: 'বিকালের ক্লাসের উপস্থিতি ও অনুপস্থিতি গ্রহণ করা',
      },
      {
        key: 'edit_attendance',
        label: 'পূর্বের হাজিরা পরিবর্তন',
        description: 'বিগত তারিখের হাজিরা রেকর্ড সংশোধন বা সম্পাদনা',
      },
    ],
  },
  {
    id: 'fees',
    title: '💰 বেতন ও ফি আদায়',
    description: 'আর্থিক লেনদেন, মানিসিপ্ট ও বকেয়া হিসাব ব্যবস্থাপনা',
    items: [
      {
        key: 'view_fees',
        label: 'ফি ও আয়ের হিসাব দেখা',
        description: 'ফি কালেকশন তালিকা এবং বকেয়া রিপোর্ট দেখা',
      },
      {
        key: 'collect_fees',
        label: 'ফি আদায় ও মানিসিপ্ট প্রদান',
        description: 'ছাত্রদের থেকে বেতন/ফি গ্রহণ ও প্রিন্টযোগ্য রসিদ তৈরি',
      },
      {
        key: 'edit_delete_fees',
        label: 'ফি ট্রানজেকশন সংশোধন ও ডিলিট',
        description: 'সংগৃহীত ফি এন্ট্রি পরিবর্তন বা রসিদ বাতিল করা',
      },
    ],
  },
  {
    id: 'exams',
    title: '🏆 পরীক্ষা ও ফলাফল',
    description: 'নম্বর এন্ট্রি, গ্রেডিং ও মার্কশিট অনুমোদন',
    items: [
      {
        key: 'manage_exams',
        label: 'পরীক্ষা ব্যবস্থাপনা',
        description: 'পরীক্ষার নাম, শিক্ষাবর্ষ ও শিডিউল তৈরি করা',
      },
      {
        key: 'entry_results',
        label: 'নম্বর এন্ট্রি ও মূল্যায়ন',
        description: 'ছাত্রদের পরীক্ষার প্রাপ্ত নম্বর এন্ট্রি ও সংশোধন',
      },
      {
        key: 'publish_results',
        label: 'ফলাফল প্রকাশ ও অনুমোদন',
        description: 'চূড়ান্ত মার্কশিট ও রেজাল্ট প্রকাশ অনুমোদন',
      },
    ],
  },
  {
    id: 'admin',
    title: '⚙️ প্রশাসন ও সিস্টেম সেটিংস',
    description: 'শিক্ষক একাউন্ট, ব্যাকআপ ও সংবেদনশীল নিয়ন্ত্রণ',
    items: [
      {
        key: 'manage_teachers',
        label: 'শিক্ষক ও স্টাফ নিয়ন্ত্রণ',
        description: 'নতুন শিক্ষক নিয়োগ, বেতন ও একাউন্ট পারমিশন নিয়ন্ত্রণ',
      },
      {
        key: 'view_reports',
        label: 'রিপোর্ট ও বিশ্লেষণ',
        description: 'আর্থিক খতিয়ান ও প্রতিষ্ঠানের সার্বিক রিপোর্ট ডাউনলোড',
      },
      {
        key: 'manage_settings',
        label: 'প্রতিষ্ঠান সেটিংস ও ব্যাকআপ',
        description: 'মাদ্রাসার নাম, লোগো, ডাটাবেজ ব্যাকআপ ও রিসেট',
      },
    ],
  },
];

interface TeachersViewProps {
  initialTab?: 'list' | 'attendance' | 'permissions';
  onOpenMonthlyRegister?: () => void;
}

export const TeachersView: React.FC<TeachersViewProps> = ({ initialTab = 'list', onOpenMonthlyRegister }) => {
  const {
    teachers,
    settings,
    saveTeacherAction,
    deleteTeacherAction,
    recordTeacherAttendanceAction,
    userRole,
    setUserRole,
    setCurrentTeacherId,
    currentTeacherId,
    updateTeacherPermissionsAction,
    hasPermission,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'list' | 'attendance' | 'permissions'>(initialTab);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);
  const [searchTerm, setSearchTerm] = useState('');

  // Add / Edit Teacher Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<Teacher | null>(null);

  // Form Data for Teacher
  const [formData, setFormData] = useState<Partial<Teacher>>({
    id: '',
    name: '',
    designation: '',
    phone: '',
    email: '',
    assignedClasses: [],
    assignedSubjects: [],
    joiningDate: getTodayDateString(),
    monthlySalary: 20000,
    status: 'active',
    notes: '',
  });
  const [assignedSubjectsInput, setAssignedSubjectsInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Teacher Attendance
  const [attendanceDate, setAttendanceDate] = useState<string>(getTodayDateString());
  const [attendanceMap, setAttendanceMap] = useState<{ [teacherId: string]: AttendanceStatus }>({});
  const [inTimeMap, setInTimeMap] = useState<{ [teacherId: string]: string }>({});
  const [outTimeMap, setOutTimeMap] = useState<{ [teacherId: string]: string }>({});
  const [attSavedMsg, setAttSavedMsg] = useState<string | null>(null);
  const isTeacherAttDirtyRef = React.useRef(false);
  const teachersRef = React.useRef(teachers);
  teachersRef.current = teachers;

  // RBAC Permission Editor State
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(teachers[0]?.id || 'TCH-001');
  const [permFormData, setPermFormData] = useState<{
    username: string;
    password?: string;
    isActive: boolean;
    permissions: TeacherPermissions;
  }>({
    username: '',
    password: 'password123',
    isActive: true,
    permissions: { ...DEFAULT_STAFF_PERMISSIONS },
  });
  const [showPassword, setShowPassword] = useState(false);
  const [permSuccessMsg, setPermSuccessMsg] = useState<string | null>(null);
  const [permErrorMsg, setPermErrorMsg] = useState<string | null>(null);
  const [isSavingPerms, setIsSavingPerms] = useState(false);

  // Sync selected teacher to permissions editor
  useEffect(() => {
    const t = teachers.find((tch) => tch.id === selectedTeacherId) || teachers[0];
    if (t) {
      setPermFormData({
        username: t.account?.username || t.phone || t.id,
        password: t.account?.password || 'password123',
        isActive: t.account?.isActive ?? true,
        permissions: t.account?.permissions
          ? { ...t.account.permissions }
          : { ...DEFAULT_STAFF_PERMISSIONS },
      });
      setPermSuccessMsg(null);
      setPermErrorMsg(null);
    }
  }, [selectedTeacherId, teachers]);

  // Load teacher attendance
  useEffect(() => {
    let isCurrent = true;
    const fetchTeacherAtt = async () => {
      try {
        const records = await getTeacherAttendanceForDate(attendanceDate);
        if (!isCurrent) return;
        const map: { [id: string]: AttendanceStatus } = {};
        const inMap: { [id: string]: string } = {};
        const outMap: { [id: string]: string } = {};
        records.forEach((r) => {
          map[r.teacherId] = r.status;
          if (r.inTime) inMap[r.teacherId] = r.inTime;
          if (r.outTime) outMap[r.teacherId] = r.outTime;
        });
        const isDateFriday = isFriday(attendanceDate);
        (teachersRef.current || []).forEach((t) => {
          if (!map[t.id]) {
            map[t.id] = isDateFriday ? 'leave' : 'present';
          }
          if (!inMap[t.id]) inMap[t.id] = isDateFriday ? '' : '08:00';
          if (!outMap[t.id]) outMap[t.id] = isDateFriday ? '' : '16:30';
        });
        setAttendanceMap(map);
        setInTimeMap(inMap);
        setOutTimeMap(outMap);
        isTeacherAttDirtyRef.current = false;
      } catch (e) {
        console.error('Error fetching teacher attendance:', e);
      }
    };

    fetchTeacherAtt();

    return () => {
      isCurrent = false;
    };
  }, [attendanceDate]);

  const handleOpenAdd = () => {
    setEditingTeacher(null);
    const nextNum = teachers.length + 1;
    setFormData({
      id: `TCH-${String(nextNum).padStart(3, '0')}`,
      name: '',
      designation: 'সহকারী শিক্ষক',
      phone: '',
      email: '',
      assignedClasses: [settings.classes[0]?.id || 'nurani_shishu'],
      assignedSubjects: [],
      joiningDate: getTodayDateString(),
      monthlySalary: 18000,
      status: 'active',
      notes: '',
    });
    setAssignedSubjectsInput('');
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (t: Teacher) => {
    setEditingTeacher(t);
    setFormData({ ...t });
    setAssignedSubjectsInput(t.assignedSubjects?.join(', ') || '');
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleOpenPermissionsForTeacher = (t: Teacher) => {
    setSelectedTeacherId(t.id);
    setActiveTab('permissions');
  };

  const handleSaveTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formData.name?.trim()) {
      setFormError('শিক্ষকের নাম আবশ্যক।');
      return;
    }
    if (!formData.id?.trim()) {
      setFormError('শিক্ষক আইডি আবশ্যক।');
      return;
    }
    if (!formData.phone || formData.phone.length < 11) {
      setFormError('সঠিক মোবাইল নম্বর দিন (কমপক্ষে ১১ ডিজিট)।');
      return;
    }

    const dup = teachers.find(
      (t) => t.id.toLowerCase() === formData.id!.toLowerCase() && t.id !== editingTeacher?.id
    );
    if (dup) {
      setFormError(`শিক্ষক আইডি "${formData.id}" ইতিমধ্যেই ব্যবহৃত হচ্ছে!`);
      return;
    }

    try {
      const subjects = assignedSubjectsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const toSave: Teacher = {
        id: formData.id!.trim(),
        name: formData.name!.trim(),
        designation: formData.designation?.trim() || 'শিক্ষক',
        phone: formData.phone.trim(),
        email: formData.email?.trim() || '',
        assignedClasses: formData.assignedClasses || [],
        assignedSubjects: subjects,
        joiningDate: formData.joiningDate || getTodayDateString(),
        monthlySalary: Number(formData.monthlySalary) || 0,
        status: (formData.status as any) || 'active',
        notes: formData.notes?.trim() || '',
        account: editingTeacher?.account || {
          username: formData.phone.trim(),
          password: 'password123',
          isActive: true,
          permissions: { ...DEFAULT_STAFF_PERMISSIONS },
        },
        createdAt: editingTeacher?.createdAt || Date.now(),
        updatedAt: Date.now(),
      };

      await saveTeacherAction(toSave);
      setIsModalOpen(false);
    } catch (err: any) {
      setFormError(err.message || 'সংরক্ষণ ব্যর্থ হয়েছে');
    }
  };

  const handleSaveAttendance = async () => {
    const records: TeacherAttendanceRecord[] = teachers.map((t) => {
      const status = attendanceMap[t.id] || 'present';
      const inT = status === 'present' || status === 'late' ? inTimeMap[t.id] || '08:00' : '';
      const outT = status === 'present' || status === 'late' ? outTimeMap[t.id] || '16:30' : '';
      const totalHours = calculateWorkingHours(inT, outT);

      return {
        id: `${attendanceDate}_${t.id}`,
        date: attendanceDate,
        teacherId: t.id,
        status,
        inTime: inT,
        outTime: outT,
        totalHours: totalHours > 0 ? totalHours : undefined,
        timestamp: Date.now(),
      };
    });

    await recordTeacherAttendanceAction(records);
    isTeacherAttDirtyRef.current = false;
    setAttSavedMsg('শিক্ষকদের আজকের উপস্থিতি ও ইন/আউট সফলভাবে সংরক্ষিত হয়েছে!');
    setTimeout(() => setAttSavedMsg(null), 3500);
  };

  // Permission Presets
  const applyPreset = (preset: 'admin' | 'teacher' | 'accountant' | 'attendance_only' | 'all' | 'none') => {
    if (preset === 'admin' || preset === 'all') {
      setPermFormData((prev) => ({
        ...prev,
        permissions: { ...FULL_ADMIN_PERMISSIONS },
      }));
    } else if (preset === 'none') {
      const noneMap: any = {};
      Object.keys(FULL_ADMIN_PERMISSIONS).forEach((k) => {
        noneMap[k] = false;
      });
      setPermFormData((prev) => ({
        ...prev,
        permissions: noneMap,
      }));
    } else if (preset === 'teacher') {
      setPermFormData((prev) => ({
        ...prev,
        permissions: {
          ...DEFAULT_STAFF_PERMISSIONS,
          view_dashboard: true,
          view_students: true,
          manage_syllabus: true,
          morning_attendance: true,
          afternoon_attendance: true,
          entry_results: true,
        },
      }));
    } else if (preset === 'accountant') {
      const noneMap: any = {};
      Object.keys(FULL_ADMIN_PERMISSIONS).forEach((k) => {
        noneMap[k] = false;
      });
      setPermFormData((prev) => ({
        ...prev,
        permissions: {
          ...noneMap,
          view_dashboard: true,
          view_students: true,
          view_fees: true,
          collect_fees: true,
          view_reports: true,
        },
      }));
    } else if (preset === 'attendance_only') {
      const noneMap: any = {};
      Object.keys(FULL_ADMIN_PERMISSIONS).forEach((k) => {
        noneMap[k] = false;
      });
      setPermFormData((prev) => ({
        ...prev,
        permissions: {
          ...noneMap,
          view_dashboard: true,
          morning_attendance: true,
          afternoon_attendance: true,
        },
      }));
    }
  };

  const togglePermission = (key: keyof TeacherPermissions) => {
    setPermFormData((prev) => ({
      ...prev,
      permissions: {
        ...prev.permissions,
        [key]: !prev.permissions[key],
      },
    }));
  };

  const toggleCategory = (cat: PermissionCategory, enableAll: boolean) => {
    setPermFormData((prev) => {
      const updated = { ...prev.permissions };
      cat.items.forEach((item) => {
        updated[item.key] = enableAll;
      });
      return { ...prev, permissions: updated };
    });
  };

  const handleSavePermissions = async () => {
    setPermErrorMsg(null);
    setPermSuccessMsg(null);
    setIsSavingPerms(true);
    try {
      await updateTeacherPermissionsAction(selectedTeacherId, permFormData.permissions, {
        username: permFormData.username.trim(),
        password: permFormData.password,
        isActive: permFormData.isActive,
      });
      const t = teachers.find((x) => x.id === selectedTeacherId);
      setPermSuccessMsg(
        `"${t?.name || selectedTeacherId}" এর অ্যাকাউন্ট ও পারমিশন সফলভাবে হালনাগাদ ও কার্যকর করা হয়েছে!`
      );
      setTimeout(() => setPermSuccessMsg(null), 4000);
    } catch (err: any) {
      setPermErrorMsg(err.message || 'পারমিশন সংরক্ষণ ব্যর্থ হয়েছে!');
    } finally {
      setIsSavingPerms(false);
    }
  };

  const handleSwitchToTeacher = (teacherId: string) => {
    const t = teachers.find((x) => x.id === teacherId);
    if (!t) return;
    setCurrentTeacherId(teacherId);
    setUserRole('staff');
    setPermSuccessMsg(`সফলভাবে "${t.name}" হিসেবে লগইন মোড সক্রিয় করা হয়েছে।`);
  };

  const filteredTeachers = teachers.filter((t) => {
    return (
      t.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.designation.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.phone.includes(searchTerm)
    );
  });

  const handleExportCSV = () => {
    const headers = ['আইডি', 'নাম', 'পদবী', 'মোবাইল', 'ইমেইল', 'যোগদানের তারিখ', 'মাসিক বেতন', 'অবস্থা'];
    const rows = filteredTeachers.map((t) => [
      t.id,
      t.name,
      t.designation,
      t.phone,
      t.email || '—',
      t.joiningDate,
      t.monthlySalary,
      t.status === 'active' ? 'সক্রিয়' : t.status === 'on-leave' ? 'ছুটিতে' : 'অব্যাহতি',
    ]);
    exportToCSV(`teachers_list_${getTodayDateString()}`, headers, rows);
  };

  const selectedTeacher = teachers.find((t) => t.id === selectedTeacherId) || teachers[0];

  // Count active permissions
  const activeCount = Object.values(permFormData.permissions).filter(Boolean).length;
  const totalCount = Object.keys(FULL_ADMIN_PERMISSIONS).length;

  return (
    <div className="space-y-3">
      {/* Unified Executive Teachers Header Card */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/90 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="page-heading text-lg sm:text-2xl font-black text-slate-950 tracking-tight font-solaiman shrink-0">
              শিক্ষক ও স্টাফ
            </h2>
            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] sm:text-xs font-bold bg-blue-50 text-blue-700 border border-blue-100/80 whitespace-nowrap">
              মোট {toBanglaNumber(teachers.length)} জন
            </span>
            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] sm:text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-100/80 whitespace-nowrap">
              সক্রিয় {toBanglaNumber(teachers.filter(t => t.status === 'active').length)} জন
            </span>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              onClick={handleExportCSV}
              className="flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 hover:text-emerald-700 border border-slate-200 text-xs sm:text-sm font-bold shadow-2xs transition active:scale-95 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-600 shrink-0" />
              <span>এক্সেল</span>
            </button>

            {hasPermission('manage_teachers') && (
              <button
                onClick={handleOpenAdd}
                className="flex items-center justify-center gap-1 px-3 sm:px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm shadow-sm transition active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.5] shrink-0" />
                <span>নতুন শিক্ষক নিয়োগ</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center border-b border-slate-200 gap-4 text-sm font-semibold overflow-x-auto">
        <button
          onClick={() => setActiveTab('list')}
          className={`pb-2.5 transition cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'list'
              ? 'text-blue-700 border-b-2 border-blue-700 font-bold'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Users2 className="w-4 h-4" />
          <span>শিক্ষকদের তালিকা ({toBanglaNumber(teachers.length)})</span>
        </button>
        <button
          onClick={() => setActiveTab('attendance')}
          className={`pb-2.5 transition cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'attendance'
              ? 'text-blue-700 border-b-2 border-blue-700 font-bold'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>শিক্ষক হাজিরা খাতা</span>
        </button>
        <button
          onClick={() => setActiveTab('permissions')}
          className={`pb-2.5 transition cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'permissions'
              ? 'text-blue-700 border-b-2 border-blue-700 font-bold'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <ShieldCheck className="w-4 h-4 text-amber-500" />
          <span>রোল ও পারমিশন কন্ট্রোল (RBAC)</span>
        </button>
      </div>

      {/* TAB 1: TEACHER LIST */}
      {activeTab === 'list' && (
        <div className="space-y-4">
          <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-2">
            <Search className="w-4 h-4 text-slate-400 ml-2" />
            <input
              type="text"
              placeholder="শিক্ষকের নাম, পদবী বা মোবাইল নম্বর দিয়ে খুঁজুন..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full py-1 text-xs sm:text-sm bg-transparent focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredTeachers.map((t) => {
              const tchPermCount = t.account?.permissions
                ? Object.values(t.account.permissions).filter(Boolean).length
                : 0;
              const hasAccount = !!t.account;
              const isAccActive = t.account?.isActive ?? true;

              return (
                <div
                  key={t.id}
                  className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-blue-300 transition flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-mono font-bold text-blue-800 bg-blue-50 px-2 py-0.5 rounded">
                            {t.id}
                          </span>
                          {hasAccount ? (
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded flex items-center gap-1 ${
                                isAccActive
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 border border-rose-200'
                              }`}
                            >
                              <Key className="w-2.5 h-2.5" />
                              <span>{isAccActive ? 'লগইন চালু' : 'লগইন বন্ধ'}</span>
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-500">
                              একাউন্ট নেই
                            </span>
                          )}
                        </div>
                        <h3 className="font-bold text-slate-900 text-base mt-1.5">{t.name}</h3>
                        <p className="text-xs text-blue-700 font-semibold">{t.designation}</p>
                      </div>

                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          t.status === 'active'
                            ? 'bg-emerald-100 text-emerald-800'
                            : t.status === 'on-leave'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {t.status === 'active' ? 'সক্রিয়' : t.status === 'on-leave' ? 'ছুটিতে' : 'অব্যাহতি'}
                      </span>
                    </div>

                    <div className="space-y-1.5 text-xs text-slate-600 mt-3 pt-3 border-t border-slate-100">
                      <div className="flex items-center gap-2">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        <a href={`tel:${t.phone}`} className="font-mono text-blue-700 hover:underline">
                          {t.phone}
                        </a>
                      </div>
                      {t.email && (
                        <div className="flex items-center gap-2">
                          <Mail className="w-3.5 h-3.5 text-slate-400" />
                          <span className="truncate">{t.email}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                        <span>বেতন: <strong>{formatCurrency(t.monthlySalary)}</strong></span>
                      </div>
                      {t.assignedSubjects?.length > 0 && (
                        <div className="text-[11px] text-slate-500 pt-1">
                          বিষয়: <span className="text-slate-800 font-medium">{t.assignedSubjects.join(', ')}</span>
                        </div>
                      )}
                    </div>

                    {/* Permissions summary badge */}
                    <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px]">
                      <span className="text-slate-500">অনুমতি স্কেল:</span>
                      <span className="font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                        {toBanglaNumber(tchPermCount)}/{toBanglaNumber(totalCount)} সক্রিয়
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <button
                      onClick={() => handleOpenPermissionsForTeacher(t)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold text-xs transition cursor-pointer"
                      title="পারমিশন ও লগইন সেটিংস"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-blue-700" />
                      <span>পারমিশন ও একাউন্ট</span>
                    </button>

                    <div className="flex items-center gap-1">
                      {hasPermission('manage_teachers') && (
                        <button
                          onClick={() => handleOpenEdit(t)}
                          className="p-1.5 rounded-lg text-slate-600 hover:text-blue-700 hover:bg-blue-50 transition cursor-pointer"
                          title="তথ্য সম্পাদনা"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                      )}
                      {userRole === 'admin' && (
                        <button
                          onClick={() => setDeleteCandidate(t)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                          title="মুছে ফেলুন"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: TEACHER ATTENDANCE */}
      {activeTab === 'attendance' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-700" />
              <input
                type="date"
                value={attendanceDate}
                onChange={(e) => setAttendanceDate(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold cursor-pointer"
              />
              <span
                className={`px-2 py-0.5 rounded-lg text-xs font-bold ${
                  isFriday(attendanceDate)
                    ? 'bg-amber-100 text-amber-900 border border-amber-300'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {getDayOfWeekBangla(attendanceDate)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {onOpenMonthlyRegister && (
                <button
                  type="button"
                  onClick={onOpenMonthlyRegister}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-blue-900 text-xs font-bold transition cursor-pointer"
                  title="শিক্ষকদের দিনভিত্তিক ইন-টাইম ও আউট-টাইমের পূর্ণাঙ্গ মাসিক রেজিস্টার খাতা দেখুন"
                >
                  <CalendarDays className="w-4 h-4 text-blue-700" />
                  <span>মাসিক ইন/আউট রেজিস্টার খাতা</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleSaveAttendance}
                className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold shadow-md shadow-blue-800/20 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>উপস্থিতি সংরক্ষণ করুন</span>
              </button>
            </div>
          </div>

          {/* Friday Auto Holiday Notice Banner for Teachers */}
          {isFriday(attendanceDate) && (
            <div className="p-3.5 sm:p-4 rounded-2xl bg-amber-50/95 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-900 shadow-xs">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-xl bg-amber-200 text-amber-900 flex items-center justify-center font-black text-sm shrink-0 shadow-xs">
                  শুক্র
                </span>
                <div>
                  <div className="font-bold text-xs sm:text-sm flex items-center gap-2">
                    <span>পবিত্র শুক্রবার — শিক্ষকদের সাপ্তাহিক সাধারণ ছুটি</span>
                    <span className="text-[10px] bg-amber-200 text-amber-900 px-2 py-0.5 rounded-full font-bold">
                      অটো ছুটি সক্রিয়
                    </span>
                  </div>
                  <p className="text-[11px] sm:text-xs text-amber-800 mt-0.5">
                    অতীত ও ভবিষ্যৎ শুক্রবারের জন্য সকল শিক্ষকের উপস্থিতি স্বয়ংক্রিয়ভাবে 'ছুটি' হিসেবে নির্ধারণ করা হয়েছে।
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  const map: { [id: string]: AttendanceStatus } = {};
                  teachers.forEach((t) => {
                    map[t.id] = 'leave';
                  });
                  setAttendanceMap(map);
                }}
                className="flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition shadow-xs cursor-pointer shrink-0"
              >
                <span>সকলকে ছুটি মার্ক করুন</span>
              </button>
            </div>
          )}

          {attSavedMsg && (
            <div className="p-3 rounded-xl bg-blue-700 text-white font-semibold text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>{attSavedMsg}</span>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">আইডি ও নাম</th>
                  <th className="py-3 px-4">পদবী</th>
                  <th className="py-3 px-4 text-center">উপস্থিতি স্থিতি</th>
                  <th className="py-3 px-4 text-center">ইন-টাইম ও আউট-টাইম</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {teachers.map((t) => {
                  const status = attendanceMap[t.id] || 'present';
                  return (
                    <tr key={t.id} className="hover:bg-slate-50 transition">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{t.name}</div>
                        <div className="text-[11px] text-slate-400 font-mono">{t.id}</div>
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-700">
                        {t.designation}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                          <button
                            type="button"
                            onClick={() => setAttendanceMap((prev) => ({ ...prev, [t.id]: 'present' }))}
                            className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                              status === 'present' ? 'bg-emerald-600 text-white' : 'text-slate-600'
                            }`}
                          >
                            উপস্থিত
                          </button>
                          <button
                            type="button"
                            onClick={() => setAttendanceMap((prev) => ({ ...prev, [t.id]: 'late' }))}
                            className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                              status === 'late' ? 'bg-amber-500 text-white' : 'text-slate-600'
                            }`}
                          >
                            বিলম্ব
                          </button>
                          <button
                            type="button"
                            onClick={() => setAttendanceMap((prev) => ({ ...prev, [t.id]: 'leave' }))}
                            className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                              status === 'leave' ? 'bg-sky-600 text-white' : 'text-slate-600'
                            }`}
                          >
                            ছুটি
                          </button>
                          <button
                            type="button"
                            onClick={() => setAttendanceMap((prev) => ({ ...prev, [t.id]: 'absent' }))}
                            className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                              status === 'absent' ? 'bg-rose-600 text-white' : 'text-slate-600'
                            }`}
                          >
                            অনুপস্থিত
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        {status === 'present' || status === 'late' ? (
                          <div className="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-2 py-1 rounded-xl text-xs">
                            <Clock className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                            <input
                              type="time"
                              value={inTimeMap[t.id] || '08:00'}
                              onChange={(e) => setInTimeMap({ ...inTimeMap, [t.id]: e.target.value })}
                              className="font-mono font-bold text-xs bg-transparent border-0 focus:outline-none w-16 cursor-pointer"
                              title="ইন-টাইম (প্রবেশ সময়)"
                            />
                            <span className="text-slate-400 font-bold">-</span>
                            <input
                              type="time"
                              value={outTimeMap[t.id] || '16:30'}
                              onChange={(e) => setOutTimeMap({ ...outTimeMap, [t.id]: e.target.value })}
                              className="font-mono font-bold text-xs bg-transparent border-0 focus:outline-none w-16 cursor-pointer"
                              title="আউট-টাইম (প্রস্থান সময়)"
                            />
                          </div>
                        ) : (
                          <span className="text-slate-400 font-mono text-xs">—</span>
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

      {/* TAB 3: RBAC PERMISSIONS SETTINGS & MATRIX */}
      {activeTab === 'permissions' && (
        <PermissionsManager
          teachers={teachers}
          selectedTeacherId={selectedTeacherId}
          onSelectTeacher={setSelectedTeacherId}
          permFormData={permFormData}
          setPermFormData={setPermFormData}
          onSave={handleSavePermissions}
          isSaving={isSavingPerms}
          successMessage={permSuccessMsg}
          errorMessage={permErrorMsg}
          onSwitchToTeacherAccount={handleSwitchToTeacher}
        />
      )}

      {/* MODAL: ADD / EDIT TEACHER */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-xl rounded-2xl shadow-xl overflow-hidden animate-in fade-in">
            <div className="bg-blue-800 text-white px-6 py-4 flex items-center justify-between">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Users2 className="w-5 h-5 text-amber-300" />
                <span>{editingTeacher ? 'শিক্ষকের তথ্য সম্পাদনা' : 'নতুন শিক্ষক নিয়োগ ফরম'}</span>
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-blue-200 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTeacher} className="p-6 space-y-4 text-xs sm:text-sm">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2 text-xs">
                  <AlertCircle className="w-4 h-4 text-rose-600" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">শিক্ষক আইডি*</label>
                  <input
                    type="text"
                    required
                    value={formData.id || ''}
                    onChange={(e) => setFormData({ ...formData, id: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold focus:outline-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">শিক্ষকের পুরো নাম*</label>
                  <input
                    type="text"
                    required
                    value={formData.name || ''}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-blue-700"
                    placeholder="যেমন: হাফেজ মাওলানা জুবায়ের"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">পদবী / দায়িত্ব*</label>
                  <input
                    type="text"
                    required
                    value={formData.designation || ''}
                    onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-blue-700"
                    placeholder="মুহতামিম / প্রধান শিক্ষক"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">মোবাইল নম্বর*</label>
                  <input
                    type="tel"
                    required
                    value={formData.phone || ''}
                    onChange={(e) => setFormData({ ...formData, phone: cleanBanglaPhoneNumber(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono focus:outline-blue-700"
                    placeholder="017XXXXXXXX"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">মাসিক বেতন (৳)*</label>
                  <BanglaNumberInput
                    min={0}
                    required
                    value={formData.monthlySalary || 0}
                    onChange={(val) =>
                      setFormData({ ...formData, monthlySalary: val })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-blue-800 focus:outline-blue-700"
                    placeholder="বেতন (যেমন: ১৮০০০)"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">যোগদানের তারিখ</label>
                  <input
                    type="date"
                    value={formData.joiningDate || ''}
                    onChange={(e) => setFormData({ ...formData, joiningDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-blue-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  পাঠদানের বিষয়সমূহ (কমা দিয়ে লিখুন)
                </label>
                <input
                  type="text"
                  value={assignedSubjectsInput}
                  onChange={(e) => setAssignedSubjectsInput(e.target.value)}
                  placeholder="যেমন: কুরআন মাজীদ, গণিত, বাংলা"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-blue-700"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">কর্মসংস্থান অবস্থা</label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold focus:outline-blue-700 bg-white"
                >
                  <option value="active">সক্রিয় (Active)</option>
                  <option value="on-leave">ছুটিতে (On-leave)</option>
                  <option value="resigned">অব্যাহতি (Resigned)</option>
                </select>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer font-semibold"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold shadow-md shadow-blue-800/20 cursor-pointer"
                >
                  সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: DELETE TEACHER CANDIDATE */}
      {deleteCandidate && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="p-2.5 rounded-xl bg-rose-50">
                <AlertCircle className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900">শিক্ষক অপসারণ নিশ্চিত করবেন?</h3>
            </div>
            <p className="text-xs text-slate-600">
              আপনি কি নিশ্চিতভাবে <strong>{deleteCandidate.name}</strong> ({deleteCandidate.designation}) এর তথ্য ডাটাবেজ থেকে মুছে ফেলতে চান?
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
                  try {
                    await deleteTeacherAction(deleteCandidate.id);
                    setDeleteCandidate(null);
                  } catch (err: any) {
                    alert(err.message || 'অপসারণ ব্যর্থ হয়েছে');
                  }
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
              >
                হ্যাঁ, মুছুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
