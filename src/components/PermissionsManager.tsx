import React from 'react';
import { Teacher, TeacherPermissions, FULL_ADMIN_PERMISSIONS } from '../types';
import { toBanglaNumber } from '../utils/formatters';
import {
  ShieldCheck,
  Shield,
  Key,
  Check,
  Save,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  UserCheck,
} from 'lucide-react';

export interface PermissionCategoryItem {
  key: keyof TeacherPermissions;
  label: string;
  description: string;
}

export interface PermissionCategory {
  id: string;
  title: string;
  description: string;
  items: PermissionCategoryItem[];
}

export const PERMISSION_CATEGORIES: PermissionCategory[] = [
  {
    id: 'dashboard',
    title: '📊 ড্যাশবোর্ড ও সার্বিক পরিসংখ্যান',
    description: 'প্রধান ড্যাশবোর্ড এবং প্রাতিষ্ঠানিক পরিসংখ্যান দর্শন',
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

interface PermissionsManagerProps {
  teachers: Teacher[];
  selectedTeacherId: string;
  onSelectTeacher: (id: string) => void;
  permFormData: {
    username: string;
    password?: string;
    isActive: boolean;
    permissions: TeacherPermissions;
  };
  setPermFormData: React.Dispatch<
    React.SetStateAction<{
      username: string;
      password?: string;
      isActive: boolean;
      permissions: TeacherPermissions;
    }>
  >;
  onSave: () => Promise<void>;
  isSaving: boolean;
  successMessage?: string | null;
  errorMessage?: string | null;
  onSwitchToTeacherAccount?: (teacherId: string) => void;
}

export const PermissionsManager: React.FC<PermissionsManagerProps> = ({
  teachers,
  selectedTeacherId,
  onSelectTeacher,
  permFormData,
  setPermFormData,
  onSave,
  isSaving,
  successMessage,
  errorMessage,
  onSwitchToTeacherAccount,
}) => {
  const [showPassword, setShowPassword] = React.useState(false);

  const selectedTeacher = teachers.find((t) => t.id === selectedTeacherId) || teachers[0];

  const activeCount = Object.values(permFormData.permissions).filter(Boolean).length;
  const totalCount = Object.keys(FULL_ADMIN_PERMISSIONS).length;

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

  const applyPreset = (preset: 'admin' | 'teacher' | 'accountant' | 'attendance_only' | 'all' | 'none') => {
    setPermFormData((prev) => {
      let nextPerms: TeacherPermissions = { ...prev.permissions };
      if (preset === 'admin' || preset === 'all') {
        nextPerms = { ...FULL_ADMIN_PERMISSIONS };
      } else if (preset === 'none') {
        const empty = {} as any;
        Object.keys(FULL_ADMIN_PERMISSIONS).forEach((k) => {
          empty[k] = false;
        });
        nextPerms = empty;
      } else if (preset === 'teacher') {
        nextPerms = {
          view_dashboard: true,
          view_students: true,
          create_students: false,
          edit_students: false,
          delete_students: false,
          edit_student_photos: false,
          manage_classes: false,
          manage_subjects: false,
          manage_syllabus: true,
          morning_attendance: true,
          afternoon_attendance: true,
          edit_attendance: false,
          view_fees: false,
          collect_fees: false,
          edit_delete_fees: false,
          manage_exams: false,
          entry_results: true,
          publish_results: false,
          manage_teachers: false,
          view_reports: false,
          manage_settings: false,
        };
      } else if (preset === 'accountant') {
        nextPerms = {
          view_dashboard: true,
          view_students: true,
          create_students: false,
          edit_students: false,
          delete_students: false,
          edit_student_photos: false,
          manage_classes: false,
          manage_subjects: false,
          manage_syllabus: false,
          morning_attendance: false,
          afternoon_attendance: false,
          edit_attendance: false,
          view_fees: true,
          collect_fees: true,
          edit_delete_fees: false,
          manage_exams: false,
          entry_results: false,
          publish_results: false,
          manage_teachers: false,
          view_reports: true,
          manage_settings: false,
        };
      } else if (preset === 'attendance_only') {
        nextPerms = {
          view_dashboard: true,
          view_students: true,
          create_students: false,
          edit_students: false,
          delete_students: false,
          edit_student_photos: false,
          manage_classes: false,
          manage_subjects: false,
          manage_syllabus: false,
          morning_attendance: true,
          afternoon_attendance: true,
          edit_attendance: false,
          view_fees: false,
          collect_fees: false,
          edit_delete_fees: false,
          manage_exams: false,
          entry_results: false,
          publish_results: false,
          manage_teachers: false,
          view_reports: false,
          manage_settings: false,
        };
      }
      return { ...prev, permissions: nextPerms };
    });
  };

  return (
    <div className="space-y-6">
      {/* RBAC Header Card */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="page-heading text-lg sm:text-2xl font-black text-slate-950 tracking-tight font-solaiman shrink-0">
                শিক্ষক একাউন্ট ও ফিচার পারমিশন মেট্রিক্স
              </h3>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] sm:text-xs font-bold bg-blue-50 text-blue-800 border border-blue-200 whitespace-nowrap">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                <span>গ্র্যানুলার RBAC কন্ট্রোল</span>
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 max-w-2xl">
              প্রতিটি শিক্ষকের জন্য স্বতন্ত্র লগইন ক্রেডেনশিয়াল এবং সুনির্দিষ্ট মডিউল পারমিশন (ড্যাশবোর্ড, হাজিরা, বেতন, পরীক্ষা) নির্ধারণ করুন।
            </p>
          </div>

          {selectedTeacher && onSwitchToTeacherAccount && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => onSwitchToTeacherAccount(selectedTeacher.id)}
                className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm shadow-sm transition active:scale-95 cursor-pointer"
              >
                <UserCheck className="w-4 h-4" />
                <span>এই একাউন্টে স্যুইচ করুন</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Teacher Selector Ribbon */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
        <label className="block text-xs font-bold text-slate-700 mb-2">
          শিক্ষক নির্বাচন করুন (যাঁর পারমিশন কনফিগার করবেন):
        </label>
        <div className="flex flex-wrap gap-2">
          {teachers.map((t) => {
            const isSelected = t.id === selectedTeacherId;
            const permCount = t.account?.permissions
              ? Object.values(t.account.permissions).filter(Boolean).length
              : 0;

            return (
              <button
                key={t.id}
                onClick={() => onSelectTeacher(t.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  isSelected
                    ? 'bg-blue-700 text-white shadow-md shadow-blue-800/30'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <span>{t.name}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold ${
                    isSelected ? 'bg-blue-900 text-blue-200' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {toBanglaNumber(permCount)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {selectedTeacher && (
        <div className="space-y-6">
          {/* Account Credentials Card */}
          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-3">
              <div>
                <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Key className="w-4 h-4 text-blue-700" />
                  <span>{selectedTeacher.name} — লগইন একাউন্ট সেটিংস</span>
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  পদবী: <strong>{selectedTeacher.designation}</strong> | মোবাইল: {selectedTeacher.phone}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-2 cursor-pointer">
                  <span>একাউন্ট স্থিতি:</span>
                  <button
                    type="button"
                    onClick={() =>
                      setPermFormData((prev) => ({ ...prev, isActive: !prev.isActive }))
                    }
                    className={`px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                      permFormData.isActive
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                        : 'bg-rose-100 text-rose-800 border border-rose-300'
                    }`}
                  >
                    {permFormData.isActive ? '✓ সক্রিয় (Active)' : '✕ নিষ্ক্রিয় (Disabled)'}
                  </button>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  ব্যবহারকারীর নাম / মোবাইল নম্বর*
                </label>
                <input
                  type="text"
                  value={permFormData.username}
                  onChange={(e) =>
                    setPermFormData({ ...permFormData, username: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono focus:outline-blue-700"
                  placeholder="017XXXXXXXX"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  লগইন পাসওয়ার্ড*
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={permFormData.password || ''}
                    onChange={(e) =>
                      setPermFormData({ ...permFormData, password: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono focus:outline-blue-700 pr-10"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Presets Toolbar */}
          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-blue-700 shrink-0" />
              <span className="text-xs font-bold text-slate-700">দ্রুত পারমিশন প্রিসেট:</span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                onClick={() => applyPreset('admin')}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-blue-500 hover:text-blue-700 font-semibold cursor-pointer transition shadow-2xs"
              >
                👑 পূর্ণ ক্ষমতা
              </button>
              <button
                onClick={() => applyPreset('teacher')}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-blue-500 hover:text-blue-700 font-semibold cursor-pointer transition shadow-2xs"
              >
                📖 সহকারী শিক্ষক (স্ট্যান্ডার্ড)
              </button>
              <button
                onClick={() => applyPreset('accountant')}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-blue-500 hover:text-blue-700 font-semibold cursor-pointer transition shadow-2xs"
              >
                💰 হিসাবরক্ষক (ফি ও হিসাব)
              </button>
              <button
                onClick={() => applyPreset('attendance_only')}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-blue-500 hover:text-blue-700 font-semibold cursor-pointer transition shadow-2xs"
              >
                ⏱️ শুধু হাজিরা
              </button>
              <button
                onClick={() => applyPreset('all')}
                className="px-2.5 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 font-bold cursor-pointer transition"
              >
                সব নির্বাচন
              </button>
              <button
                onClick={() => applyPreset('none')}
                className="px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-bold cursor-pointer transition"
              >
                সব বাতিল
              </button>
            </div>
          </div>

          {/* Active Count Bar */}
          <div className="flex items-center justify-between bg-blue-50/70 border border-blue-200 px-4 py-2.5 rounded-xl text-xs">
            <span className="font-semibold text-blue-900">
              নির্বাচিত অনুমতির সংখ্যা:
            </span>
            <span className="font-bold text-blue-800 bg-white px-2.5 py-0.5 rounded-full border border-blue-200 shadow-2xs">
              {toBanglaNumber(activeCount)} / {toBanglaNumber(totalCount)} সক্রিয়
            </span>
          </div>

          {/* Categories Matrix */}
          <div className="space-y-4">
            {PERMISSION_CATEGORIES.map((cat) => {
              const catActiveCount = cat.items.filter(
                (it) => permFormData.permissions[it.key]
              ).length;
              const isAllActive = catActiveCount === cat.items.length;

              return (
                <div
                  key={cat.id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
                >
                  <div className="bg-slate-50/80 px-5 py-3 border-b border-slate-200 flex items-center justify-between">
                    <div>
                      <h5 className="font-bold text-slate-900 text-sm">{cat.title}</h5>
                      <p className="text-[11px] text-slate-500">{cat.description}</p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200">
                        {toBanglaNumber(catActiveCount)}/{toBanglaNumber(cat.items.length)}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleCategory(cat, !isAllActive)}
                        className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                      >
                        {isAllActive ? 'সব মুছুন' : 'সব দিন'}
                      </button>
                    </div>
                  </div>

                  <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {cat.items.map((item) => {
                      const isChecked = !!permFormData.permissions[item.key];

                      return (
                        <div
                          key={item.key}
                          onClick={() => togglePermission(item.key)}
                          className={`p-3 rounded-xl border transition flex items-start justify-between gap-3 cursor-pointer select-none ${
                            isChecked
                              ? 'bg-blue-50/50 border-blue-300 shadow-2xs'
                              : 'bg-white border-slate-200 hover:border-slate-300 opacity-80'
                          }`}
                        >
                          <div className="flex-1">
                            <span className={`block font-bold text-xs ${isChecked ? 'text-blue-900' : 'text-slate-700'}`}>
                              {item.label}
                            </span>
                            <span className="block text-[11px] text-slate-500 mt-0.5 leading-tight">
                              {item.description}
                            </span>
                          </div>

                          <div
                            className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-colors mt-0.5 ${
                              isChecked
                                ? 'bg-blue-700 text-white'
                                : 'border border-slate-300 bg-slate-50'
                            }`}
                          >
                            {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Feedback Notifications */}
          {successMessage && (
            <div className="p-4 rounded-2xl bg-emerald-600 text-white font-bold text-xs flex items-center gap-2 shadow-lg animate-in fade-in">
              <CheckCircle2 className="w-5 h-5 shrink-0 text-amber-300" />
              <span>{successMessage}</span>
            </div>
          )}
          {errorMessage && (
            <div className="p-4 rounded-2xl bg-rose-600 text-white font-bold text-xs flex items-center gap-2 shadow-lg animate-in fade-in">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Save Action Bottom Bar */}
          <div className="sticky bottom-4 z-20 bg-white p-4 rounded-2xl border border-slate-300 shadow-xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <Key className="w-4 h-4 text-blue-700" />
              <span>
                পরিবর্তন সম্পন্ন করতে অবশ্যই <strong>"পারমিশন সংরক্ষণ করুন"</strong> বাটনে ক্লিক করুন।
              </span>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  const t = teachers.find((x) => x.id === selectedTeacherId);
                  if (t?.account?.permissions) {
                    setPermFormData((prev) => ({
                      ...prev,
                      permissions: { ...t.account!.permissions },
                    }));
                  }
                }}
                className="flex-1 sm:flex-initial px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 font-semibold text-xs cursor-pointer"
              >
                রিসেট
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={onSave}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white font-bold text-xs shadow-md shadow-blue-800/30 cursor-pointer transition"
              >
                <Save className="w-4 h-4" />
                <span>{isSaving ? 'সংরক্ষণ হচ্ছে...' : 'পারমিশন সংরক্ষণ করুন'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
