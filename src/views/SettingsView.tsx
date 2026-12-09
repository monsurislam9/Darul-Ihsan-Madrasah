import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { SchoolSettings, ClassDefinition, AuditLog, UserRole, Subject, Madrasa } from '../types';
import {
  toBanglaNumber,
  formatCurrency,
  formatBanglaDate,
  sortClassesByPedagogicalOrder,
} from '../utils/formatters';
import { getAuditLogs, getExamMarksForSubject, getSchoolSettings } from '../db/indexedDB';
import { BanglaNumberInput } from '../components/BanglaNumberInput';
import {
  Settings,
  Shield,
  Database,
  Building,
  GraduationCap,
  Download,
  Upload,
  RefreshCw,
  Trash2,
  Save,
  CheckCircle2,
  AlertTriangle,
  History,
  Lock,
  UserCheck,
  Plus,
  Edit2,
  X,
  FileJson,
  HardDrive,
  Image as ImageIcon,
  BookOpen,
  Check,
  Sparkles,
  ArrowUp,
  ArrowDown,
  Key,
  Phone,
  User,
  MapPin,
  Mail,
  ShieldCheck,
} from 'lucide-react';

interface SettingsViewProps {
  initialTab?: 'profile' | 'classes' | 'subjects' | 'security' | 'backup' | 'audit' | 'guardian_reqs';
  mode?: 'all' | 'academic' | 'system';
}

