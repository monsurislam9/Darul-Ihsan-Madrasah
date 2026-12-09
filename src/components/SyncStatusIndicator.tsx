import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import {
  Cloud,
  CloudOff,
  CloudUpload,
  RefreshCw,
  CheckCircle2,
  Wifi,
  WifiOff,
  Database,
  Clock,
  AlertTriangle,
  X,
  ArrowRight,
  ShieldCheck,
  Smartphone,
  PlusCircle,
  Trash2,
} from 'lucide-react';
import {
  toBanglaNumber,
  formatBanglaTime,
  formatRelativeBanglaTime,
} from '../utils/formatters';

export const SyncStatusIndicator: React.FC = () => {
  const {
    syncStatus,
    lastSyncTime,
    syncError,
    isQuotaExceeded,
    quotaUpgradeUrl,
    pendingSyncItems,
    storageStats,
    isOnline,
    triggerSyncAction,
    addTestSyncItemAction,
    clearSyncQueueAction,
  } = useApp();

  const [isOpen, setIsOpen] = useState(false);
  const [isSyncingLocal, setIsSyncingLocal] = useState(false);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const pendingCount = storageStats.pendingSyncCount;

  // Handle outside click to dismiss popover
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Handle manual sync action
  const handleManualSync = async () => {
    if (!isOnline || isSyncingLocal || syncStatus === 'syncing') return;
    setIsSyncingLocal(true);
    setSuccessNotice(null);

    const result = await triggerSyncAction();
    setIsSyncingLocal(false);

    if (result.success) {
      setSuccessNotice(
        result.count > 0
          ? `${toBanglaNumber(result.count)}টি ডেটা সফলভাবে ফায়ারবেস ক্লাউড ডাটাবেসে সিঙ্ক হয়েছে!`
          : 'সব ডাটা ইতিমধ্যেই ফায়ারবেস ক্লাউডের সাথে আপ-টু-ডেট আছে!'
      );
      setTimeout(() => {
        setSuccessNotice(null);
      }, 4000);
    }
  };

  // Handle clear queue action
  const handleClearQueue = async () => {
    if (isSyncingLocal || syncStatus === 'syncing') return;
    await clearSyncQueueAction();
    setSuccessNotice('অপেক্ষমাণ কিউ সফলভাবে রিসেট ও পরিষ্কার করা হয়েছে!');
    setTimeout(() => {
      setSuccessNotice(null);
    }, 4000);
  };

  // Helper labels for sync entity types
  const getEntityLabel = (entity: string) => {
    switch (entity) {
      case 'students':
        return 'শিক্ষার্থী তথ্য';
      case 'fee_transactions':
        return 'ফি কালেকশন রসিদ';
      case 'attendance':
        return 'উপস্থিতি হাজিরা';
      case 'teachers':
        return 'শিক্ষক প্রোফাইল';
      case 'settings':
        return 'প্রতিষ্ঠান সেটিংস';
      default:
        return 'সাধারণ এন্ট্রি';
    }
  };

  const getActionLabel = (action: string) => {
    switch (action) {
      case 'insert':
        return 'নতুন সংযোজন';
      case 'update':
        return 'আপডেট/সম্পাদনা';
      case 'delete':
        return 'মুছে ফেলা';
      default:
        return 'পরিবর্তন';
    }
  };

  // Determine appearance based on sync status
  let badgeClasses = '';
  let statusText = '';
  let statusIcon: React.ReactNode = null;
  let pulseDot: React.ReactNode = null;

  if (isQuotaExceeded) {
    badgeClasses = 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200/90';
    statusText = 'ফায়ারবেস রিড কোটা পূর্ণ (অফলাইন মোড সচল)';
    statusIcon = <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />;
    pulseDot = <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />;
  } else if (!isOnline || syncStatus === 'offline') {
    badgeClasses = 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100/90';
    statusText = pendingCount > 0 ? `অফলাইন - লোকাল মোড (${toBanglaNumber(pendingCount)} অপেক্ষমাণ)` : 'অফলাইন - লোকাল মোড';
    statusIcon = <WifiOff className="w-3.5 h-3.5 text-amber-700 shrink-0" />;
    pulseDot = <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />;
  } else if (syncStatus === 'syncing' || isSyncingLocal) {
    badgeClasses = 'bg-blue-50 text-blue-900 border-blue-300 hover:bg-blue-100/90';
    statusText = 'সিঙ্ক হচ্ছে...';
    statusIcon = <RefreshCw className="w-3.5 h-3.5 text-blue-600 animate-spin shrink-0" />;
    pulseDot = <span className="w-2 h-2 rounded-full bg-blue-500 animate-ping shrink-0" />;
  } else if (syncStatus === 'pending' || pendingCount > 0) {
    badgeClasses = 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100/90';
    statusText = `${toBanglaNumber(pendingCount)}টি ডেটা সিঙ্ক বাকি`;
    statusIcon = <CloudUpload className="w-3.5 h-3.5 text-amber-700 shrink-0" />;
    pulseDot = (
      <span className="relative flex h-2 w-2 shrink-0">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
        <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-600"></span>
      </span>
    );
  } else if (syncStatus === 'error') {
    badgeClasses = 'bg-rose-50 text-rose-900 border-rose-300 hover:bg-rose-100/90';
    statusText = syncError ? `সিঙ্ক সমস্যা: ${syncError.length > 25 ? syncError.slice(0, 25) + '...' : syncError}` : 'সিঙ্ক সমস্যা';
    statusIcon = <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />;
    pulseDot = <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />;
  } else {
    // Default 'synced'
    badgeClasses = 'bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100/90';
    statusText = 'সব ডাটা ক্লাউডে সিঙ্কড';
    statusIcon = <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />;
    pulseDot = (
      <span className="relative flex h-2 w-2 shrink-0">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600"></span>
      </span>
    );
  }

  return (
    <div className="relative" ref={popoverRef}>
      {/* Navbar Trigger Button / Badge (Mobile, Tablet & Computer all views identical) */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="ক্লাউড সিঙ্ক স্থিতি"
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold transition cursor-pointer shadow-2xs select-none ${badgeClasses}`}
        title={`${statusText} (ক্লিক করে বিস্তারিত দেখুন)`}
      >
        {pulseDot}
        {statusIcon}
        {pendingCount > 0 && (
          <span className="px-1.5 py-0.2 rounded-full bg-amber-200 text-amber-900 text-[10px] font-bold">
            {toBanglaNumber(pendingCount)}
          </span>
        )}
      </button>

      {/* Synchronization Status Popover */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200/90 z-50 p-4 animate-in fade-in slide-in-from-top-2">
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center font-bold">
                <Cloud className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 leading-none">
                  সার্ভার সিঙ্ক স্থিতি
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  দারুল ইহসান মাদরাসা ও কিন্ডারগার্টেন ক্লাউড সিঙ্ক্রোনাইজেশন
                </p>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition"
              title="বন্ধ করুন"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Success Banner Notice if triggered */}
          {successNotice && (
            <div className="mt-3 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successNotice}</span>
            </div>
          )}

          {/* Error Banner Notice if sync error */}
          {syncError && (
            <div className="mt-3 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{syncError}</span>
            </div>
          )}

          {/* Status Explanation Card */}
          {isQuotaExceeded ? (
            <div className="mt-3 p-3.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-950 text-xs shadow-xs">
              <div className="flex items-center gap-2 font-bold mb-1.5 text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                <span>ফায়ারবেস ক্লাউডের দৈনিক ফ্রি রিড কোটা পূর্ণ</span>
              </div>
              <p className="text-[11px] text-slate-700 leading-relaxed mb-3">
                ফ্রি টায়ারের দৈনিক রিড লিমিট (Free daily read units) আজকের জন্য শেষ হয়েছে। আগামীকাল কোটা স্বয়ংক্রিয়ভাবে রিসেট হয়ে যাবে। আপনার ডিভাইসের লোকাল মেমরিতে (IndexedDB) সমস্ত তথ্য সুরক্ষিত ও সম্পূর্ণ সচল রয়েছে।
              </p>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1 border-t border-amber-200/80">
                <a
                  href={quotaUpgradeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white font-bold text-[11px] transition shadow-xs"
                >
                  <span>ফায়ারবেস কনসোলে আপগ্রেড বা কোটা দেখুন</span>
                  <ArrowRight className="w-3 h-3" />
                </a>
                <a
                  href="https://firebase.google.com/pricing#cloud-firestore"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-[11px] transition text-center"
                >
                  Spark Plan বিস্তারিত
                </a>
              </div>
            </div>
          ) : (
            <div
              className={`mt-3 p-3 rounded-xl border text-xs ${
                !isOnline
                  ? 'bg-amber-50/70 border-amber-200 text-amber-900'
                  : syncStatus === 'error'
                  ? 'bg-rose-50/70 border-rose-200 text-rose-900'
                  : pendingCount > 0
                  ? 'bg-amber-50/70 border-amber-200 text-amber-900'
                  : 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
              }`}
            >
              <div className="flex items-center gap-2 font-bold mb-1">
                {!isOnline ? (
                  <>
                    <WifiOff className="w-4 h-4 text-amber-700" />
                    <span>ইন্টারনেট সংযোগ বিচ্ছিন্ন (অফলাইন মোড)</span>
                  </>
                ) : syncStatus === 'error' ? (
                  <>
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                    <span>সিঙ্ক সমস্যা</span>
                  </>
                ) : pendingCount > 0 ? (
                  <>
                    <CloudUpload className="w-4 h-4 text-amber-700" />
                    <span>{toBanglaNumber(pendingCount)}টি অফলাইন ডেটা সার্ভার আপলোডের অপেক্ষায়</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>সব ডেটা সেন্ট্রাল সার্ভারের সাথে সম্পূর্ণ সিঙ্কড</span>
                  </>
                )}
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                {!isOnline
                  ? 'বর্তমানে আপনি অফলাইনে আছেন। আপনার সমস্ত হাজিরা, ভর্তি ও ফি কালেকশন ব্রাউজারের IndexedDB মেমরিতে নিরাপদে জমা হচ্ছে। ইন্টারনেট সংযোগ পেলেই সার্ভারে স্বয়ংক্রিয়ভাবে সিঙ্ক হবে।'
                  : syncStatus === 'error'
                  ? (syncError || 'সার্ভার সংযোগে সমস্যা হয়েছে। ইন্টারনেট সংযোগ ও ফায়ারবেস পারমিশন পরীক্ষা করে পুনরায় সিঙ্ক করুন।')
                  : pendingCount > 0
                  ? 'আপনার ডিভাইসে তৈরি কিছু নতুন রেকর্ড এখনও সার্ভারে জমা হয়নি। এখনই "সিঙ্ক করুন" বাটনে চাপ দিয়ে সার্ভারে আপডেট করে নিন।'
                  : 'আপনার এই মোবাইল ডিভাইসের সকল তথ্য কেন্দ্রীয় সার্ভারের সাথে আপডেট আছে। অন্যান্য মোবাইলের মডারেটররাও একই তথ্য দেখতে পাবেন।'}
              </p>
            </div>
          )}

          {/* Metrics Grid */}
          <div className="grid grid-cols-2 gap-2 mt-3 text-xs">
            <div className="p-2.5 bg-slate-50 border border-slate-200/80 rounded-xl">
              <div className="flex items-center gap-1.5 text-slate-500 text-[11px] mb-1">
                {isOnline ? (
                  <Wifi className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <WifiOff className="w-3.5 h-3.5 text-amber-600" />
                )}
                <span>নেটওয়ার্ক সংযোগ</span>
              </div>
              <div className="font-bold text-slate-800">
                {isOnline ? 'অনলাইন (সক্রিয়)' : 'অফলাইন'}
              </div>
            </div>

            <div className="p-2.5 bg-slate-50 border border-slate-200/80 rounded-xl">
              <div className="flex items-center gap-1.5 text-slate-500 text-[11px] mb-1">
                <Clock className="w-3.5 h-3.5 text-blue-600" />
                <span>সর্বশেষ সিঙ্ক</span>
              </div>
              <div
                className="font-bold text-slate-800 truncate"
                title={lastSyncTime ? formatBanglaTime(lastSyncTime) : 'এখনও হয়নি'}
              >
                {lastSyncTime ? formatRelativeBanglaTime(lastSyncTime) : 'এইমাত্র'}
              </div>
            </div>

            <div className="p-2.5 bg-slate-50 border border-slate-200/80 rounded-xl">
              <div className="flex items-center gap-1.5 text-slate-500 text-[11px] mb-1">
                <CloudUpload className="w-3.5 h-3.5 text-amber-600" />
                <span>অপেক্ষমাণ কিউ</span>
              </div>
              <div className="font-bold text-slate-800">
                {toBanglaNumber(pendingCount)} টি পরিবর্তন
              </div>
            </div>

            <div className="p-2.5 bg-slate-50 border border-slate-200/80 rounded-xl">
              <div className="flex items-center gap-1.5 text-slate-500 text-[11px] mb-1">
                <Database className="w-3.5 h-3.5 text-indigo-600" />
                <span>অফলাইন স্টোরেজ</span>
              </div>
              <div className="font-bold text-slate-800">IndexedDB সচল</div>
            </div>
          </div>

          {/* Pending items list preview if available */}
          {pendingCount > 0 && pendingSyncItems && pendingSyncItems.length > 0 && (
            <div className="mt-3">
              <div className="text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                <span>অপেক্ষমাণ এন্ট্রি তালিকা ({toBanglaNumber(pendingSyncItems.length)}):</span>
                <button
                  type="button"
                  onClick={handleClearQueue}
                  disabled={isSyncingLocal || syncStatus === 'syncing'}
                  className="text-[10px] text-rose-600 hover:text-rose-800 hover:underline flex items-center gap-1 cursor-pointer font-medium"
                  title="অপেক্ষমাণ কিউ ড্রপ/পরিষ্কার করুন"
                >
                  <Trash2 className="w-2.5 h-2.5" />
                  <span>কিউ পরিষ্কার করুন</span>
                </button>
              </div>
              <div className="max-h-32 overflow-y-auto space-y-1.5 pr-1">
                {pendingSyncItems.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px] flex items-center justify-between"
                  >
                    <div>
                      <div className="font-bold text-slate-800">
                        {getEntityLabel(item.entity)}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {getActionLabel(item.action)} • {formatRelativeBanglaTime(item.timestamp)}
                      </div>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-medium">
                      পেন্ডিং
                    </span>
                  </div>
                ))}
                {pendingSyncItems.length > 5 && (
                  <p className="text-[10px] text-center text-slate-400 pt-1">
                    এবং আরও {toBanglaNumber(pendingSyncItems.length - 5)}টি এন্ট্রি...
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-col gap-2">
            <button
              onClick={handleManualSync}
              disabled={!isOnline || isSyncingLocal || syncStatus === 'syncing'}
              className={`w-full py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer shadow-sm ${
                !isOnline
                  ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                  : isSyncingLocal || syncStatus === 'syncing'
                  ? 'bg-blue-100 text-blue-700 border border-blue-200 cursor-wait'
                  : 'bg-blue-700 hover:bg-blue-800 text-white shadow-blue-700/20 active:scale-[0.98]'
              }`}
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${
                  isSyncingLocal || syncStatus === 'syncing' ? 'animate-spin' : ''
                }`}
              />
              <span>
                {!isOnline
                  ? 'ইন্টারনেট বিচ্ছিন্ন (সিঙ্ক করা সম্ভব নয়)'
                  : isSyncingLocal || syncStatus === 'syncing'
                  ? 'সার্ভারে সিঙ্ক হচ্ছে...'
                  : pendingCount > 0
                  ? `ফায়ারবেস ক্লাউডের সাথে সিঙ্ক করুন (${toBanglaNumber(pendingCount)}টি অপেক্ষমাণ)`
                  : 'ফায়ারবেস ক্লাউডের সাথে সিঙ্ক করুন (Force Sync)'}
              </span>
            </button>

            {pendingCount > 0 && (
              <button
                type="button"
                onClick={handleClearQueue}
                disabled={isSyncingLocal || syncStatus === 'syncing'}
                className="w-full py-1.5 px-3 rounded-lg text-slate-600 hover:text-rose-700 hover:bg-rose-50 border border-slate-200 text-[11px] flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Trash2 className="w-3 h-3 text-rose-500" />
                <span>অপেক্ষমাণ কিউ ড্রপ/পরিষ্কার করুন (Force Clear)</span>
              </button>
            )}

            {/* Quick test button for simulating offline data changes */}
            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
              <span className="flex items-center gap-1">
                <Smartphone className="w-3 h-3 text-slate-400" />
                <span>মাল্টি-মোবাইল ডেটা সিঙ্ক</span>
              </span>
              <button
                type="button"
                onClick={() => addTestSyncItemAction('অফলাইন হাজিরা টেস্ট ডাটা')}
                className="text-blue-600 hover:text-blue-800 hover:underline cursor-pointer flex items-center gap-1 font-medium"
                title="অফলাইন টেস্ট ডেটা যোগ করে সিঙ্ক কিউ যাচাই করুন"
              >
                <PlusCircle className="w-3 h-3" />
                <span>টেস্ট ডেটা যোগ</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
