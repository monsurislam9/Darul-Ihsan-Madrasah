import React from 'react';
import {
  LayoutDashboard,
  GraduationCap,
  CalendarCheck,
  Receipt,
  Award,
  Menu,
} from 'lucide-react';

interface MobileNavigationProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenMoreMenu: () => void;
}

export const MobileNavigation: React.FC<MobileNavigationProps> = ({
  activeTab,
  setActiveTab,
  onOpenMoreMenu,
}) => {
  // Exactly 6 items as requested:
  // 1. হোম (dashboard)
  // 2. ছাত্র (students)
  // 3. হাজিরা (attendance)
  // 4. হিসাব (fees)
  // 5. পরীক্ষা (results)
  // 6. মেনু (more menu drawer)
  const navItems = [
    { id: 'dashboard', label: 'হোম', icon: LayoutDashboard },
    { id: 'students', label: 'ছাত্র', icon: GraduationCap },
    { id: 'attendance', label: 'হাজিরা', icon: CalendarCheck },
    { id: 'fees', label: 'হিসাব', icon: Receipt },
    { id: 'results', label: 'পরীক্ষা', icon: Award },
  ];

  const isMenuTabActive = ['documents', 'attendance_reports', 'teachers', 'guardian', 'reports', 'settings', 'classes'].includes(activeTab);

  return (
    <nav
      aria-label="মোবাইল প্রধান নেভিগেশন"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 px-1 py-1 shadow-lg shadow-slate-900/10"
    >
      <div className="grid grid-cols-6 items-center max-w-lg mx-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center py-1.5 px-0.5 rounded-xl transition-all cursor-pointer ${
                isActive
                  ? 'text-blue-700 font-extrabold bg-blue-50/70'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon
                className={`w-5 h-5 transition-transform ${
                  isActive ? 'text-blue-700 scale-110 stroke-[2.4]' : 'stroke-[1.8]'
                }`}
              />
              <span className={`text-[10px] mt-0.5 truncate leading-none ${isActive ? 'font-bold text-blue-700' : 'font-medium'}`}>
                {item.label}
              </span>
            </button>
          );
        })}

        {/* 6. মেনু */}
        <button
          onClick={onOpenMoreMenu}
          className={`flex flex-col items-center justify-center py-1.5 px-0.5 rounded-xl transition-all cursor-pointer ${
            isMenuTabActive
              ? 'text-blue-700 font-extrabold bg-blue-50/70'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Menu
            className={`w-5 h-5 transition-transform ${
              isMenuTabActive ? 'text-blue-700 scale-110 stroke-[2.4]' : 'stroke-[1.8]'
            }`}
          />
          <span className={`text-[10px] mt-0.5 truncate leading-none ${isMenuTabActive ? 'font-bold text-blue-700' : 'font-medium'}`}>
            মেনু
          </span>
        </button>
      </div>
    </nav>
  );
};