export const SettingsView: React.FC<SettingsViewProps> = ({ initialTab, mode = 'system' }) => {
  const {
    settings,
    updateSettingsAction,
    userRole,
    setUserRole,
    currentUserName,
    setCurrentUserName,
    storageStats,
    guardianRequests,
    resolveGuardianRequestAction,
    exportBackupAction,
    restoreBackupAction,
    seedDemoAction,
    wipeAllAction,
    students,
    subjects,
    saveSubjectAction,
    deleteSubjectAction,
    currentMadrasa,
    updateMadrasaAction,
    allMadrasas,
    activeMadrasaId,
    setActiveMadrasaId,
  } = useApp();

  const getResolvedInitialTab = () => {
    if (mode === 'academic') {
      return initialTab === 'subjects' ? 'subjects' : 'classes';
    }
    if (mode === 'system') {
      return initialTab && initialTab !== 'classes' && initialTab !== 'subjects'
        ? initialTab
        : 'profile';
    }
    return initialTab || 'profile';
  };

  const [activeTab, setActiveTab] = useState<'profile' | 'classes' | 'subjects' | 'security' | 'backup' | 'audit' | 'guardian_reqs'>(getResolvedInitialTab());

  useEffect(() => {
    if (mode === 'academic') {
      setActiveTab(initialTab === 'subjects' ? 'subjects' : 'classes');
    } else if (mode === 'system') {
      setActiveTab(initialTab && initialTab !== 'classes' && initialTab !== 'subjects' ? initialTab : 'profile');
    } else if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab, mode]);

  // Form state for school settings
  const [formData, setFormData] = useState<SchoolSettings>(settings);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [logoInputUrl, setLogoInputUrl] = useState('');

  // Class editing
  const [editingClass, setEditingClass] = useState<ClassDefinition | null>(null);
  const [isClassModalOpen, setIsClassModalOpen] = useState(false);
  const [newClassData, setNewClassData] = useState<Partial<ClassDefinition>>({
    id: '',
    name: '',
    sections: ['ক'],
    defaultFee: 500,
    sessions: 'both',
  });

  // Class and Subject Deletion States
  const [deleteClassCandidate, setDeleteClassCandidate] = useState<{
    classItem: ClassDefinition;
    enrolledStudentsCount: number;
    dependentSubjectsCount: number;
  } | null>(null);

  const [deleteSubjectCandidate, setDeleteSubjectCandidate] = useState<{
    subject: Subject;
    dependentMarksCount: number;
  } | null>(null);

  const [statusFeedback, setStatusFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Subject editing inside Settings
  const [selectedSubjectClassFilter, setSelectedSubjectClassFilter] = useState<string>('all');
  const [isSubjectModalOpen, setIsSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [subjectFormData, setSubjectFormData] = useState<Partial<Subject>>({
    id: '',
    code: '',
    name: '',
    classId: settings?.classes?.[0]?.id || 'nurani_shishu',
    fullMarks: 100,
    passMarks: 40,
    isActive: true,
  });

  // Audit Logs state
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);

  // Restore status
  const [restoreMessage, setRestoreMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isWipeModalOpen, setIsWipeModalOpen] = useState(false);
  const [isSeedModalOpen, setIsSeedModalOpen] = useState(false);

  // Active Branch / Unit in Settings (Multi-Tenant)
  const [selectedBranchId, setSelectedBranchId] = useState<string>(() => {
    if (activeMadrasaId && activeMadrasaId !== 'all') return activeMadrasaId;
    return 'madrasa_2';
  });

  const selectedBranchObj = useMemo(() => {
    return allMadrasas.find((m) => m.id === selectedBranchId) || currentMadrasa || allMadrasas[0];
  }, [allMadrasas, selectedBranchId, currentMadrasa]);

  // Admin & Director Security Credentials state
  const [adminSecurityForm, setAdminSecurityForm] = useState({
    principalName: '',
    address: '',
    phone: '',
    email: '',
    adminUsername: '',
    newAdminPassword: '',
  });
  const [adminSecuritySuccess, setAdminSecuritySuccess] = useState(false);
  const [adminSecurityError, setAdminSecurityError] = useState<string | null>(null);

  // Switch active branch in Settings and load that branch's configuration
  const handleSelectBranch = async (branchId: string) => {
    setSelectedBranchId(branchId);
    try {
      const cfg = await getSchoolSettings(branchId);
      const mObj = allMadrasas.find((m) => m.id === branchId);
      if (mObj && cfg) {
        cfg.madrasaId = branchId;
        cfg.name = mObj.name;
        cfg.address = mObj.address;
        cfg.phone = mObj.phone;
        cfg.email = mObj.email !== undefined && mObj.email !== '' ? mObj.email : (cfg.email || '');
        cfg.muhtamimName = mObj.principalName;
      }
      setFormData(cfg);
      if (cfg?.logoUrl) {
        setLogoInputUrl(cfg.logoUrl.startsWith('data:') ? '' : cfg.logoUrl);
      }
      if (mObj) {
        setAdminSecurityForm({
          principalName: mObj.principalName,
          address: mObj.address,
          phone: mObj.phone,
          email: mObj.email || '',
          adminUsername: mObj.adminUsername,
          newAdminPassword: '',
        });
      }
    } catch (e) {
      console.warn('Error loading branch settings:', e);
    }
  };

  useEffect(() => {
    if (selectedBranchObj) {
      setAdminSecurityForm({
        principalName: selectedBranchObj.principalName,
        address: selectedBranchObj.address,
        phone: selectedBranchObj.phone,
        email: selectedBranchObj.email || '',
        adminUsername: selectedBranchObj.adminUsername || '',
        newAdminPassword: '',
      });
      // also ensure formData has the branch id
      setFormData((prev) => ({
        ...prev,
        madrasaId: selectedBranchId,
        name: selectedBranchObj.name,
        address: selectedBranchObj.address,
        phone: selectedBranchObj.phone,
        email: selectedBranchObj.email || prev.email,
        muhtamimName: selectedBranchObj.principalName,
      }));
    }
  }, [selectedBranchId, selectedBranchObj]);

  const handleSaveAdminSecurity = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminSecurityError(null);
    try {
      if (selectedBranchObj) {
        const updatedM: Madrasa = {
          ...selectedBranchObj,
          id: selectedBranchId,
          principalName: adminSecurityForm.principalName.trim() || selectedBranchObj.principalName,
          address: adminSecurityForm.address.trim() || selectedBranchObj.address,
          phone: adminSecurityForm.phone.trim() || selectedBranchObj.phone,
          email: adminSecurityForm.email.trim(),
          adminUsername: adminSecurityForm.adminUsername.trim() || selectedBranchObj.adminUsername,
          adminPassword: adminSecurityForm.newAdminPassword.trim()
            ? adminSecurityForm.newAdminPassword.trim()
            : selectedBranchObj.adminPassword || 'admin123',
          updatedAt: Date.now(),
        };
        await updateMadrasaAction(updatedM);
      }

      const updatedSettings: SchoolSettings = {
        ...formData,
        madrasaId: selectedBranchId,
        name: selectedBranchObj?.name || formData.name,
        muhtamimName: adminSecurityForm.principalName.trim() || formData.muhtamimName,
        address: adminSecurityForm.address.trim() || formData.address,
        phone: adminSecurityForm.phone.trim() || formData.phone,
        email: adminSecurityForm.email.trim() || formData.email,
      };
      await updateSettingsAction(updatedSettings);
      setFormData(updatedSettings);

      setAdminSecuritySuccess(true);
      setTimeout(() => setAdminSecuritySuccess(false), 3500);
    } catch (err: any) {
      setAdminSecurityError(err?.message || 'সংরক্ষণ ব্যর্থ হয়েছে।');
    }
  };

  useEffect(() => {
    if (activeTab === 'audit') {
      setIsLoadingLogs(true);
      getAuditLogs()
        .then((logs) => {
          setAuditLogs(logs);
        })
        .finally(() => {
          setIsLoadingLogs(false);
        });
    }
  }, [activeTab]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const toSave: SchoolSettings = {
      ...formData,
      madrasaId: selectedBranchId,
    };
    await updateSettingsAction(toSave);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      alert('লোগো ফাইলের আকার সর্বোচ্চ ২ মেগাবাইট হতে পারে।');
      return;
    }

    const reader = new FileReader();
    reader.onload = (uploadEvt) => {
      const base64 = uploadEvt.target?.result as string;
      setFormData((prev) => ({ ...prev, logoUrl: base64 }));
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleApplyLogoUrl = () => {
    if (!logoInputUrl.trim()) return;
    setFormData((prev) => ({ ...prev, logoUrl: logoInputUrl.trim() }));
  };

  const handleRemoveLogo = () => {
    setFormData((prev) => ({ ...prev, logoUrl: '' }));
    setLogoInputUrl('');
  };

  const handleSaveClass = async () => {
    if (!newClassData.name?.trim()) {
      alert('অনুগ্রহ করে শ্রেণির নাম লিখুন');
      return;
    }

    const classId = newClassData.id?.trim() || `cls_${Date.now()}`;
    const updatedClasses = [...formData.classes];
    const existingIndex = updatedClasses.findIndex((c) => c.id === classId);

    const classToSave: ClassDefinition = {
      id: classId,
      name: newClassData.name.trim(),
      sections: newClassData.sections && newClassData.sections.length > 0 ? newClassData.sections : ['ক'],
      defaultFee: Number(newClassData.defaultFee) || 0,
      sessions: (newClassData.sessions as any) || 'both',
    };

    if (existingIndex >= 0) {
      updatedClasses[existingIndex] = classToSave;
    } else {
      updatedClasses.push(classToSave);
    }

    // Auto-sort classes by standard educational hierarchy (Nursery/Shishu first, then 1st, 2nd, 3rd...)
    const sortedClasses = sortClassesByPedagogicalOrder(updatedClasses);

    const updatedSettings = {
      ...formData,
      classes: sortedClasses,
    };

    await updateSettingsAction(updatedSettings);
    setFormData(updatedSettings);
    setIsClassModalOpen(false);
    setEditingClass(null);
  };

  const handleSortClassesPedagogical = async () => {
    const sorted = sortClassesByPedagogicalOrder(formData.classes);
    const updatedSettings = {
      ...formData,
      classes: sorted,
    };
    await updateSettingsAction(updatedSettings);
    setFormData(updatedSettings);
    setStatusFeedback({
      type: 'success',
      text: 'শ্রেণিগুলোর ক্রম সফলভাবে সাজানো হয়েছে (নার্সারী / শিশু শ্রেণি প্রথমে, এরপর ১ম, ২য়, ৩য়... শ্রেণি)।',
    });
    setTimeout(() => setStatusFeedback(null), 4000);
  };

  const handleMoveClass = async (index: number, direction: 'up' | 'down') => {
    const newIdx = direction === 'up' ? index - 1 : index + 1;
    if (newIdx < 0 || newIdx >= formData.classes.length) return;
    const reordered = [...formData.classes];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(newIdx, 0, moved);
    const updatedSettings = {
      ...formData,
      classes: reordered,
    };
    await updateSettingsAction(updatedSettings);
    setFormData(updatedSettings);
  };

  const handleDeleteClass = (classId: string) => {
    const targetClass = formData.classes.find((c) => c.id === classId);
    if (!targetClass) return;

    const enrolledStudentsCount = students.filter((s) => s.classId === classId).length;
    const dependentSubjectsCount = subjects.filter((sub) => sub.classId === classId).length;

    setDeleteClassCandidate({
      classItem: targetClass,
      enrolledStudentsCount,
      dependentSubjectsCount,
    });
  };

  const handleConfirmDeleteClass = async () => {
    if (!deleteClassCandidate) return;
    const targetId = deleteClassCandidate.classItem.id;
    const targetName = deleteClassCandidate.classItem.name;

    try {
      const updatedClasses = formData.classes.filter((c) => c.id !== targetId);
      const updatedSettings = { ...formData, classes: updatedClasses };
      await updateSettingsAction(updatedSettings);
      setFormData(updatedSettings);
      setDeleteClassCandidate(null);
      setStatusFeedback({
        type: 'success',
        text: `'${targetName}' শ্রেণিটি সফলভাবে ডাটাবেজ থেকে মুছে ফেলা হয়েছে।`,
      });
      setTimeout(() => setStatusFeedback(null), 4000);
    } catch (err: any) {
      setStatusFeedback({
        type: 'error',
        text: `শ্রেণি মুছে ফেলতে ত্রুটি: ${err.message || 'অজানা ত্রুটি'}`,
      });
    }
  };

  const handleSaveSubject = async () => {
    if (!subjectFormData.name?.trim() || !subjectFormData.classId) {
      setStatusFeedback({
        type: 'error',
        text: 'অনুগ্রহ করে বিষয়ের নাম ও শ্রেণি নির্বাচন করুন',
      });
      return;
    }

    const subId = subjectFormData.id || `sub_${Date.now()}`;
    const subToSave: Subject = {
      id: subId,
      code: subjectFormData.code?.trim() || `SUB-${toBanglaNumber(subjects.length + 1)}`,
      name: subjectFormData.name.trim(),
      classId: subjectFormData.classId,
      fullMarks: Number(subjectFormData.fullMarks) || 100,
      passMarks: Number(subjectFormData.passMarks) || 40,
      isActive: subjectFormData.isActive ?? true,
    };

    await saveSubjectAction(subToSave);
    setIsSubjectModalOpen(false);
    setEditingSubject(null);
    setStatusFeedback({
      type: 'success',
      text: `'${subToSave.name}' বিষয়টি সফলভাবে সংরক্ষণ করা হয়েছে।`,
    });
    setTimeout(() => setStatusFeedback(null), 4000);
  };

  const handleDeleteSubject = async (subId: string, _subName?: string) => {
    const targetSubject = subjects.find((s) => s.id === subId);
    if (!targetSubject) return;

    try {
      const marks = await getExamMarksForSubject(subId);
      setDeleteSubjectCandidate({
        subject: targetSubject,
        dependentMarksCount: marks.length,
      });
    } catch (err) {
      setDeleteSubjectCandidate({
        subject: targetSubject,
        dependentMarksCount: 0,
      });
    }
  };

  const handleConfirmDeleteSubject = async () => {
    if (!deleteSubjectCandidate) return;
    const targetId = deleteSubjectCandidate.subject.id;
    const targetName = deleteSubjectCandidate.subject.name;

    try {
      await deleteSubjectAction(targetId);
      setDeleteSubjectCandidate(null);
      setStatusFeedback({
        type: 'success',
        text: `'${targetName}' বিষয়টি সফলভাবে ডাটাবেজ থেকে মুছে ফেলা হয়েছে।`,
      });
      setTimeout(() => setStatusFeedback(null), 4000);
    } catch (err: any) {
      setStatusFeedback({
        type: 'error',
        text: `বিষয় মুছে ফেলতে ত্রুটি: ${err.message || 'অজানা ত্রুটি'}`,
      });
    }
  };

  const handleFileRestore = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const json = JSON.parse(evt.target?.result as string);
        const res = await restoreBackupAction(json);
        if (res.success) {
          setRestoreMessage({ type: 'success', text: res.message });
        } else {
          setRestoreMessage({ type: 'error', text: res.message });
        }
      } catch (err: any) {
        setRestoreMessage({ type: 'error', text: `ফাইল লোড ত্রুটি: ${err.message}` });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-3">
      {/* Unified Executive Settings Header Card */}
      <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 className="page-heading text-lg sm:text-2xl font-black text-slate-950 tracking-tight font-solaiman shrink-0">
              {mode === 'academic' ? 'শ্রেণি ও বিষয় কারিকুলাম' : 'প্রতিষ্ঠান সেটিংস ও ব্যাকআপ'}
            </h2>
          </div>

          {mode === 'academic' ? (
            /* শ্রেণি সেটিংস ও বিষয় বাটন ২টি সরাসরি হেডিং রো-তে */
            <div className="flex items-center gap-1.5 bg-slate-100/90 p-1 rounded-xl border border-slate-200/80">
              <button
                type="button"
                onClick={() => setActiveTab('classes')}
                className={`flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs sm:text-[13px] font-bold cursor-pointer transition shrink-0 whitespace-nowrap ${
                  activeTab === 'classes'
                    ? 'bg-blue-700 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                }`}
              >
                <GraduationCap className="w-4 h-4 shrink-0" />
                <span>শ্রেণি সেটিংস</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                    activeTab === 'classes' ? 'bg-blue-900/60 text-blue-100' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {toBanglaNumber(formData.classes.length)}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('subjects')}
                className={`flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs sm:text-[13px] font-bold cursor-pointer transition shrink-0 whitespace-nowrap ${
                  activeTab === 'subjects'
                    ? 'bg-blue-700 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                }`}
              >
                <BookOpen className="w-4 h-4 shrink-0" />
                <span>বিষয়সমূহ</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                    activeTab === 'subjects' ? 'bg-blue-900/60 text-blue-100' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {toBanglaNumber(subjects.length)}
                </span>
              </button>
            </div>
          ) : (
            selectedBranchObj && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200/70 whitespace-nowrap">
                <Building className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>{selectedBranchObj.name}</span>
              </span>
            )
          )}

          {/* Status Feedback (Only shown dynamically when status feedback exists) */}
          {(saveSuccess || statusFeedback) && (
            <div className="flex items-center gap-2 shrink-0">
              {saveSuccess && (
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold shadow-2xs whitespace-nowrap animate-in fade-in">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>সংরক্ষিত হয়েছে!</span>
                </div>
              )}
              {statusFeedback && (
                <div
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold shadow-2xs whitespace-nowrap animate-in fade-in ${
                    statusFeedback.type === 'success'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-rose-50 text-rose-800 border border-rose-200'
                  }`}
                >
                  {statusFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  <span>{statusFeedback.text}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Smart, Compact Tab Navigation Bar (Only shown for non-academic modes) */}
      {mode !== 'academic' && (
        <div className="bg-slate-100/90 p-1 sm:p-1.5 rounded-2xl border border-slate-200/80 flex items-center gap-1 overflow-x-auto no-scrollbar scroll-smooth">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-[13px] font-bold cursor-pointer transition shrink-0 whitespace-nowrap ${
              activeTab === 'profile'
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
            }`}
          >
            <Building className="w-4 h-4 shrink-0" />
            <span>প্রতিষ্ঠান তথ্য ও লোগো</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('backup')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-[13px] font-bold cursor-pointer transition shrink-0 whitespace-nowrap ${
              activeTab === 'backup'
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
            }`}
          >
            <Database className="w-4 h-4 shrink-0" />
            <span>ডাটা ব্যাকআপ ও রিস্টোর</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('security')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-[13px] font-bold cursor-pointer transition shrink-0 whitespace-nowrap ${
              activeTab === 'security'
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
            }`}
          >
            <Shield className="w-4 h-4 shrink-0" />
            <span>ভূমিকা ও নিরাপত্তা</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('audit')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-[13px] font-bold cursor-pointer transition shrink-0 whitespace-nowrap ${
              activeTab === 'audit'
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
            }`}
          >
            <History className="w-4 h-4 shrink-0" />
            <span>অডিট লগ</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('guardian_reqs')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-[13px] font-bold cursor-pointer transition shrink-0 whitespace-nowrap ${
              activeTab === 'guardian_reqs'
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
            }`}
          >
            <UserCheck className="w-4 h-4 shrink-0" />
            <span>অভিভাবক আবেদনসমূহ</span>
            {guardianRequests.filter((r) => r.status === 'pending').length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-black">
                {toBanglaNumber(guardianRequests.filter((r) => r.status === 'pending').length)}
              </span>
            )}
          </button>
        </div>
      )}

      {/* 1. INSTITUTION PROFILE & LOGO SETTINGS */}
      {activeTab === 'profile' && (
        <form onSubmit={handleSaveSettings} className="bg-white rounded-2xl border border-slate-200 shadow-xs p-3.5 sm:p-5 md:p-6 space-y-4">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-base font-bold text-slate-800">প্রতিষ্ঠানের পরিচিতি, লোগো ও যোগাযোগের বিবরণ</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              অ্যাপ্লিকেশন নেভিগেশন বার, রসিদ, A4 সাইজের মার্কশিট ও ট্যাবুলেশন শিটে এই তথ্য ও লোগো প্রদর্শিত হবে।
            </p>
          </div>

          {/* Dedicated Logo Card */}
          <div className="p-5 rounded-2xl border border-emerald-200 bg-emerald-50/30 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-emerald-800" />
                <h3 className="text-sm font-bold text-slate-900">প্রতিষ্ঠানের অফিসিয়াল লোগো / মনোগ্রাম</h3>
              </div>
              {formData.logoUrl && (
                <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                  লোগো সংযুক্ত আছে
                </span>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-5">
              {/* Preview Box */}
              <div className="w-24 h-24 rounded-2xl border-2 border-dashed border-emerald-300 bg-white p-2 flex items-center justify-center flex-shrink-0 shadow-xs overflow-hidden">
                {formData.logoUrl ? (
                  <img
                    src={formData.logoUrl}
                    alt="প্রতিষ্ঠান লোগো প্রিভিউ"
                    className="max-h-full max-w-full object-contain"
                  />
                ) : (
                  <div className="text-center text-slate-400">
                    <ImageIcon className="w-8 h-8 mx-auto text-slate-300 mb-1" />
                    <span className="text-[10px] font-medium leading-none block">লোগো নেই</span>
                  </div>
                )}
              </div>

              {/* Upload Controls */}
              <div className="flex-1 space-y-2.5 w-full">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer transition shadow-xs">
                    <Upload className="w-4 h-4" />
                    <span>ডিভাইস থেকে লোগো আপলোড করুন</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                  </label>

                  {formData.logoUrl && (
                    <button
                      type="button"
                      onClick={handleRemoveLogo}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold cursor-pointer transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>লোগো মুছুন</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    placeholder="অথবা সরাসরি ইমেজ লিংক (URL) লিখুন..."
                    value={logoInputUrl}
                    onChange={(e) => setLogoInputUrl(e.target.value)}
                    className="flex-1 px-3 py-1.5 text-xs rounded-xl border border-slate-300 bg-white font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleApplyLogoUrl}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold cursor-pointer"
                  >
                    লিংক প্রয়োগ
                  </button>
                </div>
                <p className="text-[11px] text-slate-500">
                  সুপারিশ: স্বচ্ছ ব্যাকগ্রাউন্ডের (PNG/WebP/SVG/JPG) চারকোনা লোগো। সর্বোচ্চ আকার: ২ মেগাবাইট।
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">প্রতিষ্ঠানের পূর্ণ নাম *</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-semibold focus:outline-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">প্রতিষ্ঠানের ইংরেজি নাম (সনদ ও মার্কশিট)</label>
              <input
                type="text"
                value={formData.englishName || ''}
                onChange={(e) => setFormData({ ...formData, englishName: e.target.value })}
                placeholder="Darul Ihsan Madrasah & Kindergarten"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-semibold focus:outline-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">আরবি / স্লোগান বা ট্যাগলাইন</label>
              <input
                type="text"
                value={formData.tagline || ''}
                onChange={(e) => setFormData({ ...formData, tagline: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">ঠিকানা *</label>
              <input
                type="text"
                required
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">যোগাযোগের মোবাইল নম্বর *</label>
              <input
                type="text"
                required
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-mono focus:outline-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">ইমেইল ঠিকানা</label>
              <input
                type="email"
                value={formData.email || ''}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">চলতি শিক্ষাবর্ষ</label>
              <input
                type="text"
                value={formData.academicYear}
                onChange={(e) => setFormData({ ...formData, academicYear: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-semibold focus:outline-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">মুহতামিম / পরিচালকের পদবি ও নাম *</label>
              <input
                type="text"
                value={formData.muhtamimName || ''}
                onChange={(e) => setFormData({ ...formData, muhtamimName: e.target.value })}
                placeholder="যেমন: আলহাজ্ব হযরত মাওলানা..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-semibold focus:outline-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">মানিসিপ্ট/রসিদের নোট বা নির্দেশনা</label>
              <input
                type="text"
                value={formData.receiptFooterNote || ''}
                onChange={(e) => setFormData({ ...formData, receiptFooterNote: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-emerald-600"
              />
            </div>
          </div>

          <div className="flex justify-end pt-4 border-t border-slate-100">
            <button
              type="submit"
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition shadow-xs cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>পরিবর্তন সংরক্ষণ করুন</span>
            </button>
          </div>
        </form>
      )}

      {/* 2. CLASS SETTINGS */}
      {activeTab === 'classes' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-3.5 sm:p-5 md:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-800">মাদ্রাসার শ্রেণি ও জামাত বিন্যাস</h2>
            <button
              onClick={() => {
                setNewClassData({
                  id: `class_${Date.now()}`,
                  name: '',
                  sections: ['ক'],
                  defaultFee: 500,
                  sessions: 'both',
                });
                setEditingClass(null);
                setIsClassModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>নতুন শ্রেণি যোগ করুন</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-100 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-3 py-3 w-16 text-center">ক্রমিক</th>
                  <th className="px-4 py-3">শ্রেণির নাম</th>
                  <th className="px-4 py-3">ডিফল্ট মাসিক ফি</th>
                  <th className="px-4 py-3">হাজিরা সেশন</th>
                  <th className="px-4 py-3 text-right">পদক্ষেপ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {formData.classes.map((cls, index) => (
                  <tr key={cls.id} className="hover:bg-slate-50 transition">
                    <td className="px-3 py-3.5 text-center font-bold text-slate-500">
                      <div className="flex items-center justify-center gap-1">
                        <span className="w-6 h-6 rounded-lg bg-slate-100 text-slate-700 font-mono text-xs flex items-center justify-center font-bold">
                          {toBanglaNumber(index + 1)}
                        </span>
                        <div className="flex flex-col">
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => handleMoveClass(index, 'up')}
                            className="p-0.5 text-slate-400 hover:text-slate-800 disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed"
                            title="উপরে তুলুন"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={index === formData.classes.length - 1}
                            onClick={() => handleMoveClass(index, 'down')}
                            className="p-0.5 text-slate-400 hover:text-slate-800 disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed"
                            title="নিচে নামান"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-bold text-slate-900">{cls.name}</div>
                      <div className="text-[11px] text-slate-500 font-medium mt-0.5">
                        ভর্তিকৃত শিক্ষার্থী: <span className="text-emerald-700 font-bold">{toBanglaNumber(students.filter((s) => s.classId === cls.id).length)} জন</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-bold text-emerald-700">{formatCurrency(cls.defaultFee)}</td>
                    <td className="px-4 py-3.5">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-800">
                        {cls.sessions === 'both' ? 'সকাল ও বিকাল (উভয়)' : cls.sessions === 'morning' ? 'শুধু সকাল' : 'শুধু বিকাল'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => {
                            setNewClassData(cls);
                            setEditingClass(cls);
                            setIsClassModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 hover:text-emerald-700 cursor-pointer"
                          title="সম্পাদনা করুন"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteClass(cls.id)}
                          className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="শ্রেণি মুছে ফেলুন"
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

      {/* 3. SUBJECTS & CURRICULUM MANAGEMENT */}
      {activeTab === 'subjects' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-3.5 sm:p-5 md:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-emerald-800" />
                <h2 className="text-base font-bold text-slate-800">মাদ্রাসার বিষয় ও কারিকুলাম ব্যবস্থাপনা</h2>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                প্রতিটি শ্রেণির জন্য আলাদা বিষয় যোগ, সম্পাদনা, পূর্ণমান/পাস নম্বর নির্ধারণ বা ডিলিট করুন।
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Class filter */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-slate-600">শ্রেণি:</span>
                <select
                  value={selectedSubjectClassFilter}
                  onChange={(e) => setSelectedSubjectClassFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs rounded-xl border border-slate-300 font-semibold text-slate-800 bg-white"
                >
                  <option value="all">সকল শ্রেণির বিষয়</option>
                  {formData.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                onClick={() => {
                  setEditingSubject(null);
                  setSubjectFormData({
                    id: `sub_${Date.now()}`,
                    code: `SUB-${toBanglaNumber(subjects.length + 1)}`,
                    name: '',
                    classId:
                      selectedSubjectClassFilter !== 'all'
                        ? selectedSubjectClassFilter
                        : formData.classes[0]?.id || 'nurani_shishu',
                    fullMarks: 100,
                    passMarks: 40,
                    isActive: true,
                  });
                  setIsSubjectModalOpen(true);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>নতুন বিষয় যোগ করুন</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-100 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">ক্রমিক</th>
                  <th className="px-4 py-3">বিষয়ের নাম</th>
                  <th className="px-4 py-3">শ্রেণি</th>
                  <th className="px-4 py-3 text-center">পূর্ণমান</th>
                  <th className="px-4 py-3 text-center">পাস নম্বর</th>
                  <th className="px-4 py-3 text-center">অবস্থা</th>
                  <th className="px-4 py-3 text-right">পদক্ষেপ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subjects
                  .filter((s) => selectedSubjectClassFilter === 'all' || s.classId === selectedSubjectClassFilter)
                  .map((sub, idx) => {
                    const cName = formData.classes.find((c) => c.id === sub.classId)?.name || sub.classId;
                    return (
                      <tr key={sub.id} className="hover:bg-slate-50 transition">
                        <td className="px-4 py-3 font-medium text-slate-500">{toBanglaNumber(idx + 1)}</td>
                        <td className="px-4 py-3 font-bold text-slate-900">{sub.name}</td>
                        <td className="px-4 py-3 font-semibold text-emerald-800">{cName}</td>
                        <td className="px-4 py-3 text-center font-bold">{toBanglaNumber(sub.fullMarks)}</td>
                        <td className="px-4 py-3 text-center font-semibold text-slate-600">{toBanglaNumber(sub.passMarks)}</td>
                        <td className="px-4 py-3 text-center">
                          <button
                            type="button"
                            onClick={async () => {
                              await saveSubjectAction({ ...sub, isActive: !sub.isActive });
                            }}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer transition ${
                              sub.isActive
                                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                            }`}
                            title="সক্রিয়/নিষ্ক্রিয় টগল করুন"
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
                              title="সম্পাদনা করুন"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteSubject(sub.id, sub.name)}
                              className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                              title="বিষয় মুছে ফেলুন"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. SECURITY & ROLE MANAGEMENT */}
      {activeTab === 'security' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-3.5 sm:p-5 md:p-6 space-y-4">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-base font-bold text-slate-800">নিরাপত্তা, অ্যাডমিন ও পরিচালকের প্রোফাইল</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              মাদরাসা অ্যাডমিন ও পরিচালকের নাম, ঠিকানা, যোগাযোগ নম্বর এবং লগইন ক্রেডেনশিয়াল পরিচালনা করুন।
            </p>
          </div>

          {/* Admin & Director Profile & Credentials Card */}
          <div className="p-6 rounded-2xl border-2 border-emerald-600 bg-emerald-50/20 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-emerald-100 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-800" />
                <h3 className="text-base font-bold text-slate-900">
                  অ্যাডমিন ও পরিচালকের প্রোফাইল ও নিরাপত্তা ক্রেডেনশিয়াল
                </h3>
              </div>
              <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100 px-3 py-1 rounded-full w-fit">
                {selectedBranchObj?.name || currentMadrasa?.name || formData.name}
              </span>
            </div>

            {adminSecuritySuccess && (
              <div className="p-3.5 rounded-xl bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>অ্যাডমিন ও পরিচালকের নাম, ঠিকানা, নম্বর এবং ক্রেডেনশিয়াল সফলভাবে সংরক্ষিত ও আপডেট হয়েছে!</span>
              </div>
            )}

            {adminSecurityError && (
              <div className="p-3.5 rounded-xl bg-rose-100 text-rose-800 border border-rose-300 text-xs font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0" />
                <span>{adminSecurityError}</span>
              </div>
            )}

            <form onSubmit={handleSaveAdminSecurity} className="space-y-4 text-xs sm:text-sm">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    মুহতামিম / পরিচালকের নাম *
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                    <input
                      type="text"
                      required
                      value={adminSecurityForm.principalName}
                      onChange={(e) => setAdminSecurityForm({ ...adminSecurityForm, principalName: e.target.value })}
                      placeholder="পরিচালক বা প্রধান শিক্ষকের নাম লিখুন"
                      className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 font-semibold focus:outline-emerald-600 bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    যোগাযোগ ও মোবাইল নম্বর *
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                    <input
                      type="text"
                      required
                      value={adminSecurityForm.phone}
                      onChange={(e) => setAdminSecurityForm({ ...adminSecurityForm, phone: e.target.value })}
                      placeholder="01xxxxxxxxx"
                      className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 font-mono font-semibold focus:outline-emerald-600 bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    মাদরাসার ঠিকানা *
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                    <input
                      type="text"
                      required
                      value={adminSecurityForm.address}
                      onChange={(e) => setAdminSecurityForm({ ...adminSecurityForm, address: e.target.value })}
                      placeholder="মাদরাসার পূর্ণ ঠিকানা"
                      className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 font-medium focus:outline-emerald-600 bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ইমেইল ঠিকানা (ঐচ্ছিক)
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                    <input
                      type="email"
                      value={adminSecurityForm.email}
                      onChange={(e) => setAdminSecurityForm({ ...adminSecurityForm, email: e.target.value })}
                      placeholder="info@madrasa.edu"
                      className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 font-medium focus:outline-emerald-600 bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    অ্যাডমিন লগইন ইউজারনেম
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                    <input
                      type="text"
                      value={adminSecurityForm.adminUsername}
                      onChange={(e) => setAdminSecurityForm({ ...adminSecurityForm, adminUsername: e.target.value })}
                      placeholder="admin username"
                      className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 font-mono font-bold focus:outline-emerald-600 bg-white"
                    />
                  </div>
                  <p className="text-[10px] text-slate-500 mt-0.5">এই ইউজারনেম দিয়ে অ্যাডমিন প্যানেলে লগইন করা হয়</p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    নতুন অ্যাডমিন পাসওয়ার্ড (পরিবর্তন করতে চাইলে)
                  </label>
                  <div className="relative">
                    <Key className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                    <input
                      type="password"
                      value={adminSecurityForm.newAdminPassword}
                      onChange={(e) => setAdminSecurityForm({ ...adminSecurityForm, newAdminPassword: e.target.value })}
                      placeholder="পাসওয়ার্ড অপরিবর্তিত রাখতে ফাঁকা রাখুন"
                      className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-emerald-600 bg-white"
                    />
                  </div>
                  <p className="text-[10px] text-slate-500 mt-0.5">কমপক্ষে ৪ অক্ষর হতে হবে</p>
                </div>
              </div>

              <div className="flex justify-end pt-2 border-t border-emerald-100">
                <button
                  type="submit"
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold transition shadow-xs cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>অ্যাডমিন ও পরিচালকের তথ্য সংরক্ষণ করুন</span>
                </button>
              </div>
            </form>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-5 rounded-2xl border-2 border-emerald-500 bg-emerald-50/20 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Shield className="w-5 h-5 text-emerald-700" />
                  <h3 className="text-sm font-bold text-slate-900">বর্তমান ব্যবহারকারী তথ্য</h3>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-700 text-white uppercase">
                  {userRole === 'admin' ? 'প্রধান প্রশাসক (Admin)' : 'স্টাফ (Staff)'}
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  লগইনকৃত ব্যবহারকারীর নাম:
                </label>
                <input
                  type="text"
                  value={currentUserName}
                  onChange={(e) => setCurrentUserName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-bold text-slate-800 bg-white"
                />
              </div>

              <div className="pt-2">
                <label className="block text-xs font-semibold text-slate-600 mb-2">
                  ভূমিকা পরিবর্তন (ভূমিকা টেস্ট করুন):
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setUserRole('admin')}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition cursor-pointer border ${
                      userRole === 'admin'
                        ? 'bg-emerald-800 text-white border-emerald-800 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    অ্যাডমিন (Admin)
                  </button>
                  <button
                    type="button"
                    onClick={() => setUserRole('staff')}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition cursor-pointer border ${
                      userRole === 'staff'
                        ? 'bg-sky-800 text-white border-sky-800 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    স্টাফ (Staff)
                  </button>
                </div>
              </div>
            </div>

            <div className="p-5 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Lock className="w-4 h-4 text-slate-600" />
                অনুমোদন ও পারমিশন নীতি
              </h3>
              <ul className="text-xs text-slate-600 space-y-2 list-disc list-inside">
                <li>
                  <strong>অ্যাডমিন:</strong> শিক্ষার্থী বা শিক্ষক ভর্তি ও মোছা, ফি আদায় ও বাতিল, ডাটাবেজ ব্যাকআপ ও রিস্টোর করার সম্পূর্ণ অধিকার।
                </li>
                <li>
                  <strong>স্টাফ:</strong> দুই সেশনের দৈনিক হাজিরা গ্রহণ এবং ফি রসিদ তৈরি করা। সংবেদনশীল সেটিংস বা মুছে ফেলার অনুমতি নেই।
                </li>
                <li>
                  সমস্ত লেনদেন এবং পরিবর্তনের জন্য একটি অপরিবর্তনীয় অডিট লগ স্থানীয়ভাবে তৈরি হয়।
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* 5. DATABASE BACKUP & RESTORE */}
      {activeTab === 'backup' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-3.5 sm:p-5 md:p-6 space-y-4">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-base font-bold text-slate-800">অফলাইন স্টোরেজ ও ডাটাবেজ ব্যাকআপ</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              আপনার সমস্ত তথ্য ব্রাউজারের IndexedDB তে স্থায়ীভাবে সংরক্ষিত থাকে। যেকোনো সময় ব্যাকআপ ডাউনলোড করে নিরাপদে সংরক্ষণ করতে পারেন।
            </p>
          </div>

          {/* Storage Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center">
              <div className="text-2xl font-extrabold text-slate-800">
                {toBanglaNumber(storageStats.studentsCount)}
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-1">শিক্ষার্থী রেকর্ড</div>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center">
              <div className="text-2xl font-extrabold text-slate-800">
                {toBanglaNumber(storageStats.teachersCount)}
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-1">শিক্ষক প্রোফাইল</div>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center">
              <div className="text-2xl font-extrabold text-slate-800">
                {toBanglaNumber(storageStats.attendanceCount)}
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-1">হাজিরা রেকর্ড</div>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center">
              <div className="text-2xl font-extrabold text-slate-800">
                {toBanglaNumber(storageStats.feesCount)}
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-1">ফি লেনদেন রশিদ</div>
            </div>
          </div>

          {restoreMessage && (
            <div
              className={`p-4 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                restoreMessage.type === 'success'
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-100 text-rose-800 border border-rose-200'
              }`}
            >
              {restoreMessage.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              )}
              <span>{restoreMessage.text}</span>
            </div>
          )}

          {/* Backup / Restore Controls */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            {/* Export Backup */}
            <div className="p-5 rounded-2xl border border-slate-200 hover:border-emerald-300 transition space-y-3">
              <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
                <Download className="w-5 h-5" />
                <h3>ফুল ডাটাবেজ ব্যাকআপ ডাউনলোড (JSON)</h3>
              </div>
              <p className="text-xs text-slate-500">
                সম্পূর্ণ মাদ্রাসা ডাটাবেজ (শিক্ষার্থী, শিক্ষক, হাজিরা, হিসাব এবং সেটিংস) একটি একক এনক্রিপ্টেড JSON ফাইলে ডাউনলোড হবে।
              </p>
              <button
                onClick={exportBackupAction}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition shadow-xs cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>এখনই ব্যাকআপ ফাইল ডাউনলোড করুন</span>
              </button>
            </div>

            {/* Import / Restore */}
            <div className="p-5 rounded-2xl border border-slate-200 hover:border-sky-300 transition space-y-3">
              <div className="flex items-center gap-2 text-sky-800 font-bold text-sm">
                <Upload className="w-5 h-5" />
                <h3>ব্যাকআপ ফাইল থেকে রিস্টোর করুন</h3>
              </div>
              <p className="text-xs text-slate-500">
                পূর্বে সেভ করা যেকোনো বৈধ ব্যাকআপ JSON ফাইল আপলোড করে পূর্বাবস্থায় ফিরিয়ে আনুন।
              </p>
              <label className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold transition shadow-xs cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>JSON ব্যাকআপ ফাইল নির্বাচন করুন</span>
                <input type="file" accept=".json" onChange={handleFileRestore} className="hidden" />
              </label>
            </div>
          </div>

          {/* Reset / Clear Controls */}
          <div className="pt-6 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-xs font-bold text-slate-800">ডেমো ডাটা ও রিসেট বিকল্প</h4>
              <p className="text-[11px] text-slate-500">
                পরীক্ষামূলক বা ডেমো ডাটা লোড করতে বা ডাটাবেজ সম্পূর্ণ পরিষ্কার করতে নিচের বাটন ব্যবহার করুন।
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsSeedModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>নমুনা ডেমো ডাটা লোড</span>
              </button>
              <button
                onClick={() => setIsWipeModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>সব ডাটা মুছুন</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. AUDIT LOGS */}
      {activeTab === 'audit' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-3.5 sm:p-5 md:p-6 space-y-4">
          <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-800">অডিট লগ ও পরিবর্তন ট্র্যাকিং</h2>
              <p className="text-xs text-slate-500">
                মাদ্রাসার সফটওয়্যারে কে কখন কোন পরিবর্তন সাধন করেছেন তার স্বয়ংক্রিয় রেকর্ড।
              </p>
            </div>
            <button
              onClick={() => {
                setIsLoadingLogs(true);
                getAuditLogs()
                  .then((logs) => setAuditLogs(logs))
                  .finally(() => setIsLoadingLogs(false));
              }}
              className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
              title="রিফ্রেশ"
            >
              <RefreshCw className={`w-4 h-4 ${isLoadingLogs ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="overflow-x-auto max-h-[500px]">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-100 text-slate-600 font-bold uppercase text-[10px] tracking-wider sticky top-0 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">সময় ও তারিখ</th>
                  <th className="px-4 py-3">মডিউল</th>
                  <th className="px-4 py-3">কার্যক্রম</th>
                  <th className="px-4 py-3">সম্পন্নকারী</th>
                  <th className="px-4 py-3">বিবরণ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      কোনো অডিট লগ পাওয়া যায়নি
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        {new Date(log.timestamp).toLocaleString('bn-BD')}
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 uppercase">
                          {log.module}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-800">{log.action}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {log.performedBy} ({log.role})
                      </td>
                      <td className="px-4 py-3 text-slate-600 max-w-xs truncate" title={log.details}>
                        {log.details}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. GUARDIAN REQUESTS REVIEW */}
      {activeTab === 'guardian_reqs' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-3.5 sm:p-5 space-y-3">
          <div className="border-b border-slate-100 pb-2.5 flex items-center justify-between">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">অভিভাবকগণের আবেদন ও যাচাইকরণ</h2>
              <p className="text-[11px] sm:text-xs text-slate-500">
                অভিভাবক প্যানেল থেকে দাখিলকৃত তথ্য সংশোধন ও সন্তান সংযোগের আবেদনসমূহ পর্যালোচনা ও অনুমোদন করুন।
              </p>
            </div>
            {guardianRequests.length > 0 && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                মোট {toBanglaNumber(guardianRequests.length)}টি
              </span>
            )}
          </div>

          {guardianRequests.length === 0 ? (
            <div className="py-10 text-center text-slate-400 bg-slate-50/60 rounded-xl border border-dashed border-slate-200 space-y-1">
              <UserCheck className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-xs font-medium">কোনো অভিভাবক আবেদন এই মুহূর্তে জমা নেই</p>
            </div>
          ) : (
            <>
              {/* Mobile Card View (Eliminates horizontal distortion and awkward gaps) */}
              <div className="md:hidden space-y-2.5">
                {guardianRequests.map((req) => (
                  <div
                    key={req.id}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-slate-500">
                        {formatBanglaDate(new Date(req.submittedAt).toISOString().slice(0, 10))}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          req.status === 'approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : req.status === 'rejected'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {req.status === 'approved' ? 'অনুমোদিত' : req.status === 'rejected' ? 'প্রত্যাখ্যাত' : 'অপেক্ষমাণ'}
                      </span>
                    </div>

                    <div className="flex items-start justify-between gap-2 border-t border-slate-200/60 pt-2">
                      <div>
                        <div className="text-xs font-bold text-slate-900">{req.studentName}</div>
                        <div className="text-[10px] text-slate-400 font-normal">{req.studentId}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs font-mono font-bold text-emerald-800 flex items-center gap-1 justify-end">
                          <Phone className="w-3 h-3 text-emerald-600" />
                          <span>{req.guardianPhone}</span>
                        </div>
                        <span className="inline-block mt-0.5 px-2 py-0.5 rounded-md text-[10px] font-bold bg-white text-slate-700 border border-slate-200">
                          {req.requestType === 'address_update'
                            ? 'ঠিকানা সংশোধন'
                            : req.requestType === 'name_update'
                            ? 'নাম সংশোধন'
                            : req.requestType === 'phone_change'
                            ? 'মোবাইল নম্বর পরিবর্তন'
                            : 'নতুন সন্তান সংযোগ'}
                        </span>
                      </div>
                    </div>

                    {/* Proposed changes */}
                    <div className="bg-white p-2 rounded-lg border border-slate-200/80 text-xs text-slate-700">
                      {req.requestType === 'address_update' && (
                        <div>নতুন ঠিকানা: <strong className="text-slate-900">{req.requestedData.address}</strong></div>
                      )}
                      {req.requestType === 'name_update' && (
                        <div>নতুন নাম: <strong className="text-slate-900">{req.requestedData.guardianName}</strong></div>
                      )}
                      {req.requestType === 'phone_change' && (
                        <div>নতুন ফোন: <strong className="text-slate-900">{req.requestedData.newPhone}</strong></div>
                      )}
                      {req.requestType === 'link_student' && (
                        <div>অন্য শিক্ষার্থীর রোল: <strong className="text-slate-900">{toBanglaNumber(req.requestedData.additionalStudentId)}</strong></div>
                      )}
                      {req.requestedData.reason && (
                        <div className="text-[11px] text-slate-500 italic mt-0.5">
                          কারণ: {req.requestedData.reason}
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    {req.status === 'pending' ? (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          onClick={() => {
                            const note = prompt('অনুমোদন সংক্রান্ত নোট (ঐচ্ছিক):') || '';
                            resolveGuardianRequestAction(req.id, 'approved', note);
                          }}
                          className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition cursor-pointer text-center"
                        >
                          অনুমোদন করুন
                        </button>
                        <button
                          onClick={() => {
                            const note = prompt('প্রত্যাখ্যানের কারণ লিখুন:') || '';
                            resolveGuardianRequestAction(req.id, 'rejected', note);
                          }}
                          className="flex-1 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs transition cursor-pointer text-center"
                        >
                          বাতিল
                        </button>
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-400 text-right">কার্যক্রম সম্পন্ন</div>
                    )}
                  </div>
                ))}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 text-slate-700 font-bold uppercase text-[11px] tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">তারিখ</th>
                      <th className="px-4 py-3">অভিভাবক ফোন</th>
                      <th className="px-4 py-3">শিক্ষার্থী</th>
                      <th className="px-4 py-3">আবেদনের ধরন</th>
                      <th className="px-4 py-3">প্রস্তাবিত পরিবর্তন</th>
                      <th className="px-4 py-3 text-center">অবস্থা</th>
                      <th className="px-4 py-3 text-right">পদক্ষেপ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {guardianRequests.map((req) => (
                      <tr key={req.id} className="hover:bg-slate-50/80 transition">
                        <td className="px-4 py-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                          {formatBanglaDate(new Date(req.submittedAt).toISOString().slice(0, 10))}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-emerald-800">
                          {req.guardianPhone}
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900">
                          {req.studentName}
                          <div className="text-[10px] text-slate-400 font-normal">{req.studentId}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                            {req.requestType === 'address_update'
                              ? 'ঠিকানা সংশোধন'
                              : req.requestType === 'name_update'
                              ? 'নাম সংশোধন'
                              : req.requestType === 'phone_change'
                              ? 'মোবাইল নম্বর পরিবর্তন'
                              : 'নতুন সন্তান সংযোগ'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-700 max-w-xs">
                          {req.requestType === 'address_update' && (
                            <div>নতুন ঠিকানা: <strong>{req.requestedData.address}</strong></div>
                          )}
                          {req.requestType === 'name_update' && (
                            <div>নতুন নাম: <strong>{req.requestedData.guardianName}</strong></div>
                          )}
                          {req.requestType === 'phone_change' && (
                            <div>নতুন ফোন: <strong>{req.requestedData.newPhone}</strong></div>
                          )}
                          {req.requestType === 'link_student' && (
                            <div>অন্য শিক্ষার্থীর রোল: <strong>{toBanglaNumber(req.requestedData.additionalStudentId)}</strong></div>
                          )}
                          {req.requestedData.reason && (
                            <div className="text-[11px] text-slate-500 italic mt-0.5">
                              কারণ: {req.requestedData.reason}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              req.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-800'
                                : req.status === 'rejected'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {req.status === 'approved' ? 'অনুমোদিত' : req.status === 'rejected' ? 'প্রত্যাখ্যাত' : 'অপেক্ষমাণ'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {req.status === 'pending' ? (
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => {
                                  const note = prompt('অনুমোদন সংক্রান্ত নোট (ঐচ্ছিক):') || '';
                                  resolveGuardianRequestAction(req.id, 'approved', note);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] cursor-pointer"
                              >
                                অনুমোদন
                              </button>
                              <button
                                onClick={() => {
                                  const note = prompt('প্রত্যাখ্যানের কারণ লিখুন:') || '';
                                  resolveGuardianRequestAction(req.id, 'rejected', note);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] cursor-pointer"
                              >
                                বাতিল
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400">সম্পন্ন</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* Class Modal */}
      {isClassModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingClass ? 'শ্রেণি পরিবর্তন' : 'নতুন শ্রেণি সংযোজন'}
              </h3>
              <button
                onClick={() => setIsClassModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">শ্রেণির নাম *</label>
                <input
                  type="text"
                  placeholder="e.g. নূরানী ২য় জামাত"
                  value={newClassData.name}
                  onChange={(e) => {
                    const val = e.target.value;
                    const autoId = editingClass ? editingClass.id : (newClassData.id || `cls_${Date.now()}`);
                    setNewClassData({ ...newClassData, name: val, id: autoId });
                  }}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-semibold focus:outline-emerald-600"
                />
                {/* Preset suggestions */}
                <div className="mt-2">
                  <span className="text-[10px] text-slate-500 font-medium block mb-1">দ্রুত পছন্দ করুন (Presets):</span>
                  <div className="flex flex-wrap gap-1">
                    {[
                      'নার্সারী / শিশু শ্রেণি',
                      'প্লে / নার্সারী',
                      'নূরানী শিশু শ্রেণি',
                      '১ম শ্রেণি',
                      'নূরানী ১ম জামাত',
                      '২য় শ্রেণি',
                      'নূরানী ২য় জামাত',
                      '৩য় শ্রেণি',
                      'নূরানী ৩য় জামাত',
                      '৪র্থ শ্রেণি',
                      '৫ম শ্রেণি',
                      'হিফজুল কুরআন বিভাগ',
                      'কিতাব বিভাগ (১ম বর্ষ)',
                    ].map((cName) => (
                      <button
                        type="button"
                        key={cName}
                        onClick={() => {
                          const autoId = !editingClass ? `cls_${Date.now()}` : newClassData.id;
                          setNewClassData({ ...newClassData, name: cName, id: autoId });
                        }}
                        className="px-2 py-0.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[10px] font-semibold border border-emerald-200 cursor-pointer transition"
                      >
                        + {cName}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">ডিফল্ট মাসিক ফি (টাকা)</label>
                <BanglaNumberInput
                  min={0}
                  value={newClassData.defaultFee}
                  onChange={(val) => setNewClassData({ ...newClassData, defaultFee: val })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-bold focus:outline-emerald-600"
                  placeholder="ফি (যেমন: ৫০০)"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">হাজিরা সেশন ধরন</label>
                <select
                  value={newClassData.sessions}
                  onChange={(e) => setNewClassData({ ...newClassData, sessions: e.target.value as any })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-semibold focus:outline-emerald-600"
                >
                  <option value="both">সকাল ও বিকাল (উভয় সেশন)</option>
                  <option value="morning">শুধু সকাল সেশন</option>
                  <option value="afternoon">শুধু বিকাল সেশন</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
              <button
                onClick={() => setIsClassModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                onClick={handleSaveClass}
                className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer transition shadow-xs"
              >
                সংরক্ষণ করুন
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
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-emerald-800" />
                <h3 className="text-base font-bold text-slate-900">
                  {editingSubject ? 'বিষয় সম্পাদনা' : 'নতুন বিষয় সংযোজন'}
                </h3>
              </div>
              <button
                onClick={() => setIsSubjectModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">শ্রেণি নির্বাচন *</label>
                <select
                  value={subjectFormData.classId}
                  onChange={(e) => setSubjectFormData({ ...subjectFormData, classId: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-semibold focus:outline-emerald-600"
                >
                  {formData.classes.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">বিষয়ের নাম (বাংলা) *</label>
                <input
                  type="text"
                  placeholder="e.g. কুরআন মজিদ ও তাজবীদ"
                  value={subjectFormData.name}
                  onChange={(e) => setSubjectFormData({ ...subjectFormData, name: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-semibold focus:outline-emerald-600"
                />

                {/* Common Subject Preset Chips */}
                <div className="mt-2">
                  <span className="text-[10px] text-slate-500 font-medium block mb-1">সাধারণ বিষয় তালিকা (Presets):</span>
                  <div className="flex flex-wrap gap-1">
                    {[
                      'কুরআন মজিদ ও নাজেরা',
                      'তাজবীদ ও মাখরাজ',
                      'আরবি ভাষা ও ব্যাকরণ',
                      'হাদিস শরিফ ও মাসায়িল',
                      'আকাইদ ও ফিকহ',
                      'বাংলা ও বর্ণমালা',
                      'ইংরেজি (English)',
                      'গণিত (Mathematics)',
                      'সাধারণ জ্ঞান ও সমাজ',
                      'ইসলামিক ড্রয়িং ও ক্যালিগ্রাফি',
                    ].map((sName) => (
                      <button
                        type="button"
                        key={sName}
                        onClick={() => {
                          setSubjectFormData({
                            ...subjectFormData,
                            name: sName,
                          });
                        }}
                        className="px-2 py-0.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[10px] font-semibold border border-emerald-200 cursor-pointer transition"
                      >
                        + {sName}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">পূর্ণমান (মোট নম্বর)</label>
                  <BanglaNumberInput
                    min={1}
                    value={subjectFormData.fullMarks}
                    onChange={(val) => setSubjectFormData({ ...subjectFormData, fullMarks: val })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-bold focus:outline-emerald-600"
                    placeholder="১০০"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">পাস নম্বর</label>
                  <BanglaNumberInput
                    min={0}
                    value={subjectFormData.passMarks}
                    onChange={(val) => setSubjectFormData({ ...subjectFormData, passMarks: val })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-bold focus:outline-emerald-600"
                    placeholder="৩৩"
                  />
                </div>

                <div className="flex items-center pt-5">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700">
                    <input
                      type="checkbox"
                      checked={subjectFormData.isActive ?? true}
                      onChange={(e) => setSubjectFormData({ ...subjectFormData, isActive: e.target.checked })}
                      className="w-4 h-4 rounded text-emerald-700 focus:ring-emerald-500"
                    />
                    <span>বিষয়টি সক্রিয় রাখুন</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
              <button
                onClick={() => setIsSubjectModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                onClick={handleSaveSubject}
                className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer transition shadow-xs"
              >
                সংরক্ষণ করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Wipe Confirmation Modal */}
      {isWipeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full space-y-4 shadow-2xl">
            <div className="p-3 rounded-full bg-rose-100 text-rose-600 w-12 h-12 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="text-center">
              <h3 className="text-base font-bold text-slate-900">সম্পূর্ণ ডাটা মুছে ফেলবেন?</h3>
              <p className="text-xs text-slate-500 mt-1">
                এই প্রক্রিয়া অপরিবর্তনীয়। আপনার সমস্ত শিক্ষার্থী, শিক্ষক ও ফি রেকর্ড চিরতরে মুছে যাবে।
              </p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setIsWipeModalOpen(false)}
                className="flex-1 py-2 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                onClick={async () => {
                  await wipeAllAction();
                  setIsWipeModalOpen(false);
                }}
                className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                হ্যাঁ, মুছুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Seed Demo Data Modal */}
      {isSeedModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full space-y-4 shadow-2xl">
            <div className="p-3 rounded-full bg-emerald-100 text-emerald-600 w-12 h-12 flex items-center justify-center mx-auto">
              <RefreshCw className="w-6 h-6" />
            </div>
            <div className="text-center">
              <h3 className="text-base font-bold text-slate-900">নমুনা ডেমো ডাটা লোড করবেন?</h3>
              <p className="text-xs text-slate-500 mt-1">
                মাদ্রাসার বাস্তবসম্মত নমুনা শিক্ষার্থী, শিক্ষক ও চলতি মাসের হাজিরা এবং ফি ডাটাবেজে লোড করা হবে।
              </p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setIsSeedModalOpen(false)}
                className="flex-1 py-2 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                onClick={async () => {
                  await seedDemoAction();
                  setIsSeedModalOpen(false);
                }}
                className="flex-1 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
              >
                হ্যাঁ, লোড করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Class Confirmation & Blocker Modal */}
      {deleteClassCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl animate-in zoom-in-95">
            {deleteClassCandidate.enrolledStudentsCount > 0 || deleteClassCandidate.dependentSubjectsCount > 0 ? (
              // BLOCKED: Dependent records exist
              <>
                <div className="flex items-center gap-3 text-rose-600">
                  <div className="p-3 rounded-2xl bg-rose-50 border border-rose-100 shrink-0">
                    <AlertTriangle className="w-6 h-6 text-rose-600" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">শ্রেণি ডিলিট করা সম্ভব নয় (Blocked)</h3>
                    <p className="text-xs text-rose-600 font-semibold">সংযুক্ত রেকর্ড বিদ্যমান রয়েছে</p>
                  </div>
                </div>

                <div className="space-y-2.5 text-xs text-slate-700 bg-rose-50/50 p-4 rounded-2xl border border-rose-100 leading-relaxed">
                  <p>
                    <strong className="text-slate-900">{deleteClassCandidate.classItem.name}</strong> শ্রেণিতে বর্তমানে{' '}
                    <span className="font-bold text-rose-700">
                      {toBanglaNumber(deleteClassCandidate.enrolledStudentsCount)} জন শিক্ষার্থী
                    </span>{' '}
                    এবং{' '}
                    <span className="font-bold text-rose-700">
                      {toBanglaNumber(deleteClassCandidate.dependentSubjectsCount)} টি বিষয়
                    </span>{' '}
                    অন্তর্ভুক্ত রয়েছে।
                  </p>
                  <p className="text-slate-600">
                    ডাটা ক্ষতি ও অসঙ্গতি রোধে কোনো শিক্ষার্থী বা বিষয় বিদ্যমান থাকা অবস্থায় শ্রেণি সরাসরি মুছে ফেলা যাবে না।
                  </p>
                  <div className="pt-1 text-[11px] text-slate-500 font-medium bg-white/70 p-2.5 rounded-xl border border-rose-100">
                    💡 করণীয়: প্রথমে এই শ্রেণির শিক্ষার্থীদের প্রোফাইল থেকে অন্য শ্রেণিতে পরিবর্তন বা স্থানান্তর করুন এবং শ্রেণিটির বিষয়গুলো অন্য শ্রেণিতে স্থানান্তর বা মুছে ফেলুন।
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    onClick={() => setDeleteClassCandidate(null)}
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
                    <h3 className="text-base font-bold text-slate-900">শ্রেণি নিশ্চিত মুছে ফেলবেন?</h3>
                  </div>
                </div>

                <div className="text-xs text-slate-600 bg-slate-50 p-3.5 rounded-2xl border border-slate-100 leading-relaxed">
                  আপনি কি নিশ্চিতভাবে <strong className="text-slate-900">{deleteClassCandidate.classItem.name}</strong> শ্রেণিটি সেটিংস ও ডাটাবেজ থেকে স্থায়ীভাবে মুছে ফেলতে চান? এটি মুছে ফেলার পর আর পূর্বাবস্থায় ফিরিয়ে আনা যাবে না।
                </div>

                <div className="flex justify-end gap-3 pt-2 text-xs">
                  <button
                    onClick={() => setDeleteClassCandidate(null)}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 font-semibold hover:bg-slate-50 cursor-pointer"
                  >
                    বাতিল
                  </button>
                  <button
                    onClick={handleConfirmDeleteClass}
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
                    <strong className="text-slate-900">{deleteSubjectCandidate.subject.name}</strong> বিষয়ের অধীনে পূর্বে{' '}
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
