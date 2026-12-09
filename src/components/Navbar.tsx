import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { SyncStatusIndicator } from './SyncStatusIndicator';
import { PWAInstallButton } from './PWAInstallButton';
import { formatBanglaDate, getTodayDateString, toBanglaNumber, getRunningAcademicYear } from '../utils/formatters';
import { School, ShieldCheck, UserCheck, ChevronDown, Check, LogOut, Crown, Building } from 'lucide-react';
import { InstitutionLogo } from './InstitutionLogo';

interface NavbarProps {
  onToggleSidebar?: () => void;
  activeTab: string;
  onRequestAdminSwitch?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onRequestAdminSwitch }) => {
  const {
    settings,
    userRole,
    setUserRole,
    teachers,
    currentTeacherId,
    currentTeacher,
    setCurrentTeacherId,
    currentUserPermissions,
    storageStats,
    currentUser,
    currentUserName,
    logout,
  } = useApp();

  const [isTeacherDropdownOpen, setIsTeacherDropdownOpen] = useState(false);
  const todayDate = formatBanglaDate(getTodayDateString());

  const activePermsCount =
    userRole === 'admin'
      ? 21
      : Object.values(currentUserPermissions).filter(Boolean).length;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 lg:px-6 py-2.5 flex items-center justify-between shadow-xs">
      <div className="flex items-center gap-3">
        <InstitutionLogo
          src={settings.logoUrl}
          alt={settings.name || 'দারুল ইহসান মাদরাসা লোগো'}
          size="md"
          className="border border-emerald-200/80 p-0.5 shadow-xs"
        />
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base sm:text-lg font-extrabold text-slate-900 leading-tight">
              {settings.name}
            </h1>
            <span className="hidden md:inline-block px-2 py-0.5 text-[11px] font-semibold bg-blue-100/90 text-blue-900 rounded-lg border border-blue-200/60">
              শিক্ষাবর্ষ: {getRunningAcademicYear(settings.academicYear)}
            </span>
          </div>
          <p className="text-xs text-slate-500 hidden sm:block">
            {todayDate} | {settings.tagline || 'দ্বীনি ও আধুনিক শিক্ষার সমন্বিত প্রতিষ্ঠান'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <SyncStatusIndicator />
        <PWAInstallButton />

        {/* Role and User Switcher for Admin & Staff */}
        <div className="hidden lg:flex items-center gap-2">
          <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 text-xs">
              <button
                onClick={() => {
                  if (userRole === 'staff' && onRequestAdminSwitch) {
                    onRequestAdminSwitch();
                  } else {
                    setUserRole('admin');
                    setIsTeacherDropdownOpen(false);
                  }
                }}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-lg transition font-medium cursor-pointer ${
                  userRole === 'admin'
                    ? 'bg-blue-700 text-white shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="অ্যাডমিন হিসেবে স্যুইচ করুন"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>অ্যাডমিন</span>
              </button>
              <button
                onClick={() => {
                  setUserRole('staff');
                  if (!currentTeacherId && teachers.length > 0) {
                    setCurrentTeacherId(teachers[0].id);
                  }
                }}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-lg transition font-medium cursor-pointer ${
                  userRole === 'staff'
                    ? 'bg-blue-700 text-white shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="শিক্ষক/স্টাফ একাউন্টে স্যুইচ করুন"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>শিক্ষক ({toBanglaNumber(activePermsCount)} অনুমতি)</span>
              </button>
            </div>

          {/* Teacher selector dropdown when in staff mode */}
          {userRole === 'staff' && (
            <div className="relative">
              <button
                onClick={() => setIsTeacherDropdownOpen(!isTeacherDropdownOpen)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 border border-blue-200 text-blue-900 rounded-xl text-xs font-semibold hover:bg-blue-100 transition cursor-pointer"
              >
                <span className="max-w-[130px] truncate">
                  {currentTeacher?.name || 'শিক্ষক নির্বাচন'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-blue-600" />
              </button>

              {isTeacherDropdownOpen && (
                <div className="absolute right-0 mt-1 w-64 bg-white rounded-2xl shadow-xl border border-slate-200 p-1.5 z-50 animate-in fade-in">
                  <div className="px-3 py-2 border-b border-slate-100 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    শিক্ষক একাউন্ট নির্বাচন করুন:
                  </div>
                  <div className="max-h-56 overflow-y-auto py-1">
                    {teachers.map((t) => {
                      const isCurrent = t.id === currentTeacherId;
                      const permCount = t.account?.permissions
                        ? Object.values(t.account.permissions).filter(Boolean).length
                        : 0;

                      return (
                        <button
                          key={t.id}
                          onClick={() => {
                            setCurrentTeacherId(t.id);
                            setIsTeacherDropdownOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between transition cursor-pointer ${
                            isCurrent
                              ? 'bg-blue-50 text-blue-900 font-bold'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <div className="truncate pr-2">
                            <div className="truncate">{t.name}</div>
                            <div className="text-[10px] text-slate-400 font-normal truncate">
                              {t.designation}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-mono">
                              {toBanglaNumber(permCount)}
                            </span>
                            {isCurrent && <Check className="w-3.5 h-3.5 text-blue-700" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* User Info & Logout Button */}
        <div className="flex items-center gap-2 pl-1 border-l border-slate-200">
          <div className="hidden sm:block text-right">
            <div className="text-xs font-bold text-slate-800 leading-tight truncate max-w-[120px]">
              {currentUser?.name || currentUserName}
            </div>
            <div className="text-[10px] text-slate-500 font-medium capitalize">
              {userRole === 'admin' ? 'মাদরাসা অ্যাডমিন' : 'শিক্ষক'}
            </div>
          </div>

          <button
            onClick={() => {
              logout();
            }}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition cursor-pointer"
            title="সেশন সমাপ্ত করে লগআউট করুন"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">লগআউট</span>
          </button>
        </div>
      </div>
    </header>
  );
};
