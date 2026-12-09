import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Madrasa, Student, Teacher } from '../types';
import { getAllStudents, getAllTeachers } from '../db/indexedDB';
import {
  toBanglaNumber,
  formatCurrency,
  formatBanglaDate,
} from '../utils/formatters';
import {
  Crown,
  School,
  Users,
  Users2,
  Receipt,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Key,
  ExternalLink,
  Lock,
  Search,
  Filter,
  RefreshCw,
  Building,
  Phone,
  Mail,
  MapPin,
  Check,
  X,
  ArrowRight,
  ShieldAlert,
  Edit2,
  Trash2,
  User,
} from 'lucide-react';

interface MasterAdminViewProps {
  onNavigateToMadrasa: (madrasaId: string) => void;
}

export const MasterAdminView: React.FC<MasterAdminViewProps> = ({
  onNavigateToMadrasa,
}) => {
  const {
    allMadrasas,
    currentMadrasa,
    updateMadrasaAction,
    createMadrasaAction,
    deleteMadrasaAction,
    updateMasterAdminPasswordAction,
    storageStats,
    students,
    teachers,
    fees,
    currentUserName,
    activeMadrasaId,
    setActiveMadrasaId,
  } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [selectedMadrasaForPassword, setSelectedMadrasaForPassword] = useState<Madrasa | null>(null);
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);

  // Delete Madrasa Modal State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingMadrasa, setDeletingMadrasa] = useState<Madrasa | null>(null);
  const [deleteAssociatedData, setDeleteAssociatedData] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleOpenDeleteModal = (madrasa: Madrasa) => {
    setDeletingMadrasa(madrasa);
    setDeleteAssociatedData(false);
    setDeleteConfirmText('');
    setDeleteError(null);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDeleteMadrasa = async () => {
    if (!deletingMadrasa) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteMadrasaAction(deletingMadrasa.id, deleteAssociatedData);
      setIsDeleteModalOpen(false);
      setDeletingMadrasa(null);
      if (isEditMadrasaModalOpen) {
        setIsEditMadrasaModalOpen(false);
      }
    } catch (err: any) {
      setDeleteError(err?.message || 'প্রতিষ্ঠানটি মুছে ফেলতে সমস্যা হয়েছে।');
    } finally {
      setIsDeleting(false);
    }
  };

  // Per-tenant students and teachers for live count badges on madrasa cards
  const [allTenantsStudents, setAllTenantsStudents] = useState<Student[]>([]);
  const [allTenantsTeachers, setAllTenantsTeachers] = useState<Teacher[]>([]);

  useEffect(() => {
    let isMounted = true;
    Promise.all([getAllStudents('all'), getAllTeachers('all')]).then(([stdList, tchList]) => {
      if (isMounted) {
        setAllTenantsStudents(stdList);
        setAllTenantsTeachers(tchList);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [students, teachers]);

  // Edit Madrasa Modal
  const [isEditMadrasaModalOpen, setIsEditMadrasaModalOpen] = useState(false);
  const [editingMadrasa, setEditingMadrasa] = useState<Madrasa | null>(null);
  const [editMadrasaForm, setEditMadrasaForm] = useState({
    name: '',
    code: '',
    address: '',
    phone: '',
    email: '',
    principalName: '',
    adminUsername: '',
    adminPassword: '',
  });

  const handleOpenEditModal = (madrasa: Madrasa) => {
    setEditingMadrasa(madrasa);
    setEditMadrasaForm({
      name: madrasa.name,
      code: madrasa.code,
      address: madrasa.address,
      phone: madrasa.phone,
      email: madrasa.email || '',
      principalName: madrasa.principalName,
      adminUsername: madrasa.adminUsername,
      adminPassword: madrasa.adminPassword || '',
    });
    setIsEditMadrasaModalOpen(true);
  };

  const handleSaveEditMadrasa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMadrasa) return;
    if (!editMadrasaForm.name.trim()) {
      showNotification('error', 'মাদরাসার নাম আবশ্যক।');
      return;
    }

    try {
      const updated: Madrasa = {
        ...editingMadrasa,
        name: editMadrasaForm.name.trim(),
        code: editMadrasaForm.code.trim().toUpperCase(),
        address: editMadrasaForm.address.trim(),
        phone: editMadrasaForm.phone.trim(),
        email: editMadrasaForm.email.trim(),
        principalName: editMadrasaForm.principalName.trim() || 'প্রধান শিক্ষক',
        adminUsername: editMadrasaForm.adminUsername.trim(),
        adminPassword: editMadrasaForm.adminPassword.trim() || editingMadrasa.adminPassword || 'admin123',
        updatedAt: Date.now(),
      };
      await updateMadrasaAction(updated);
      showNotification('success', `"${updated.name}" এর তথ্য ও পরিচালকের বিবরণ সফলভাবে আপডেট হয়েছে!`);
      setIsEditMadrasaModalOpen(false);
      setEditingMadrasa(null);
    } catch (err: any) {
      showNotification('error', err?.message || 'মাদরাসা আপডেট ব্যর্থ হয়েছে।');
    }
  };

  // New Madrasa Modal
  const [isNewMadrasaModalOpen, setIsNewMadrasaModalOpen] = useState(false);
  const [newMadrasaForm, setNewMadrasaForm] = useState({
    name: '',
    code: '',
    address: '',
    phone: '',
    email: '',
    principalName: '',
    adminUsername: '',
    adminPassword: '',
  });

  // Master Admin Password Modal
  const [isMasterPasswordModalOpen, setIsMasterPasswordModalOpen] = useState(false);
  const [masterNewPassword, setMasterNewPassword] = useState('');
  const [confirmMasterPassword, setConfirmMasterPassword] = useState('');
  const [notification, setNotification] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4000);
  };

  const filteredMadrasas = allMadrasas.filter((m) => {
    const matchesSearch =
      m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.principalName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.adminUsername.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus =
      statusFilter === 'all'
        ? true
        : statusFilter === 'active'
        ? m.isActive
        : !m.isActive;

    return matchesSearch && matchesStatus;
  });

  // Toggle Active/Suspended status of a madrasa
  const handleToggleStatus = async (madrasa: Madrasa) => {
    try {
      const updated: Madrasa = {
        ...madrasa,
        isActive: !madrasa.isActive,
      };
      await updateMadrasaAction(updated);
      showNotification(
        'success',
        `"${madrasa.name}" এর স্ট্যাটাস সফলভাবে ${
          updated.isActive ? 'সক্রিয়' : 'স্থগিত'
        } করা হয়েছে।`
      );
    } catch (err: any) {
      showNotification('error', err?.message || 'স্ট্যাটাস পরিবর্তন ব্যর্থ হয়েছে।');
    }
  };

  // Change Madrasa Admin Password
  const handleSaveMadrasaAdminPassword = async () => {
    if (!selectedMadrasaForPassword) return;
    if (!newAdminPassword.trim() || newAdminPassword.trim().length < 4) {
      showNotification('error', 'পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।');
      return;
    }

    try {
      const updated: Madrasa = {
        ...selectedMadrasaForPassword,
        adminPassword: newAdminPassword.trim(),
      };
      await updateMadrasaAction(updated);
      showNotification(
        'success',
        `"${selectedMadrasaForPassword.name}" এর অ্যাডমিন পাসওয়ার্ড সফলভাবে আপডেট হয়েছে।`
      );
      setIsPasswordModalOpen(false);
      setSelectedMadrasaForPassword(null);
      setNewAdminPassword('');
    } catch (err: any) {
      showNotification('error', err?.message || 'পাসওয়ার্ড পরিবর্তন ব্যর্থ হয়েছে।');
    }
  };

  // Create New Madrasa
  const handleCreateMadrasa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMadrasaForm.name || !newMadrasaForm.code || !newMadrasaForm.adminUsername) {
      showNotification('error', 'অনুগ্রহ করে সকল আবশ্যক তথ্য পূরণ করুন।');
      return;
    }

    try {
      const newId = `madrasa_${Date.now()}`;
      const newMadrasa: Madrasa = {
        id: newId,
        name: newMadrasaForm.name.trim(),
        code: newMadrasaForm.code.trim().toUpperCase(),
        address: newMadrasaForm.address.trim() || 'বাংলাদেশ',
        phone: newMadrasaForm.phone.trim() || '০১৭১২-০০০০০০',
        email: newMadrasaForm.email.trim() || undefined,
        principalName: newMadrasaForm.principalName.trim() || 'প্রধান শিক্ষক',
        adminUsername: newMadrasaForm.adminUsername.trim().toLowerCase(),
        adminPassword: newMadrasaForm.adminPassword.trim() || 'admin123',
        isActive: true,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      await createMadrasaAction(newMadrasa);
      showNotification('success', `নতুন মাদরাসা "${newMadrasa.name}" সফলভাবে তৈরি হয়েছে!`);
      setIsNewMadrasaModalOpen(false);
      setNewMadrasaForm({
        name: '',
        code: '',
        address: '',
        phone: '',
        email: '',
        principalName: '',
        adminUsername: '',
        adminPassword: '',
      });
    } catch (err: any) {
      showNotification('error', err?.message || 'নতুন মাদরাসা তৈরিতে ত্রুটি দেখা দিয়েছে।');
    }
  };

  // Change Master Admin Password
  const handleChangeMasterPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (masterNewPassword.length < 6) {
      showNotification('error', 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
      return;
    }
    if (masterNewPassword !== confirmMasterPassword) {
      showNotification('error', 'উভয় পাসওয়ার্ডের মিল পাওয়া যায়নি।');
      return;
    }

    try {
      await updateMasterAdminPasswordAction(masterNewPassword);
      showNotification('success', 'মাস্টার অ্যাডমিন পাসওয়ার্ড সফলভাবে আপডেট হয়েছে!');
      setIsMasterPasswordModalOpen(false);
      setMasterNewPassword('');
      setConfirmMasterPassword('');
    } catch (err: any) {
      showNotification('error', err?.message || 'পাসওয়ার্ড পরিবর্তন ব্যর্থ হয়েছে।');
    }
  };

  // Total Network metrics
  const activeCount = allMadrasas.filter((m) => m.isActive).length;
  const totalFeesAmount = fees.reduce((sum, f) => sum + (f.amountPaid || 0), 0);

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`p-4 rounded-2xl flex items-center justify-between shadow-lg text-sm font-semibold animate-in fade-in ${
            notification.type === 'success'
              ? 'bg-emerald-600 text-white shadow-emerald-600/20'
              : 'bg-rose-600 text-white shadow-rose-600/20'
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-200" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-rose-200" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="p-1 hover:bg-white/20 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Unified Executive Master Admin Header Card */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/90 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="page-heading text-lg sm:text-2xl font-black text-slate-950 tracking-tight font-solaiman shrink-0">
              স্বাগতম, {currentUserName}
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] sm:text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
              <Crown className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>সেন্ট্রাল সুপার কন্ট্রোল হাব</span>
            </span>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              onClick={() => setIsMasterPasswordModalOpen(true)}
              className="flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 hover:text-amber-700 border border-slate-200 text-xs sm:text-sm font-bold shadow-2xs cursor-pointer transition active:scale-95 whitespace-nowrap"
            >
              <Key className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>মাস্টার পাসওয়ার্ড</span>
            </button>

            <button
              onClick={() => setIsNewMadrasaModalOpen(true)}
              className="flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm shadow-sm transition active:scale-95 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
              <span>নতুন মাদরাসা নিবন্ধন</span>
            </button>
          </div>
        </div>
      </div>

      {/* Network Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Madrasas */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase">নিবন্ধিত প্রতিষ্ঠান</p>
            <h3 className="text-2xl font-black text-slate-900 mt-1">
              {toBanglaNumber(allMadrasas.length)} টি
            </h3>
            <span className="text-[11px] text-emerald-600 font-semibold">
              {toBanglaNumber(activeCount)} টি সক্রিয়
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-700 flex items-center justify-center">
            <Building className="w-6 h-6" />
          </div>
        </div>

        {/* Total Students */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase">
              {activeMadrasaId === 'all' ? 'মোট শিক্ষার্থী (সকল প্রতিষ্ঠান)' : `মোট শিক্ষার্থী (${currentMadrasa?.code || 'বর্তমান শাখা'})`}
            </p>
            <h3 className="text-2xl font-black text-slate-900 mt-1">
              {toBanglaNumber(activeMadrasaId === 'all' ? (allTenantsStudents.length || students.length) : students.length)} জন
            </h3>
            <span className="text-[11px] text-blue-600 font-semibold">
              {activeMadrasaId === 'all' ? 'সেন্ট্রাল নেটওয়ার্ক ডাটা' : 'বর্তমান সিলেক্টেড শাখা'}
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center">
            <Users className="w-6 h-6" />
          </div>
        </div>

        {/* Total Teachers */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase">
              {activeMadrasaId === 'all' ? 'মোট শিক্ষক ও স্টাফ' : `শিক্ষক ও স্টাফ (${currentMadrasa?.code || 'বর্তমান শাখা'})`}
            </p>
            <h3 className="text-2xl font-black text-slate-900 mt-1">
              {toBanglaNumber(activeMadrasaId === 'all' ? (allTenantsTeachers.length || teachers.length) : teachers.length)} জন
            </h3>
            <span className="text-[11px] text-emerald-600 font-semibold">
              {activeMadrasaId === 'all' ? 'সকল শাখা মিলিয়ে' : 'বর্তমান সিলেক্টেড শাখা'}
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <Users2 className="w-6 h-6" />
          </div>
        </div>

        {/* Total Fee Collection */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase">মোট ফি আদায়</p>
            <h3 className="text-2xl font-black text-slate-900 mt-1">
              {formatCurrency(totalFeesAmount)}
            </h3>
            <span className="text-[11px] text-slate-500 font-semibold">
              {toBanglaNumber(fees.length)} টি রসিদ
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center">
            <Receipt className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Madrasas Management Section */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
        
        {/* Header Bar with Search & Filters */}
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <School className="w-5 h-5 text-purple-700" />
              <span>শাখা মাদরাসাসমূহের তালিকা ও সেন্ট্রাল অ্যাক্সেস</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              যেকোনো মাদরাসায় প্রবেশ করতে "ড্যাশবোর্ডে প্রবেশ করুন" ক্লিক করুন
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="মাদরাসা খুঁজুন..."
                className="pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white w-44 sm:w-56"
              />
            </div>

            {/* Status Filter */}
            <div className="flex bg-slate-100 p-0.5 rounded-xl border border-slate-200 text-xs">
              <button
                onClick={() => setStatusFilter('all')}
                className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer transition ${
                  statusFilter === 'all'
                    ? 'bg-purple-700 text-white font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                সকল ({toBanglaNumber(allMadrasas.length)})
              </button>
              <button
                onClick={() => setStatusFilter('active')}
                className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer transition ${
                  statusFilter === 'active'
                    ? 'bg-purple-700 text-white font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                সক্রিয়
              </button>
              <button
                onClick={() => setStatusFilter('inactive')}
                className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer transition ${
                  statusFilter === 'inactive'
                    ? 'bg-purple-700 text-white font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                স্থগিত
              </button>
            </div>
          </div>
        </div>

        {/* Madrasas Cards Grid */}
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredMadrasas.map((madrasa) => {
            const isCurrentlyActiveTenant = activeMadrasaId === madrasa.id;

            return (
              <div
                key={madrasa.id}
                className={`rounded-2xl border transition-all p-5 flex flex-col justify-between ${
                  isCurrentlyActiveTenant
                    ? 'border-purple-600 bg-purple-50/30 shadow-md ring-2 ring-purple-500/20'
                    : 'border-slate-200 hover:border-slate-300 bg-white hover:shadow-xs'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-purple-100 text-purple-800 text-[10px] font-mono font-bold">
                        {madrasa.code}
                      </div>
                      <h3 className="font-extrabold text-base text-slate-900 mt-1 leading-snug">
                        {madrasa.name}
                      </h3>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        madrasa.isActive
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {madrasa.isActive ? (
                        <>
                          <CheckCircle2 className="w-3 h-3" />
                          <span>সক্রিয়</span>
                        </>
                      ) : (
                        <>
                          <ShieldAlert className="w-3 h-3" />
                          <span>স্থগিত</span>
                        </>
                      )}
                    </span>
                  </div>

                  {/* Details List */}
                  <div className="space-y-1.5 text-xs text-slate-600 pt-1 border-t border-slate-100">
                    <div className="flex items-center gap-2">
                      <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-medium text-slate-800">মুহতামিম:</span>
                      <span className="truncate">{madrasa.principalName}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-medium text-slate-800">অ্যাডমিন আইডি:</span>
                      <span className="font-mono text-purple-700 font-bold">
                        {madrasa.adminUsername}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{madrasa.phone}</span>
                    </div>

                    <div className="flex items-center gap-2 text-[11px] text-slate-500">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{madrasa.address}</span>
                    </div>
                  </div>

                  {/* Live Enrollment & Staff Stats */}
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                    <div className="bg-slate-50 rounded-xl p-2 border border-slate-100 text-center">
                      <p className="text-[10px] font-semibold text-slate-500">মোট শিক্ষার্থী</p>
                      <p className="text-sm font-black text-blue-700 mt-0.5">
                        {toBanglaNumber(allTenantsStudents.filter((s) => s.madrasaId === madrasa.id).length)} জন
                      </p>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-2 border border-slate-100 text-center">
                      <p className="text-[10px] font-semibold text-slate-500">শিক্ষক ও স্টাফ</p>
                      <p className="text-sm font-black text-emerald-700 mt-0.5">
                        {toBanglaNumber(allTenantsTeachers.filter((t) => t.madrasaId === madrasa.id).length)} জন
                      </p>
                    </div>
                  </div>
                </div>

                {/* Card Action Buttons */}
                <div className="mt-5 pt-3 border-t border-slate-100 space-y-2">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onNavigateToMadrasa(madrasa.id)}
                      className={`flex-1 py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer ${
                        isCurrentlyActiveTenant
                          ? 'bg-purple-700 text-white shadow-xs'
                          : 'bg-slate-100 hover:bg-purple-600 hover:text-white text-slate-700'
                      }`}
                    >
                      <span>{isCurrentlyActiveTenant ? 'বর্তমান সিলেক্টেড' : 'ড্যাশবোর্ডে প্রবেশ'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={() => handleOpenEditModal(madrasa)}
                      title="মাদরাসা ও পরিচালকের তথ্য সম্পাদনা"
                      className="p-2 rounded-xl bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-slate-600 transition cursor-pointer"
                    >
                      <Edit2 className="w-4 h-4 text-emerald-700" />
                    </button>

                    <button
                      onClick={() => {
                        setSelectedMadrasaForPassword(madrasa);
                        setNewAdminPassword(madrasa.adminPassword || 'admin123');
                        setIsPasswordModalOpen(true);
                      }}
                      title="অ্যাডমিন পাসওয়ার্ড পরিবর্তন"
                      className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition cursor-pointer"
                    >
                      <Key className="w-4 h-4 text-purple-700" />
                    </button>

                    <button
                      onClick={() => handleOpenDeleteModal(madrasa)}
                      title="প্রতিষ্ঠান মুছে ফেলুন (Delete)"
                      className="p-2 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-500 hover:border-rose-200 transition cursor-pointer group"
                    >
                      <Trash2 className="w-4 h-4 text-rose-500 group-hover:text-rose-700 transition" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between text-[11px] px-1">
                    <span className="text-slate-500">অ্যাকাউন্ট স্ট্যাটাস:</span>
                    <button
                      onClick={() => handleToggleStatus(madrasa)}
                      className={`font-bold transition cursor-pointer ${
                        madrasa.isActive
                          ? 'text-rose-600 hover:text-rose-800'
                          : 'text-emerald-600 hover:text-emerald-800'
                      }`}
                    >
                      {madrasa.isActive ? 'সাময়িক স্থগিত করুন' : 'সক্রিয় করুন'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Password Reset Modal for Madrasa Admin */}
      {isPasswordModalOpen && selectedMadrasaForPassword && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Key className="w-5 h-5 text-purple-700" />
                <h3 className="font-bold text-base text-slate-900">
                  অ্যাডমিন পাসওয়ার্ড পরিবর্তন
                </h3>
              </div>
              <button
                onClick={() => setIsPasswordModalOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs text-slate-600 space-y-1">
              <p>
                <strong>মাদরাসা:</strong> {selectedMadrasaForPassword.name}
              </p>
              <p>
                <strong>ইউজার আইডি:</strong>{' '}
                <span className="font-mono text-purple-700 font-bold">
                  {selectedMadrasaForPassword.adminUsername}
                </span>
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                নতুন পাসওয়ার্ড:
              </label>
              <input
                type="text"
                value={newAdminPassword}
                onChange={(e) => setNewAdminPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white"
                placeholder="নতুন পাসওয়ার্ড লিখুন..."
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsPasswordModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={handleSaveMadrasaAdminPassword}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-purple-700 hover:bg-purple-800 transition cursor-pointer shadow-md shadow-purple-700/20"
              >
                পাসওয়ার্ড সংরক্ষণ করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Madrasa & Director Modal */}
      {isEditMadrasaModalOpen && editingMadrasa && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in overflow-y-auto">
          <div className="bg-white rounded-3xl p-6 sm:p-7 w-full max-w-lg shadow-2xl border border-slate-100 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Edit2 className="w-5 h-5 text-emerald-700" />
                <h3 className="font-bold text-base text-slate-900">
                  মাদরাসা ও পরিচালকের তথ্য সম্পাদনা
                </h3>
              </div>
              <button
                onClick={() => {
                  setIsEditMadrasaModalOpen(false);
                  setEditingMadrasa(null);
                }}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditMadrasa} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    মাদরাসার নাম *
                  </label>
                  <input
                    type="text"
                    required
                    value={editMadrasaForm.name}
                    onChange={(e) => setEditMadrasaForm({ ...editMadrasaForm, name: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-bold focus:outline-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    মাদরাসা কোড
                  </label>
                  <input
                    type="text"
                    value={editMadrasaForm.code}
                    onChange={(e) => setEditMadrasaForm({ ...editMadrasaForm, code: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-mono font-bold uppercase focus:outline-emerald-600 bg-slate-50"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    মুহতামিম / পরিচালকের নাম *
                  </label>
                  <input
                    type="text"
                    required
                    value={editMadrasaForm.principalName}
                    onChange={(e) => setEditMadrasaForm({ ...editMadrasaForm, principalName: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-semibold focus:outline-emerald-600"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    মাদরাসার পূর্ণ ঠিকানা *
                  </label>
                  <input
                    type="text"
                    required
                    value={editMadrasaForm.address}
                    onChange={(e) => setEditMadrasaForm({ ...editMadrasaForm, address: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    যোগাযোগের মোবাইল নম্বর *
                  </label>
                  <input
                    type="text"
                    required
                    value={editMadrasaForm.phone}
                    onChange={(e) => setEditMadrasaForm({ ...editMadrasaForm, phone: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-mono focus:outline-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ইমেইল ঠিকানা (ঐচ্ছিক)
                  </label>
                  <input
                    type="email"
                    value={editMadrasaForm.email}
                    onChange={(e) => setEditMadrasaForm({ ...editMadrasaForm, email: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    অ্যাডমিন ইউজারনেম
                  </label>
                  <input
                    type="text"
                    value={editMadrasaForm.adminUsername}
                    onChange={(e) => setEditMadrasaForm({ ...editMadrasaForm, adminUsername: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-mono font-bold focus:outline-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    অ্যাডমিন পাসওয়ার্ড
                  </label>
                  <input
                    type="text"
                    value={editMadrasaForm.adminPassword}
                    onChange={(e) => setEditMadrasaForm({ ...editMadrasaForm, adminPassword: e.target.value })}
                    placeholder="পাসওয়ার্ড অপরিবর্তিত রাখতে ফাঁকা রাখুন"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 font-mono focus:outline-emerald-600"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    if (editingMadrasa) {
                      handleOpenDeleteModal(editingMadrasa);
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition cursor-pointer flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>প্রতিষ্ঠান মুছে ফেলুন</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditMadrasaModalOpen(false);
                      setEditingMadrasa(null);
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                  >
                    বাতিল
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 transition cursor-pointer shadow-md shadow-emerald-700/20"
                  >
                    পরিবর্তন সংরক্ষণ করুন
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Madrasa Registration Modal */}
      {isNewMadrasaModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in overflow-y-auto">
          <div className="bg-white rounded-3xl p-6 sm:p-7 w-full max-w-lg shadow-2xl border border-slate-100 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Building className="w-5 h-5 text-purple-700" />
                <h3 className="font-bold text-base text-slate-900">
                  নতুন মাদরাসা শাখা নিবন্ধন
                </h3>
              </div>
              <button
                onClick={() => setIsNewMadrasaModalOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateMadrasa} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  মাদরাসার নাম *
                </label>
                <input
                  type="text"
                  required
                  value={newMadrasaForm.name}
                  onChange={(e) =>
                    setNewMadrasaForm({ ...newMadrasaForm, name: e.target.value })
                  }
                  placeholder="যেমন: দারুল উলুম মাদরাসা"
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-purple-600 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    প্রাতিষ্ঠানিক কোড *
                  </label>
                  <input
                    type="text"
                    required
                    value={newMadrasaForm.code}
                    onChange={(e) =>
                      setNewMadrasaForm({ ...newMadrasaForm, code: e.target.value })
                    }
                    placeholder="যেমন: DUM-06"
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono uppercase focus:ring-2 focus:ring-purple-600 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    মুহতামিম / প্রধানের নাম
                  </label>
                  <input
                    type="text"
                    value={newMadrasaForm.principalName}
                    onChange={(e) =>
                      setNewMadrasaForm({
                        ...newMadrasaForm,
                        principalName: e.target.value,
                      })
                    }
                    placeholder="মাওলানা নাম..."
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-purple-600 focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    মোবাইল নম্বর
                  </label>
                  <input
                    type="text"
                    value={newMadrasaForm.phone}
                    onChange={(e) =>
                      setNewMadrasaForm({ ...newMadrasaForm, phone: e.target.value })
                    }
                    placeholder="০১৭১২-..."
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-purple-600 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ইমেইল (ঐচ্ছিক)
                  </label>
                  <input
                    type="email"
                    value={newMadrasaForm.email}
                    onChange={(e) =>
                      setNewMadrasaForm({ ...newMadrasaForm, email: e.target.value })
                    }
                    placeholder="madrasa@gmail.com"
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-purple-600 focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ঠিকানা
                </label>
                <input
                  type="text"
                  value={newMadrasaForm.address}
                  onChange={(e) =>
                    setNewMadrasaForm({ ...newMadrasaForm, address: e.target.value })
                  }
                  placeholder="রোড, এলাকা, জেলা..."
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-purple-600 focus:bg-white"
                />
              </div>

              <div className="p-3 bg-purple-50/70 rounded-2xl border border-purple-100 space-y-3">
                <span className="text-[11px] font-bold text-purple-900 block">
                  মাদরাসা অ্যাডমিন লগইন তথ্য:
                </span>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      অ্যাডমিন ইউজার আইডি *
                    </label>
                    <input
                      type="text"
                      required
                      value={newMadrasaForm.adminUsername}
                      onChange={(e) =>
                        setNewMadrasaForm({
                          ...newMadrasaForm,
                          adminUsername: e.target.value,
                        })
                      }
                      placeholder="যেমন: admin_ulum"
                      className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-mono focus:ring-2 focus:ring-purple-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      ডিফল্ট পাসওয়ার্ড *
                    </label>
                    <input
                      type="text"
                      required
                      value={newMadrasaForm.adminPassword}
                      onChange={(e) =>
                        setNewMadrasaForm({
                          ...newMadrasaForm,
                          adminPassword: e.target.value,
                        })
                      }
                      placeholder="admin123"
                      className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-mono focus:ring-2 focus:ring-purple-600"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsNewMadrasaModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-purple-700 hover:bg-purple-800 transition cursor-pointer shadow-md shadow-purple-700/20"
                >
                  মাদরাসা যোগ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Master Admin Password Modal */}
      {isMasterPasswordModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-amber-500" />
                <h3 className="font-bold text-base text-slate-900">
                  মাস্টার অ্যাডমিন পাসওয়ার্ড পরিবর্তন
                </h3>
              </div>
              <button
                onClick={() => setIsMasterPasswordModalOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleChangeMasterPassword} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  নতুন মাস্টার পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর):
                </label>
                <input
                  type="password"
                  required
                  value={masterNewPassword}
                  onChange={(e) => setMasterNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white"
                  placeholder="নতুন পাসওয়ার্ড লিখুন..."
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  পাসওয়ার্ড নিশ্চিত করুন:
                </label>
                <input
                  type="password"
                  required
                  value={confirmMasterPassword}
                  onChange={(e) => setConfirmMasterPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white"
                  placeholder="পুনরায় পাসওয়ার্ড লিখুন..."
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsMasterPasswordModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-purple-700 hover:bg-purple-800 transition cursor-pointer shadow-md shadow-purple-700/20"
                >
                  পাসওয়ার্ড আপডেট করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Madrasa Confirmation Modal with Warning */}
      {isDeleteModalOpen && deletingMadrasa && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl p-6 w-full max-w-lg shadow-2xl border border-rose-100 space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 border border-rose-200">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900">
                    প্রতিষ্ঠান মুছে ফেলার নিশ্চিতকরণ
                  </h3>
                  <p className="text-xs text-rose-600 font-semibold">
                    স্থায়ী অ্যাকশন ও সতর্কতা
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  if (!isDeleting) {
                    setIsDeleteModalOpen(false);
                    setDeletingMadrasa(null);
                  }
                }}
                disabled={isDeleting}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 cursor-pointer disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Warning Message Box */}
            <div className="p-4 bg-rose-50/80 border border-rose-200 rounded-2xl flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed text-rose-950">
                <p className="font-bold">
                  সতর্কতা বার্তা: আপনি কি নিশ্চিত যে এই প্রতিষ্ঠানটি মুছে ফেলতে চান?
                </p>
                <p className="text-rose-800 mt-1">
                  এই প্রতিষ্ঠানটি মুছে ফেললে মাস্টার অ্যাডমিন নেটওয়ার্ক ও লোকাল ডাটাবেজ থেকে এর প্রোফাইল এবং শাখা লগইন একাউন্টটি স্থায়ীভাবে বিলুপ্ত হয়ে যাবে।
                </p>
              </div>
            </div>

            {/* Target Madrasa Details Card */}
            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">প্রতিষ্ঠানের নাম:</span>
                <span className="font-bold text-slate-900">{deletingMadrasa.name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">প্রাতিষ্ঠানিক কোড:</span>
                <span className="font-mono font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200">
                  {deletingMadrasa.code}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">মুহতামিম / পরিচালক:</span>
                <span className="font-semibold text-slate-800">{deletingMadrasa.principalName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">অ্যাডমিন ইউজারনেম:</span>
                <span className="font-mono text-slate-700">{deletingMadrasa.adminUsername}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200">
                <div className="bg-white p-2 rounded-xl text-center border border-slate-200">
                  <span className="text-[10px] text-slate-500 font-bold block">মোট শিক্ষার্থী</span>
                  <span className="text-sm font-black text-blue-700">
                    {toBanglaNumber(allTenantsStudents.filter((s) => s.madrasaId === deletingMadrasa.id).length)} জন
                  </span>
                </div>
                <div className="bg-white p-2 rounded-xl text-center border border-slate-200">
                  <span className="text-[10px] text-slate-500 font-bold block">শিক্ষক ও স্টাফ</span>
                  <span className="text-sm font-black text-emerald-700">
                    {toBanglaNumber(allTenantsTeachers.filter((t) => t.madrasaId === deletingMadrasa.id).length)} জন
                  </span>
                </div>
              </div>
            </div>

            {/* High impact warning if enrolled students exist */}
            {allTenantsStudents.filter((s) => s.madrasaId === deletingMadrasa.id).length > 0 && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-2 text-xs text-amber-900 font-medium">
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  লক্ষ্য করুন: এই শাখায়{' '}
                  <strong className="font-bold underline">
                    {toBanglaNumber(allTenantsStudents.filter((s) => s.madrasaId === deletingMadrasa.id).length)} জন শিক্ষার্থী
                  </strong>{' '}
                  নিবন্ধিত রয়েছে।
                </span>
              </div>
            )}

            {/* Checkbox for deleting associated student and staff records */}
            <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer hover:bg-slate-100 transition">
              <input
                type="checkbox"
                checked={deleteAssociatedData}
                onChange={(e) => setDeleteAssociatedData(e.target.checked)}
                className="mt-0.5 rounded text-rose-600 focus:ring-rose-500 w-4 h-4 cursor-pointer"
              />
              <div className="text-xs">
                <span className="font-bold text-slate-800">
                  এই প্রতিষ্ঠানের সাথে সংশ্লিষ্ট শিক্ষার্থী, শিক্ষক ও ফি-এর রেকর্ডও মুছে ফেলুন
                </span>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  টিক না দিলে শুধুমাত্র প্রতিষ্ঠানের অ্যাকাউন্টটি অপসারণ হবে, শিক্ষার্থীদের ডাটা অক্ষত থাকবে।
                </p>
              </div>
            </label>

            {/* Error Message */}
            {deleteError && (
              <div className="p-3 bg-rose-100 border border-rose-300 rounded-xl text-xs font-bold text-rose-800 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0" />
                <span>{deleteError}</span>
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  if (!isDeleting) {
                    setIsDeleteModalOpen(false);
                    setDeletingMadrasa(null);
                  }
                }}
                disabled={isDeleting}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition cursor-pointer disabled:opacity-50"
              >
                বাতিল করুন
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteMadrasa}
                disabled={isDeleting}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition cursor-pointer shadow-md shadow-rose-600/20 flex items-center gap-2 disabled:opacity-50"
              >
                {isDeleting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>মুছে ফেলা হচ্ছে...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>হ্যাঁ, প্রতিষ্ঠান মুছে ফেলুন</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
