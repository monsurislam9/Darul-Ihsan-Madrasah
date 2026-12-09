import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { UserRole } from '../types';
import {
  Lock,
  User,
  ShieldCheck,
  UserCheck,
  Eye,
  EyeOff,
  LogIn,
  AlertCircle,
  Users,
  CheckCircle2,
  Megaphone,
  Phone,
  Mail,
  GraduationCap,
} from 'lucide-react';
import { InstitutionLogo } from '../components/InstitutionLogo';
import {
  isMatchingPhoneNumber,
  normalizePhoneNumberForMatching,
  toBanglaNumber,
} from '../utils/formatters';

interface LoginViewProps {
  onLoginSuccess?: (role: UserRole) => void;
  onOpenGuardianPortal?: (phone?: string) => void;
}

type LoginTabRole = 'admin' | 'staff' | 'guardian';

export const LoginView: React.FC<LoginViewProps> = ({
  onLoginSuccess,
  onOpenGuardianPortal,
}) => {
  const { login, settings, setUserRole, students } = useApp();

  const [activeTab, setActiveTab] = useState<LoginTabRole>('admin');
  const [identifier, setIdentifier] = useState<string>(''); // email, username or phone
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [rememberMe, setRememberMe] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleTabChange = (tab: LoginTabRole) => {
    setActiveTab(tab);
    setIdentifier('');
    setPassword('');
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleAdminOrTeacherSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const trimmedIdentifier = identifier.trim();
    const trimmedPass = password.trim();

    if (!trimmedIdentifier) {
      setErrorMessage(
        activeTab === 'admin'
          ? 'অনুগ্রহ করে অ্যাডমিন ইমেইল বা ইউজার আইডি লিখুন।'
          : 'অনুগ্রহ করে শিক্ষকের মোবাইল নম্বর বা ইউজার আইডি লিখুন।'
      );
      return;
    }
    if (!trimmedPass) {
      setErrorMessage('অনুগ্রহ করে পাসওয়ার্ড লিখুন।');
      return;
    }

    setIsLoading(true);

    try {
      const targetRole: UserRole = activeTab === 'admin' ? 'admin' : 'staff';
      let result = await login(trimmedIdentifier, trimmedPass, targetRole);

      // If user provided valid credentials for the other tab, gracefully auto-authenticate
      if (!result.success && result.error?.includes('ভুল রোল নির্বাচন')) {
        const autoResult = await login(trimmedIdentifier, trimmedPass);
        if (autoResult.success && autoResult.user) {
          result = autoResult;
          if (autoResult.user.role === 'admin' || autoResult.user.role === 'master_admin') {
            setActiveTab('admin');
          } else {
            setActiveTab('staff');
          }
        }
      }

      if (!result.success) {
        setErrorMessage(
          result.error ||
            (activeTab === 'admin'
              ? 'অ্যাডমিন ইমেইল/ইউজার আইডি বা পাসওয়ার্ড সঠিক নয়।'
              : 'শিক্ষকের মোবাইল নম্বর বা পাসওয়ার্ড সঠিক নয়।')
        );
        setIsLoading(false);
        return;
      }

      const actualRole: UserRole = result.user?.role || targetRole;
      setUserRole(actualRole);
      setSuccessMessage(
        actualRole === 'admin' || actualRole === 'master_admin'
          ? 'অ্যাডমিন লগইন সফল হয়েছে! ড্যাশবোর্ডে নিয়ে যাওয়া হচ্ছে...'
          : 'শিক্ষক লগইন সফল হয়েছে! পোর্টালে নিয়ে যাওয়া হচ্ছে...'
      );

      setTimeout(() => {
        if (onLoginSuccess) {
          onLoginSuccess(actualRole);
        }
      }, 350);
    } catch (err: any) {
      setErrorMessage(
        err?.message || 'লগইন প্রক্রিয়া সম্পন্ন করতে ব্যর্থ হয়েছে। পুনরায় চেষ্টা করুন।'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleGuardianSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const trimmedPhone = identifier.trim();
    if (!trimmedPhone) {
      setErrorMessage('অনুগ্রহ করে আপনার নিবন্ধিত মোবাইল নম্বরটি প্রদান করুন।');
      return;
    }

    const cleanInputDigits = normalizePhoneNumberForMatching(trimmedPhone);
    if (cleanInputDigits.length < 8) {
      setErrorMessage('সঠিক ও কার্যকর মোবাইল নম্বর প্রদান করুন (কমপক্ষে ১০-১১ ডিজিট)।');
      return;
    }

    // STRICT ISOLATION CHECK: Validate that at least one student has this registered phone
    const matchingStudents = students.filter((s) => {
      return (
        isMatchingPhoneNumber(s.guardianPhone, trimmedPhone) ||
        isMatchingPhoneNumber(s.emergencyContact, trimmedPhone) ||
        isMatchingPhoneNumber((s as any).phone, trimmedPhone)
      );
    });

    if (matchingStudents.length === 0) {
      setErrorMessage(
        '❌ এই মোবাইল নম্বরটি দিয়ে কোনো শিক্ষার্থী নিবন্ধিত নেই! অন্যের সংরক্ষিত তথ্য দেখার অনুমতি নেই। ভর্তির সময় প্রদত্ত সঠিক মোবাইল নম্বর প্রদান করুন অথবা মাদরাসা কর্তৃপক্ষের সাথে যোগাযোগ করুন।'
      );
      return;
    }

    setIsLoading(true);
    setSuccessMessage(
      '✅ অভিভাবক মোবাইল নম্বর যাচাই সম্পন্ন! (' + toBanglaNumber(matchingStudents.length) + ' জন সন্তান নিবন্ধিত)। পোর্টালে প্রবেশ করা হচ্ছে...'
    );

    // Store verified guardian phone so GuardianPanelView opens ONLY this parent's students
    try {
      localStorage.setItem('guardian_active_phone', trimmedPhone);
    } catch (err) {
      // ignore localstorage errors
    }

    setTimeout(() => {
      setIsLoading(false);
      if (onOpenGuardianPortal) {
        onOpenGuardianPortal(trimmedPhone);
      }
    }, 400);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex flex-col justify-center items-center px-4 py-8 sm:px-6 relative overflow-hidden">
      {/* Decorative Glow */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Main Card Container */}
      <div className="w-full max-w-md sm:max-w-lg relative z-10 animate-in fade-in zoom-in-95 duration-200">
        <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden">
          
          {/* Top Header Section with Royal Blue Gradient */}
          <div className="p-6 pb-5 sm:p-7 sm:pb-6 text-center bg-gradient-to-br from-blue-600 via-indigo-700 to-blue-800 text-white relative overflow-hidden">
            {/* Subtle light accents */}
            <div className="absolute -top-10 -right-10 w-36 h-36 bg-white/10 rounded-full blur-xl pointer-events-none" />
            <div className="absolute -bottom-10 -left-10 w-36 h-36 bg-blue-400/20 rounded-full blur-xl pointer-events-none" />

            {/* 1. Centered Madrasah Logo */}
            <div className="flex justify-center mb-3 relative z-10">
              <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-2xl bg-white p-1.5 border-2 border-white/50 shadow-lg flex items-center justify-center ring-4 ring-white/20">
                <InstitutionLogo
                  src={settings?.logoUrl}
                  alt={settings?.name || 'মাদরাসা লোগো'}
                  size="lg"
                  className="w-full h-full object-contain"
                />
              </div>
            </div>

            {/* 2. Madrasah Name in a Single Line */}
            <h1
              className="text-lg sm:text-xl font-black text-white tracking-tight truncate whitespace-nowrap px-1 relative z-10 drop-shadow-sm"
              title={settings?.name || 'দারুল ইহসান মাদরাসা ও কিন্ডারগার্টেন'}
            >
              {settings?.name || 'দারুল ইহসান মাদরাসা ও কিন্ডারগার্টেন'}
            </h1>

            {/* 3. Running Marquee Notice */}
            <div className="mt-3.5 bg-white/15 backdrop-blur-md border border-white/25 rounded-xl px-2.5 py-1.5 flex items-center gap-2 overflow-hidden shadow-inner relative z-10">
              <div className="flex items-center justify-center shrink-0 w-6 h-6 rounded-lg bg-amber-400 text-slate-900 shadow-sm">
                <Megaphone className="w-3.5 h-3.5 animate-pulse text-amber-950" />
              </div>
              <div className="overflow-hidden whitespace-nowrap flex-1 relative">
                <span className="animate-marquee text-xs font-semibold text-white drop-shadow-xs">
                  {settings?.tagline
                    ? `${settings.tagline} • নতুন শিক্ষাবর্ষের ভর্তি কার্যক্রম চলছে • পরীক্ষার ফলাফল ও নিয়মিত নোটিশ দেখতে সংশ্লিষ্ট রোলে লগইন করুন।`
                    : 'দারুল ইহসান মাদরাসা ও কিন্ডারগার্টেনে নতুন শিক্ষাবর্ষের ভর্তি কার্যক্রম চলছে • সকল শিক্ষার্থী ও সম্মানিত অভিভাবকদের নিয়মিত ক্লাসে উপস্থিতি বজায় রাখার অনুরোধ করা হচ্ছে • যেকোনো তথ্যের জন্য মাদরাসা অফিসে যোগাযোগ করুন।'}
                </span>
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-7 space-y-5">
            {/* 4. Side-by-Side 3 Role Boxes: এডমিন, শিক্ষক, অভিভাবক */}
            <div>
              <div className="grid grid-cols-3 gap-2 p-1.5 bg-slate-100/90 rounded-2xl border border-slate-200/90">
                {/* 1. Admin Box */}
                <button
                  type="button"
                  onClick={() => handleTabChange('admin')}
                  className={`flex flex-col items-center justify-center py-2.5 px-1.5 rounded-xl text-center transition-all cursor-pointer ${
                    activeTab === 'admin'
                      ? 'bg-gradient-to-br from-blue-700 to-indigo-800 text-white shadow-md font-bold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                  }`}
                >
                  <ShieldCheck
                    className={`w-5 h-5 mb-1 ${
                      activeTab === 'admin' ? 'text-amber-300' : 'text-blue-600'
                    }`}
                  />
                  <span className="text-xs sm:text-sm font-bold leading-tight">এডমিন</span>
                  <span className="text-[10px] opacity-80 mt-0.5 truncate max-w-full">
                    মাদরাসা পরিচালনা
                  </span>
                </button>

                {/* 2. Teacher Box */}
                <button
                  type="button"
                  onClick={() => handleTabChange('staff')}
                  className={`flex flex-col items-center justify-center py-2.5 px-1.5 rounded-xl text-center transition-all cursor-pointer ${
                    activeTab === 'staff'
                      ? 'bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-md font-bold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                  }`}
                >
                  <UserCheck
                    className={`w-5 h-5 mb-1 ${
                      activeTab === 'staff' ? 'text-amber-300' : 'text-emerald-600'
                    }`}
                  />
                  <span className="text-xs sm:text-sm font-bold leading-tight">শিক্ষক</span>
                  <span className="text-[10px] opacity-80 mt-0.5 truncate max-w-full">
                    ক্লাস ও হাজিরা
                  </span>
                </button>

                {/* 3. Guardian Box */}
                <button
                  type="button"
                  onClick={() => handleTabChange('guardian')}
                  className={`flex flex-col items-center justify-center py-2.5 px-1.5 rounded-xl text-center transition-all cursor-pointer ${
                    activeTab === 'guardian'
                      ? 'bg-gradient-to-br from-purple-600 to-indigo-700 text-white shadow-md font-bold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                  }`}
                >
                  <Users
                    className={`w-5 h-5 mb-1 ${
                      activeTab === 'guardian' ? 'text-amber-300' : 'text-purple-600'
                    }`}
                  />
                  <span className="text-xs sm:text-sm font-bold leading-tight">অভিভাবক</span>
                  <span className="text-[10px] opacity-80 mt-0.5 truncate max-w-full">
                    সন্তানের তথ্য
                  </span>
                </button>
              </div>
            </div>

            {/* Error Message Box */}
            {errorMessage && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5 animate-in fade-in">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                <div className="leading-relaxed font-medium">{errorMessage}</div>
              </div>
            )}

            {/* Success Message Box */}
            {successMessage && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2.5 animate-in fade-in">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <div className="font-bold">{successMessage}</div>
              </div>
            )}

            {/* Role-Specific Form */}
            {activeTab === 'admin' && (
              <form onSubmit={handleAdminOrTeacherSubmit} className="space-y-4">
                {/* Admin Identifier: Email or User ID */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    অ্যাডমিন ইমেইল বা ইউজার আইডি
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Mail className="w-4 h-4" />
                    </div>
                    <input
                      type="text"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="admin অথবা ইমেইল / ইউজার আইডি"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition"
                      autoComplete="username"
                      required
                    />
                  </div>
                </div>

                {/* Password Input */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-slate-700">
                      পাসওয়ার্ড (Password)
                    </label>
                    <span className="text-[11px] text-slate-400">কেস-সেনসিটিভ</span>
                  </div>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Lock className="w-4 h-4" />
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="অ্যাডমিন পাসওয়ার্ড লিখুন"
                      className="w-full pl-10 pr-11 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition"
                      autoComplete="current-password"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Remember Me Checkbox */}
                <div className="flex items-center justify-between text-xs pt-0.5">
                  <label className="flex items-center gap-2 cursor-pointer text-slate-600 select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="rounded text-blue-600 focus:ring-blue-500 border-slate-300 w-4 h-4"
                    />
                    <span>লগইন সেশন মনে রাখুন</span>
                  </label>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 px-4 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-800 hover:to-indigo-800 shadow-md shadow-blue-700/20 active:scale-[0.99] transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {isLoading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>যাচাই করা হচ্ছে...</span>
                    </>
                  ) : (
                    <>
                      <LogIn className="w-4 h-4" />
                      <span>অ্যাডমিন ড্যাশবোর্ডে প্রবেশ করুন</span>
                    </>
                  )}
                </button>
              </form>
            )}

            {activeTab === 'staff' && (
              <form onSubmit={handleAdminOrTeacherSubmit} className="space-y-4">
                {/* Teacher Identifier: Mobile Number */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    শিক্ষকের মোবাইল নম্বর
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Phone className="w-4 h-4" />
                    </div>
                    <input
                      type="text"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="০১xxxxxxxx অথবা মোবাইল নম্বর"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white transition"
                      autoComplete="username"
                      required
                    />
                  </div>
                </div>

                {/* Password Input */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-slate-700">
                      পাসওয়ার্ড (Password)
                    </label>
                    <span className="text-[11px] text-slate-400">কেস-সেনসিটিভ</span>
                  </div>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Lock className="w-4 h-4" />
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="শিক্ষকের পাসওয়ার্ড লিখুন"
                      className="w-full pl-10 pr-11 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white transition"
                      autoComplete="current-password"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Remember Me Checkbox */}
                <div className="flex items-center justify-between text-xs pt-0.5">
                  <label className="flex items-center gap-2 cursor-pointer text-slate-600 select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="rounded text-emerald-600 focus:ring-emerald-500 border-slate-300 w-4 h-4"
                    />
                    <span>লগইন সেশন মনে রাখুন</span>
                  </label>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 px-4 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 shadow-md shadow-emerald-700/20 active:scale-[0.99] transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {isLoading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>যাচাই করা হচ্ছে...</span>
                    </>
                  ) : (
                    <>
                      <LogIn className="w-4 h-4" />
                      <span>শিক্ষক পোর্টালে প্রবেশ করুন</span>
                    </>
                  )}
                </button>
              </form>
            )}

            {activeTab === 'guardian' && (
              <form onSubmit={handleGuardianSubmit} className="space-y-4">
                {/* Guardian Phone Input only (NO password) */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-slate-700">
                      অভিভাবকের মোবাইল নম্বর
                    </label>
                    <span className="text-[11px] text-purple-700 font-semibold bg-purple-50 px-2 py-0.5 rounded-md border border-purple-100">
                      পাসওয়ার্ড প্রয়োজন নেই
                    </span>
                  </div>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Phone className="w-4 h-4" />
                    </div>
                    <input
                      type="tel"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="০১৭১২-৩৪৫৬৭৮ অথবা মোবাইল নম্বর"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white transition font-medium"
                      autoComplete="tel"
                      required
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                    ভর্তির সময় যে মোবাইল নম্বরটি মাদরাসায় জমা দিয়েছিলেন তা লিখুন।
                  </p>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 px-4 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-purple-600 to-indigo-700 hover:from-purple-700 hover:to-indigo-800 shadow-md shadow-purple-700/20 active:scale-[0.99] transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {isLoading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>সন্তানের তথ্য লোড হচ্ছে...</span>
                    </>
                  ) : (
                    <>
                      <GraduationCap className="w-4 h-4" />
                      <span>সন্তানের তথ্যে প্রবেশ করুন</span>
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Footer Note */}
        <p className="text-center text-xs text-slate-400 mt-5">
          {settings?.name || 'দারুল ইহসান মাদরাসা ও কিন্ডারগার্টেন'} &copy; {new Date().getFullYear()} — সকল স্বত্ব সংরক্ষিত
        </p>
      </div>
    </div>
  );
};
