import React from 'react';
import { useOnlineStatus } from '../utils/pwa';
import { WifiOff, Database } from 'lucide-react';
export { SyncStatusIndicator } from './SyncStatusIndicator';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  return (
    <div className="flex items-center gap-2 text-xs">
      {isOnline ? (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          অনলাইন (লোকাল ডেটাবেজ সচল)
        </span>
      ) : (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500 text-white font-medium shadow-sm animate-bounce">
          <WifiOff className="w-3.5 h-3.5" />
          অফলাইন মোড (IndexedDB সংরক্ষিত)
        </span>
      )}
    </div>
  );
};

export const StorageStatusBadge: React.FC<{ pendingCount?: number }> = ({ pendingCount = 0 }) => {
  return (
    <div className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-xs border border-slate-200" title="IndexedDB পারসিস্টেন্ট স্টোরেজ">
      <Database className="w-3 h-3 text-emerald-600" />
      <span>অফলাইন-ফার্স্ট স্টোরেজ</span>
      {pendingCount > 0 && (
        <span className="px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
          {pendingCount} অপেক্ষমাণ
        </span>
      )}
    </div>
  );
};
