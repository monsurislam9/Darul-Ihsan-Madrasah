import React from 'react';
import {
  LayoutDashboard,
  GraduationCap,
  CalendarCheck,
  FileSpreadsheet,
  Receipt,
  Users2,
  BarChart3,
  Settings,
  ShieldCheck,
  UserCheck,
  Award,
  Users,
  Lock,
  Crown,
  LogOut,
  School,
  BookOpen,
  FileText,
  Scroll,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { toBanglaNumber } from '../utils/formatters';
import { TeacherPermissions } from '../types';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, setActiveTab }) => {
  const {
    students,
    teachers,
    userRole,
    storageStats,
    hasPermission,
    currentTeacher,
    currentUserPermissions,
    currentUser,
    currentUserName,
    logout,
  } = useApp();

  const isTabAllowed = (tabId: string): boolean => {
    switch (tabId) {
      case 'dashboard':
        return hasPermission('view_dashboard');
      case 'students':
        return hasPermission('view_students');
      case 'attendance':
      case 'attendance_reports':
        return hasPermission('morning_attendance') || hasPermission('afternoon_attendance');
      case 'fees':
        return hasPermission('view_fees') || hasPermission('collect_fees');
      case 'results':
        return (
          hasPermission('entry_results') ||
          hasPermission('manage_exams') ||
          hasPermission('publish_results')
        );
      case 'teachers':
        return hasPermission('manage_teachers');
      case 'reports':
        return hasPermission('view_reports');
      case 'classes':
        return hasPermission('manage_classes') || hasPermission('manage_subjects') || hasPermission('manage_settings');
      case 'settings':
        return hasPermission('manage_settings');
      case 'documents':
      case 'guardian':
        return true;
      default:
        return true;
    }
  };

  const navItems = [
    {
      id: 'dashboard',
      label: 'ড্যাশবোর্ড',
      subtext: 'সার্বিক চিত্র ও সতর্কতা',
      icon: LayoutDashboard,
    },
    {
      id: 'students',
      label: 'শিক্ষার্থী ব্যবস্থাপনা',
      subtext: 'ভর্তি, প্রোফাইল ও তালিকা',
      icon: GraduationCap,
      badge: toBanglaNumber(students.length),
    },
    {
      id: 'attendance',
      label: 'দুই সেশনের হাজিরা',
      subtext: 'সকাল ও বিকাল উপস্থিতি',
      icon: CalendarCheck,
    },
    {
      id: 'attendance_reports',
      label: 'হাজিরা রেজিস্টার',
      subtext: 'মাসিক ও শিক্ষার্থী বিবরণ',
      icon: FileSpreadsheet,
    },
    {
      id: 'fees',
      label: 'ফি আদায় ও রশিদ',
      subtext: 'বেতন গ্রহণ, বকেয়া ও মানিসিপ্ট',
      icon: Receipt,
    },
    {
      id: 'results',
      label: 'পরীক্ষা ও ফলাফল',
      subtext: 'নম্বর এন্ট্রি, গ্রেডিং ও মার্কশিট',
      icon: Award,
    },
    {
      id: 'documents',
      label: 'ডকুমেন্ট ও সনদপত্র',
      subtext: 'ছাড়পত্র, প্রত্যয়ন, সার্টিফিকেট ও আবেদন',
      icon: FileText,
    },
    {
      id: 'syllabus',
      label: 'সিলেবাস ও কারিকুলাম',
      subtext: 'পাঠ পরিকল্পনা ও নম্বর বণ্টন',
      icon: BookOpen,
    },
    {
      id: 'teachers',
      label: 'শিক্ষক ও স্টাফ',
      subtext: 'তালিকা, দায়িত্ব ও পারমিশন',
      icon: Users2,
      badge: toBanglaNumber(teachers.length),
    },
    {
      id: 'guardian',
      label: 'অভিভাবক প্যানেল',
      subtext: 'সন্তানের ফলাফল, ফি ও আবেদন (Demo)',
      icon: Users,
    },
    {
      id: 'reports',
      label: 'রিপোর্ট ও বিশ্লেষণ',
      subtext: 'বকেয়া তালিকা ও আর্থিক খতিয়ান',
      icon: BarChart3,
    },
    {
      id: 'classes',
      label: 'শ্রেণি ও বিষয় সেটিংস',
      subtext: 'শ্রেণি কাঠামো ও কারিকুলাম',
      icon: GraduationCap,
    },
    {
      id: 'settings',
      label: 'প্রতিষ্ঠান সেটিংস ও ব্যাকআপ',
      subtext: 'তথ্য, লোগো ও সিস্টেম রিস্টোর',
      icon: Settings,
    },
  ];

  const activeCount =
    userRole === 'admin'
      ? 21
      : Object.values(currentUserPermissions).filter(Boolean).length;

  return (
    <aside className="w-64 bg-slate-950 text-slate-300 flex-shrink-0 flex flex-col justify-between hidden md:flex border-r border-slate-800">
      <div className="py-4">
        <div className="px-5 mb-4 flex items-center justify-between">
          <p className="text-[11px] uppercase font-bold tracking-wider text-blue-400">
            প্রধান মেনু
          </p>
          {userRole === 'staff' && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-900/60 text-blue-300 border border-blue-700/50">
              {toBanglaNumber(activeCount)}/২১
            </span>
          )}
        </div>

        <nav className="space-y-1 px-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const allowed = isTabAllowed(item.id);

            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition cursor-pointer group ${
                  isActive
                    ? 'bg-gradient-to-r from-blue-700 to-indigo-800 text-white font-semibold shadow-md shadow-blue-900/40'
                    : allowed
                    ? 'text-slate-300 hover:bg-slate-900/80 hover:text-white'
                    : 'text-slate-500 hover:bg-slate-900/40 hover:text-slate-400'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <Icon
                      className={`w-5 h-5 flex-shrink-0 transition-transform group-hover:scale-105 ${
                        isActive
                          ? 'text-amber-300'
                          : allowed
                          ? 'text-slate-400 group-hover:text-blue-400'
                          : 'text-slate-600'
                      }`}
                    />
                    {!allowed && (
                      <span className="absolute -bottom-1 -right-1 bg-slate-900 rounded-full p-0.5 border border-slate-700">
                        <Lock className="w-2.5 h-2.5 text-amber-500" />
                      </span>
                    )}
                  </div>
                  <div>
                    <span className="block text-sm leading-tight">{item.label}</span>
                    <span
                      className={`block text-[10px] ${
                        isActive
                          ? 'text-blue-100'
                          : allowed
                          ? 'text-slate-500'
                          : 'text-slate-600'
                      }`}
                    >
                      {item.subtext}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {!allowed && (
                    <span className="text-[10px] text-amber-500 font-bold px-1.5 py-0.5 rounded bg-amber-950/60 border border-amber-800/40">
                      লক
                    </span>
                  )}
                  {item.badge && allowed && (
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                        isActive
                          ? 'bg-blue-950 text-white border border-blue-600/40'
                          : 'bg-slate-800 text-slate-300 group-hover:bg-slate-700'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-slate-800/80 space-y-3 bg-slate-950/40">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-400">বর্তমান মোড:</span>
          <div className="flex items-center gap-1">
            {userRole === 'admin' ? (
              <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-800/60">
                <ShieldCheck className="w-3.5 h-3.5" />
                অ্যাডমিন
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-sky-400 font-semibold bg-sky-950/80 px-2 py-0.5 rounded border border-sky-800/60">
                <UserCheck className="w-3.5 h-3.5" />
                {currentTeacher?.name ? currentTeacher.name.split(' ')[0] : 'শিক্ষক'}
              </span>
            )}
          </div>
        </div>

        {/* User Card */}
        <div className="text-[11px] text-slate-300 bg-slate-900/90 p-2.5 rounded-xl border border-slate-800 flex items-center justify-between">
          <div className="truncate pr-2">
            <div className="font-bold text-slate-100 truncate">
              {currentUser?.name || currentUserName}
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              {userRole === 'admin'
                ? 'দারুল ইহসান মাদরাসা অ্যাডমিন'
                : currentTeacher?.designation || 'শিক্ষক'}
            </div>
          </div>
          <button
            onClick={() => {
              logout();
            }}
            className="p-1.5 rounded-lg bg-rose-950/60 text-rose-300 hover:bg-rose-900 hover:text-white transition cursor-pointer border border-rose-800/40"
            title="লগআউট"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="text-[11px] text-slate-500 flex justify-between items-center">
          <span>IndexedDB লোকাল ডেটা:</span>
          <span className="text-emerald-400 font-mono font-medium">
            {toBanglaNumber(storageStats.studentsCount)} ছাত্র | {toBanglaNumber(storageStats.feesCount)} রসিদ
          </span>
        </div>
      </div>
    </aside>
  );
};
