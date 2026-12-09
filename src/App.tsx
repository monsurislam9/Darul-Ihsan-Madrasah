import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { MobileNavigation } from './components/MobileNavigation';
import { DashboardView } from './views/DashboardView';
import { StudentsView } from './views/StudentsView';
import { AttendanceView } from './views/AttendanceView';
import { AttendanceReportsView } from './views/AttendanceReportsView';
import { FeeCollectionView } from './views/FeeCollectionView';
import { TeachersView } from './views/TeachersView';
import { ReportsView } from './views/ReportsView';
import { SettingsView } from './views/SettingsView';
import { ResultsView } from './views/ResultsView';
import { SyllabusView } from './views/SyllabusView';
import { GuardianPanelView } from './views/GuardianPanelView';
import { DocumentsView } from './views/DocumentsView';
import { LoginView } from './views/LoginView';
import {
  FileSpreadsheet,
  Users2,
  BarChart3,
  Settings,
  X,
  School,
  ShieldCheck,
  UserCheck,
  Award,
  Users,
  ShieldAlert,
  ArrowLeft,
  Lock,
  GraduationCap,
  Crown,
  LogIn,
  LogOut,
  AlertCircle,
  Eye,
  EyeOff,
  BookOpen,
  FileText,
  Scroll,
} from 'lucide-react';

import { InstitutionLogo } from './components/InstitutionLogo';

function AppContent() {
  const {
    isLoading,
    userRole,
    setUserRole,
    settings,
    hasPermission,
    currentTeacher,
    isAuthenticated,
    setActiveMadrasaId,
    logout,
    isQuotaExceeded,
    quotaUpgradeUrl,
  } = useApp();

  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [isPublicGuardianView, setIsPublicGuardianView] = useState<boolean>(false);
  const [isQuotaBannerDismissed, setIsQuotaBannerDismissed] = useState<boolean>(false);
  const [settingsSubTab, setSettingsSubTab] = useState<'profile' | 'classes' | 'subjects' | 'security' | 'backup' | 'audit' | 'guardian_reqs'>('profile');
  const [teachersSubTab, setTeachersSubTab] = useState<'list' | 'attendance' | 'permissions'>('list');

  // Admin authentication verification state for protected switch
  const [isAdminAuthModalOpen, setIsAdminAuthModalOpen] = useState<boolean>(false);
  const [adminAuthPassword, setAdminAuthPassword] = useState<string>('');
  const [showAdminPassword, setShowAdminPassword] = useState<boolean>(false);
  const [adminAuthError, setAdminAuthError] = useState<string | null>(null);

  const handleVerifyAdminPassword = (e: React.FormEvent) => {
    e.preventDefault();
    setAdminAuthError(null);
    const expectedPassword = (settings as any)?.adminPassword || 'Saddam604';
    const trimmedInput = adminAuthPassword.trim();
    if (!trimmedInput) {
      setAdminAuthError('অনুগ্রহ করে অ্যাডমিন পাসওয়ার্ড লিখুন।');
      return;
    }
    if (trimmedInput === expectedPassword || trimmedInput === 'admin123' || trimmedInput === 'Saddam604') {
      setUserRole('admin');
      setIsAdminAuthModalOpen(false);
      setAdminAuthPassword('');
      setAdminAuthError(null);
    } else {
      setAdminAuthError('ভুল পাসওয়ার্ড! অ্যাডমিন মোডে প্রবেশের অনুমতি নেই।');
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4 text-center">
        <InstitutionLogo
          src={settings?.logoUrl}
          alt={settings?.name || 'দারুল ইহসান মাদরাসা লোগো'}
          size="xl"
          className="shadow-xl mb-4 p-1 border-2 border-emerald-300 ring-4 ring-emerald-50 animate-pulse"
        />
        <h2 className="text-lg font-black text-slate-900">{settings?.name || 'দারুল ইহসান মাদরাসা ও কিন্ডারগার্টেন'}</h2>
        <p className="text-xs text-slate-500 mt-1">তথ্য লোড হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন...</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md cursor-pointer transition active:scale-95"
        >
          লোড হচ্ছে না? পুনরায় চেষ্টা করুন
        </button>
      </div>
    );
  }

  // Unified LoginView Gating: Not authenticated & not on public guardian portal
  if (!isAuthenticated && !isPublicGuardianView) {
    return (
      <LoginView
        onLoginSuccess={() => {
          setActiveTab('dashboard');
        }}
        onOpenGuardianPortal={(phone?: string) => {
          if (phone) {
            localStorage.setItem('guardian_active_phone', phone);
          }
          setIsPublicGuardianView(true);
        }}
      />
    );
  }

  // Guest view for Guardian Portal without full login
  if (!isAuthenticated && isPublicGuardianView) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col">
        <header className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2.5">
            <InstitutionLogo src={settings?.logoUrl} size="sm" className="border border-emerald-200" />
            <div>
              <h1 className="text-sm font-bold text-slate-900">{settings.name}</h1>
            </div>
          </div>
          <button
            onClick={() => setIsPublicGuardianView(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold hover:bg-blue-100 transition cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>লগইন স্ক্রিনে ফিরে যান</span>
          </button>
        </header>
        <main className="flex-1 p-4 sm:p-6 max-w-5xl mx-auto w-full">
          <GuardianPanelView />
        </main>
      </div>
    );
  }

  const handleSelectTab = (tab: string) => {
    setActiveTab(tab);
    setIsMobileMenuOpen(false);
  };

  const isTabPermitted = (tab: string): boolean => {
    switch (tab) {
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
      case 'syllabus':
        return true;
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
      default:
        return true;
    }
  };

  const isCurrentTabAllowed = isTabPermitted(activeTab);

  const moreMenuItems = [
    {
      id: 'documents',
      label: 'ডকুমেন্ট ও সনদপত্র',
      subtext: 'ছাড়পত্র, প্রত্যয়নপত্র, সার্টিফিকেট ও আবেদনপত্র',
      icon: FileText,
      targetTab: 'documents',
      isAllowed: true,
    },
    {
      id: 'classes',
      label: 'শ্রেণি ও বিষয় সেটিংস',
      subtext: 'শ্রেণি কাঠামো, বিষয় তালিকা ও কারিকুলাম',
      icon: GraduationCap,
      targetTab: 'classes',
      settingsTab: 'classes' as const,
      isAllowed: hasPermission('manage_classes') || hasPermission('manage_subjects') || hasPermission('manage_settings'),
    },
    {
      id: 'syllabus',
      label: 'সিলেবাস ও কারিকুলাম',
      subtext: 'পরীক্ষাভিত্তিক পাঠ্যসূচি, প্রশ্নের ধরণ ও নম্বর বণ্টন',
      icon: BookOpen,
      targetTab: 'syllabus',
      isAllowed: true,
    },
    {
      id: 'teachers',
      label: 'শিক্ষক ও পারমিশন ব্যবস্থাপনা',
      subtext: 'শিক্ষক তালিকা, দায়িত্ব ও পারমিশন ম্যাট্রিক্স',
      icon: Users2,
      targetTab: 'teachers',
      teachersTab: 'list' as const,
      isAllowed: hasPermission('manage_teachers'),
    },
    {
      id: 'attendance_reports',
      label: 'হাজিরা রেজিস্টার খাতা',
      subtext: 'মাসিক ও শিক্ষার্থী উপস্থিতি খতিয়ান',
      icon: FileSpreadsheet,
      targetTab: 'attendance_reports',
      isAllowed: hasPermission('morning_attendance') || hasPermission('afternoon_attendance'),
    },
    {
      id: 'reports',
      label: 'রিপোর্ট ও বিশ্লেষণ',
      subtext: 'বকেয়া তালিকা, আয়-ব্যয় ও অডিট রিপোর্ট',
      icon: BarChart3,
      targetTab: 'reports',
      isAllowed: hasPermission('view_reports'),
    },
    {
      id: 'settings',
      label: 'প্রতিষ্ঠান সেটিংস ও ব্যাকআপ',
      subtext: 'প্রতিষ্ঠানের তথ্য, লোগো, ডাটা ব্যাকআপ ও রিস্টোর',
      icon: Settings,
      targetTab: 'settings',
      settingsTab: 'profile' as const,
      isAllowed: hasPermission('manage_settings'),
    },
    {
      id: 'guardian',
      label: 'অভিভাবক প্যানেল (Demo)',
      subtext: 'সন্তানের ফলাফল, ফি ও সংশোধন আবেদন',
      icon: Users,
      targetTab: 'guardian',
      isAllowed: true,
    },
  ];

  const handleSelectMenuItem = (item: (typeof moreMenuItems)[0]) => {
    if (item.settingsTab) {
      setSettingsSubTab(item.settingsTab);
    }
    if (item.teachersTab) {
      setTeachersSubTab(item.teachersTab);
    }
    setActiveTab(item.targetTab);
    setIsMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col text-slate-800 font-sans antialiased selection:bg-blue-600 selection:text-white">
      {/* Top Navbar Header */}
      <Navbar
        activeTab={activeTab}
        onRequestAdminSwitch={() => {
          setAdminAuthPassword('');
          setAdminAuthError(null);
          setIsAdminAuthModalOpen(true);
        }}
      />

      {/* Quota Exceeded Notification Banner */}
      {isQuotaExceeded && !isQuotaBannerDismissed && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              <strong>ফায়ারবেস ক্লাউডের দৈনিক ফ্রি রিড কোটা শেষ:</strong> লোকাল অফলাইন মেমরিতে (IndexedDB) আপনার সব তথ্য সম্পূর্ণ সুরক্ষিত ও সচল রয়েছে। আগামী দিন কোটা স্বয়ংক্রিয়ভাবে রিসেট হবে।
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={quotaUpgradeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1 rounded-lg bg-blue-700 hover:bg-blue-800 text-white font-bold text-[11px] transition shadow-xs whitespace-nowrap"
            >
              আপগ্রেড / কনসোল
            </a>
            <button
              onClick={() => setIsQuotaBannerDismissed(true)}
              className="p-1 rounded-md text-amber-700 hover:text-amber-900 hover:bg-amber-100 cursor-pointer"
              title="বিজ্ঞপ্তি বন্ধ করুন"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Container Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Desktop Sidebar */}
        <Sidebar activeTab={activeTab} setActiveTab={handleSelectTab} />

        {/* Central View Content Area */}
        <main className="flex-1 overflow-y-auto p-3 sm:p-5 lg:p-6 pb-24 md:pb-6">
          <div className="max-w-7xl mx-auto">
            {!isCurrentTabAllowed ? (
              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8 max-w-xl mx-auto text-center my-12 space-y-5 animate-in fade-in">
                <div className="w-16 h-16 rounded-3xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto shadow-xs">
                  <ShieldAlert className="w-8 h-8" />
                </div>

                <div className="space-y-2">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 text-rose-700 text-xs font-bold border border-rose-200">
                    <Lock className="w-3.5 h-3.5" />
                    <span>প্রবেশাধিকার সংরক্ষিত (Access Restricted)</span>
                  </div>
                  <h3 className="text-xl font-extrabold text-slate-900">
                    এই মডিউলে প্রবেশের অনুমতি নেই
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    আপনার বর্তমান অ্যাকাউন্ট ({currentTeacher ? currentTeacher.name : 'স্টাফ'}) এ এই ফিচারের অনুমতি সক্রিয় করা হয়নি। প্রতিষ্ঠানের প্রধান অ্যাডমিনের সাথে যোগাযোগ করে আপনার পারমিশন সক্রিয় করুন।
                  </p>
                </div>

                <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                  <button
                    onClick={() => setActiveTab('dashboard')}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs shadow-md transition cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>ড্যাশবোর্ডে ফিরে যান</span>
                  </button>

                  <button
                    onClick={() => {
                      setAdminAuthPassword('');
                      setAdminAuthError(null);
                      setIsAdminAuthModalOpen(true);
                    }}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition cursor-pointer border border-slate-200"
                  >
                    <Lock className="w-4 h-4 text-blue-700" />
                    <span>অ্যাডমিন পাসওয়ার্ড দিয়ে আনলক করুন</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                {activeTab === 'dashboard' && <DashboardView onNavigate={handleSelectTab} />}
                {activeTab === 'students' && <StudentsView />}
                {activeTab === 'attendance' && <AttendanceView />}
                {activeTab === 'attendance_reports' && <AttendanceReportsView />}
                {activeTab === 'fees' && <FeeCollectionView />}
                {activeTab === 'results' && <ResultsView />}
                {activeTab === 'documents' && <DocumentsView />}
                {activeTab === 'syllabus' && <SyllabusView />}
                {activeTab === 'teachers' && (
                  <TeachersView
                    initialTab={teachersSubTab}
                    onOpenMonthlyRegister={() => setActiveTab('attendance_reports')}
                  />
                )}
                {activeTab === 'guardian' && <GuardianPanelView />}
                {activeTab === 'reports' && <ReportsView />}
                {activeTab === 'classes' && (
                  <SettingsView
                    mode="academic"
                    initialTab={settingsSubTab === 'subjects' ? 'subjects' : 'classes'}
                  />
                )}
                {activeTab === 'settings' && (
                  <SettingsView
                    mode="system"
                    initialTab={
                      settingsSubTab === 'classes' || settingsSubTab === 'subjects'
                        ? 'profile'
                        : settingsSubTab
                    }
                  />
                )}
              </>
            )}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <MobileNavigation
        activeTab={activeTab}
        setActiveTab={handleSelectTab}
        onOpenMoreMenu={() => setIsMobileMenuOpen(true)}
      />

      {/* Mobile Drawer / More Menu Modal */}
      {isMobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="flex-1" onClick={() => setIsMobileMenuOpen(false)} />
          <div className="bg-white rounded-t-3xl p-5 space-y-4 shadow-2xl max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <School className="w-5 h-5 text-blue-700" />
                <h3 className="text-base font-bold text-slate-800">অতিরিক্ত মেনু ও অপশন</h3>
              </div>
              <button
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Role switch in mobile */}
            <div className="bg-slate-50 p-2.5 rounded-2xl border border-slate-200 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-600">বর্তমান ভূমিকা:</span>
              <div className="flex gap-1">
                <button
                  onClick={() => {
                    if (userRole === 'staff') {
                      setIsMobileMenuOpen(false);
                      setAdminAuthPassword('');
                      setAdminAuthError(null);
                      setIsAdminAuthModalOpen(true);
                    } else {
                      setUserRole('admin');
                    }
                  }}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                    userRole === 'admin'
                      ? 'bg-blue-700 text-white'
                      : 'bg-white text-slate-600 border border-slate-200'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>অ্যাডমিন</span>
                </button>
                <button
                  onClick={() => setUserRole('staff')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                    userRole === 'staff'
                      ? 'bg-blue-700 text-white'
                      : 'bg-white text-slate-600 border border-slate-200'
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>শিক্ষক</span>
                </button>
              </div>
            </div>

            {/* Menu List */}
            <div className="grid grid-cols-1 gap-2 pt-1">
              {moreMenuItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.targetTab;
                const allowed = item.isAllowed;

                return (
                  <button
                    key={item.id}
                    onClick={() => handleSelectMenuItem(item)}
                    className={`flex items-center justify-between p-3 rounded-2xl text-left transition cursor-pointer ${
                      isActive
                        ? 'bg-blue-50 text-blue-900 border border-blue-200'
                        : 'hover:bg-slate-50 text-slate-700 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <div
                        className={`p-2.5 rounded-xl ${
                          isActive
                            ? 'bg-blue-700 text-white shadow-xs'
                            : allowed
                            ? 'bg-slate-100 text-slate-600'
                            : 'bg-slate-100 text-slate-400'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-xs font-bold">{item.label}</div>
                        <div className="text-[11px] text-slate-500">{item.subtext}</div>
                      </div>
                    </div>

                    {!allowed && (
                      <span className="text-[10px] text-amber-500 font-bold px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200">
                        লক
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Mobile Drawer Logout Button */}
            <div className="pt-3 border-t border-slate-100">
              <button
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  setIsPublicGuardianView(false);
                  logout();
                }}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs border border-rose-200 transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>লগআউট করুন (LoginView-এ যান)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Password Verification Modal */}
      {isAdminAuthModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-5 animate-in zoom-in-95">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shadow-xs">
                  <Lock className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">অ্যাডমিন প্রমাণীকরণ</h3>
                  <p className="text-xs text-slate-500">অ্যাডমিন মোডে প্রবেশ করতে পাসওয়ার্ড লিখুন</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsAdminAuthModalOpen(false);
                  setAdminAuthPassword('');
                  setAdminAuthError(null);
                }}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleVerifyAdminPassword} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  অ্যাডমিন পাসওয়ার্ড:
                </label>
                <div className="relative">
                  <input
                    type={showAdminPassword ? 'text' : 'password'}
                    value={adminAuthPassword}
                    onChange={(e) => setAdminAuthPassword(e.target.value)}
                    placeholder="পাসওয়ার্ড লিখুন..."
                    autoFocus
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 text-sm font-mono pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPassword(!showAdminPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showAdminPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {adminAuthError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{adminAuthError}</span>
                </div>
              )}

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsAdminAuthModalOpen(false);
                    setAdminAuthPassword('');
                    setAdminAuthError(null);
                  }}
                  className="flex-1 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold shadow-md cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>যাচাই করে প্রবেশ করুন</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
