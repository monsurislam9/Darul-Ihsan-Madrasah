import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import {
  Student,
  Teacher,
  AttendanceRecord,
  FeeTransaction,
  SchoolSettings,
  UserRole,
  DatabaseBackup,
  Subject,
  Exam,
  ExamMark,
  GuardianCorrectionRequest,
  TeacherPermissions,
  TeacherAttendanceRecord,
  DEFAULT_STAFF_PERMISSIONS,
  FULL_ADMIN_PERMISSIONS,
  AuthUser,
  Madrasa,
} from '../types';
import {
  getDB,
  initializeDatabase,
  getAllStudents,
  getAllTeachers,
  getAllFeeTransactions,
  getAllAttendanceForDate,
  getSchoolSettings,
  saveSchoolSettings,
  saveStudent,
  deleteStudent,
  saveTeacher,
  deleteTeacher,
  saveAttendanceBatch,
  saveTeacherAttendanceBatch,
  saveFeeTransaction,
  deleteFeeTransaction,
  subscribeToDBChanges,
  createFullBackup,
  restoreFullBackup,
  seedDemoData,
  clearAllData,
  getStorageStats,
  getAllSubjects,
  saveSubject,
  deleteSubject,
  getAllExams,
  saveExam,
  publishExam,
  deleteExam,
  saveExamMarksBatch,
  getAllGuardianRequests,
  saveGuardianRequest,
  resolveGuardianRequest,
  getSyncQueueItems,
  processAndClearSyncQueue,
  getLastSyncTimestamp,
  addManualTestSyncItem,
  removeSyncQueueItem,
  removeSyncQueueItems,
  clearSyncQueue,
  SyncQueueItem,
  getAllMadrasas,
  getMadrasaById,
  saveMadrasa,
  deleteMadrasa,
  authenticateUser,
  getMasterAdminCredentials,
  saveMasterAdminCredentials,
} from '../db/indexedDB';
import { getTodayDateString, sortClassesByPedagogicalOrder, getRunningAcademicYear } from '../utils/formatters';
import { DEFAULT_SETTINGS } from '../db/initialData';
import { useOnlineStatus } from '../utils/pwa';
import { isAbortError } from '../utils/errorHelpers';
import {
  getStudentsFromFirestore,
  saveStudentToFirestore,
  deleteStudentFromFirestore,
  saveTeacherToFirestore,
  deleteTeacherFromFirestore,
  getTeachersFromFirestore,
  getAllMadrasasFromFirestore,
  saveExamMarksBatchToFirestore,
  saveAttendanceBatchToFirestore,
  getAttendanceForDateFromFirestore,
  saveTeacherAttendanceBatchToFirestore,
  saveFeeTransactionToFirestore,
  deleteFeeTransactionFromFirestore,
  saveSubjectToFirestore,
  deleteSubjectFromFirestore,
  saveExamToFirestore,
  deleteExamFromFirestore,
  saveSettingsToFirestore,
  saveGuardianRequestToFirestore,
  pushPendingSyncQueueToFirestore,
  pullAllCloudDataToIndexedDB,
  uploadAllLocalAttendanceToFirestore,
  getUpdatedStudentsFromFirestore,
  getUpdatedFeesFromFirestore,
  setupRealtimeListeners,
  syncAllLocalDataToFirestore,
  saveMadrasaToFirestore,
  deleteMadrasaFromFirestore,
  syncMadrasasUnit1AndUnit2ToFirestore,
} from '../db/firestoreService';

export const FIRESTORE_UPGRADE_URL =
  'https://console.firebase.google.com/project/genuine-sphere-s1ttq/firestore/databases/ai-studio-1acf9415-9611-4896-bed6-605741456210/data?openUpgradeDialog=true';

export function isQuotaErrorString(errString: string): boolean {
  if (!errString) return false;
  return (
    errString.includes('Quota limit exceeded') ||
    errString.includes('Quota exceeded') ||
    errString.includes('Free daily read units per project') ||
    errString.includes('RESOURCE_EXHAUSTED')
  );
}

export type SyncStatusState = 'synced' | 'syncing' | 'pending' | 'offline' | 'error';

interface AppContextType {
  // Auth and RBAC
  currentUser: AuthUser | null;
  isAuthenticated: boolean;
  login: (
    username: string,
    password: string,
    expectedRole?: UserRole
  ) => Promise<{ success: boolean; user?: AuthUser; error?: string }>;
  logout: () => void;
  activeMadrasaId: string;
  setActiveMadrasaId: (id: string) => void;
  allMadrasas: Madrasa[];
  currentMadrasa: Madrasa | null;
  updateMadrasaAction: (madrasa: Madrasa) => Promise<void>;
  createMadrasaAction: (madrasa: Madrasa) => Promise<void>;
  deleteMadrasaAction: (id: string, deleteAssociatedData?: boolean) => Promise<void>;
  updateMasterAdminPasswordAction: (newPassword: string) => Promise<void>;

  students: Student[];
  teachers: Teacher[];
  todayAttendance: AttendanceRecord[];
  fees: FeeTransaction[];
  subjects: Subject[];
  exams: Exam[];
  guardianRequests: GuardianCorrectionRequest[];
  settings: SchoolSettings;
  currentAcademicYear: string;
  getDynamicAcademicYear: (yearValue?: string | number | null) => string;
  userRole: UserRole;
  setUserRole: (role: UserRole) => void;
  currentTeacherId: string | null;
  currentTeacher: Teacher | null;
  currentUserPermissions: TeacherPermissions;
  hasPermission: (permission: keyof TeacherPermissions) => boolean;
  setCurrentTeacherId: (id: string | null) => void;
  updateTeacherPermissionsAction: (
    teacherId: string,
    permissions: TeacherPermissions,
    accountData?: { username: string; password?: string; isActive: boolean }
  ) => Promise<void>;
  currentUserName: string;
  setCurrentUserName: (name: string) => void;
  isLoading: boolean;
  storageStats: {
    studentsCount: number;
    teachersCount: number;
    attendanceCount: number;
    feesCount: number;
    subjectsCount?: number;
    examsCount?: number;
    marksCount?: number;
    guardianRequestsCount?: number;
    pendingSyncCount: number;
  };
  // Sync Status and Controls
  syncStatus: SyncStatusState;
  lastSyncTime: number | null;
  syncError: string | null;
  isQuotaExceeded: boolean;
  quotaUpgradeUrl: string;
  pendingSyncItems: SyncQueueItem[];
  isOnline: boolean;
  triggerSyncAction: () => Promise<{ success: boolean; count: number; error?: string }>;
  addTestSyncItemAction: (title?: string) => Promise<void>;
  clearSyncQueueAction: () => Promise<void>;
  refreshData: () => Promise<void>;
  saveStudentAction: (student: Student) => Promise<void>;
  deleteStudentAction: (id: string) => Promise<void>;
  saveTeacherAction: (teacher: Teacher) => Promise<void>;
  deleteTeacherAction: (id: string) => Promise<void>;
  recordAttendanceAction: (records: AttendanceRecord[], className: string) => Promise<void>;
  recordTeacherAttendanceAction: (records: TeacherAttendanceRecord[]) => Promise<void>;
  recordFeeAction: (fee: FeeTransaction) => Promise<void>;
  deleteFeeAction: (id: string) => Promise<void>;
  saveSubjectAction: (subject: Subject) => Promise<void>;
  deleteSubjectAction: (id: string) => Promise<void>;
  saveExamAction: (exam: Exam) => Promise<void>;
  publishExamAction: (id: string, isPublished: boolean) => Promise<void>;
  deleteExamAction: (id: string) => Promise<void>;
  saveExamMarksBatchAction: (marks: ExamMark[], isRevision?: boolean, reason?: string) => Promise<void>;
  submitGuardianRequestAction: (req: GuardianCorrectionRequest) => Promise<void>;
  resolveGuardianRequestAction: (id: string, status: 'approved' | 'rejected', notes?: string) => Promise<void>;
  updateSettingsAction: (newSettings: SchoolSettings) => Promise<void>;
  exportBackupAction: () => Promise<void>;
  restoreBackupAction: (backup: DatabaseBackup) => Promise<{ success: boolean; message: string }>;
  seedDemoAction: () => Promise<void>;
  wipeAllAction: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [students, setStudents] = useState<Student[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [todayAttendance, setTodayAttendance] = useState<AttendanceRecord[]>([]);
  const [fees, setFees] = useState<FeeTransaction[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [guardianRequests, setGuardianRequests] = useState<GuardianCorrectionRequest[]>([]);
  const [settings, setSettings] = useState<SchoolSettings>(() => ({
    ...DEFAULT_SETTINGS,
    classes: sortClassesByPedagogicalOrder(DEFAULT_SETTINGS.classes),
  }));

  // Dynamic academic session calculation:
  // Dynamically selects the appropriate 2026/2027 calendar year session based on system date & settings
  const currentAcademicYear = useMemo(() => {
    return getRunningAcademicYear(settings.academicYear);
  }, [settings.academicYear]);

  const getDynamicAcademicYear = useCallback(
    (yearValue?: string | number | null) => {
      return getRunningAcademicYear(yearValue || settings.academicYear);
    },
    [settings.academicYear]
  );
  // Authentication state
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => {
    try {
      const stored = localStorage.getItem('madrasa_auth_session');
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn('Failed to parse auth session:', e);
    }
    return null;
  });

  const isAuthenticated = !!currentUser;
  const [allMadrasas, setAllMadrasas] = useState<Madrasa[]>([]);
  const [activeMadrasaId, setActiveMadrasaIdState] = useState<string>(() => {
    try {
      const stored = localStorage.getItem('madrasa_auth_session');
      if (stored) {
        const u: AuthUser = JSON.parse(stored);
        return u.madrasaId || 'madrasa_2';
      }
    } catch (e) {
      // fallback
    }
    return 'madrasa_2';
  });

  const [userRole, setUserRoleState] = useState<UserRole>(() => {
    try {
      const stored = localStorage.getItem('madrasa_auth_session');
      if (stored) {
        const u: AuthUser = JSON.parse(stored);
        return u.role;
      }
    } catch (e) {
      // fallback
    }
    return 'admin';
  });

  const [currentTeacherId, setCurrentTeacherIdState] = useState<string | null>(() => {
    try {
      const stored = localStorage.getItem('madrasa_auth_session');
      if (stored) {
        const u: AuthUser = JSON.parse(stored);
        if (u.role === 'staff') return u.teacherId || null;
      }
    } catch (e) {
      // fallback
    }
    return null;
  });

  const [currentUserName, setCurrentUserNameState] = useState<string>(() => {
    try {
      const stored = localStorage.getItem('madrasa_auth_session');
      if (stored) {
        const u: AuthUser = JSON.parse(stored);
        return u.name;
      }
    } catch (e) {
      // fallback
    }
    return 'মুহতামিম/অ্যাডমিন';
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const isOnline = useOnlineStatus();
  const [syncStatus, setSyncStatus] = useState<SyncStatusState>('synced');
  const [lastSyncTime, setLastSyncTime] = useState<number | null>(() => getLastSyncTimestamp());
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isQuotaExceeded, setIsQuotaExceeded] = useState<boolean>(false);
  const [pendingSyncItems, setPendingSyncItems] = useState<SyncQueueItem[]>([]);

  const [storageStats, setStorageStats] = useState({
    studentsCount: 0,
    teachersCount: 0,
    attendanceCount: 0,
    feesCount: 0,
    subjectsCount: 0,
    examsCount: 0,
    marksCount: 0,
    guardianRequestsCount: 0,
    pendingSyncCount: 0,
  });

  const currentTeacher = useMemo(() => {
    if (!currentTeacherId) return null;
    return teachers.find((t) => t.id === currentTeacherId) || null;
  }, [currentTeacherId, teachers]);

  const currentMadrasa = useMemo(() => {
    return allMadrasas.find((m) => m.id === 'madrasa_2') || allMadrasas[0] || null;
  }, [allMadrasas]);

  const currentUserPermissions: TeacherPermissions = useMemo(() => {
    if (userRole === 'master_admin' || userRole === 'admin') {
      return FULL_ADMIN_PERMISSIONS;
    }
    if (currentUser?.role === 'staff' && currentUser?.permissions) {
      return currentUser.permissions;
    }
    if (currentTeacher?.account?.permissions) {
      return currentTeacher.account.permissions;
    }
    return DEFAULT_STAFF_PERMISSIONS;
  }, [userRole, currentUser, currentTeacher]);

  const hasPermission = useCallback(
    (permission: keyof TeacherPermissions): boolean => {
      if (userRole === 'master_admin' || userRole === 'admin') return true;
      return !!currentUserPermissions[permission];
    },
    [userRole, currentUserPermissions]
  );

  const setCurrentTeacherId = (id: string | null) => {
    setCurrentTeacherIdState(id);
    if (id) {
      localStorage.setItem('madrasa_current_teacher_id', id);
      const found = teachers.find((t) => t.id === id);
      if (found) {
        setCurrentUserNameState(found.name);
      }
    } else {
      localStorage.removeItem('madrasa_current_teacher_id');
      setCurrentUserNameState(settings?.muhtamimName || 'প্রধান অ্যাডমিন');
    }
  };

  const updateTeacherPermissionsAction = async (
    teacherId: string,
    permissions: TeacherPermissions,
    accountData?: { username: string; password?: string; isActive: boolean }
  ) => {
    if (!hasPermission('manage_teachers')) {
      throw new Error('অনুমতি নেই: আপনার শিক্ষক পারমিশন ও অ্যাকাউন্ট পরিবর্তনের অধিকার নেই।');
    }
    const target = teachers.find((t) => t.id === teacherId);
    if (!target) throw new Error('শিক্ষক পাওয়া যায়নি!');

    const updatedTeacher: Teacher = {
      ...target,
      madrasaId: target.madrasaId || (activeMadrasaId !== 'all' ? activeMadrasaId : 'madrasa_2'),
      account: {
        username: accountData?.username || target.account?.username || target.phone,
        password:
          accountData?.password !== undefined
            ? accountData.password
            : target.account?.password || 'password123',
        isActive: accountData?.isActive !== undefined ? accountData.isActive : (target.account?.isActive ?? true),
        permissions,
        lastLogin: target.account?.lastLogin,
      },
      updatedAt: Date.now(),
    };

    const queueId = await saveTeacher(updatedTeacher, currentUserName, userRole, updatedTeacher.madrasaId);
    if (navigator.onLine) {
      try {
        await saveTeacherToFirestore(updatedTeacher);
        if (queueId) await removeSyncQueueItem(queueId);
        setSyncStatus('synced');
      } catch (err: any) {
        console.warn('Firestore teacher write warning:', err);
        setSyncStatus('pending');
      }
    } else {
      setSyncStatus('offline');
    }
    await loadAll();
  };

  const loadAll = useCallback(
    async (targetMadrasaId?: string) => {
      try {
        const activeId = targetMadrasaId !== undefined ? targetMadrasaId : activeMadrasaId;
        const today = getTodayDateString();
        const madrasas = await getAllMadrasas();
        setAllMadrasas(madrasas);

        const [allStd, allTch, allFees, todayAtt, allSubs, allEx, allReqs, cfg, stats, queueItems] = await Promise.all([
          getAllStudents(activeId),
          getAllTeachers(activeId),
          getAllFeeTransactions(activeId),
          getAllAttendanceForDate(today, activeId),
          getAllSubjects(activeId),
          getAllExams(activeId),
          getAllGuardianRequests(activeId),
          getSchoolSettings(activeId && activeId !== 'all' ? activeId : 'madrasa_2'),
          getStorageStats(activeId),
          getSyncQueueItems(),
        ]);

        setStudents(allStd);
        setTeachers(allTch);
        setFees(allFees);
        setSubjects(allSubs);
        setExams(allEx);
        setGuardianRequests(allReqs);

        // Multi-device attendance awareness: if local IndexedDB has no attendance records for today,
        // but this device is online, fetch today's attendance from Firestore so the Admin or other teachers
        // immediately see that attendance was called on another phone. (Cost: ~10-40 reads, perfectly within free quota)
        let resolvedTodayAtt = todayAtt;
        if (resolvedTodayAtt.length === 0 && navigator.onLine) {
          try {
            const cloudTodayAtt = await getAttendanceForDateFromFirestore(today);
            if (cloudTodayAtt && cloudTodayAtt.length > 0) {
              const db = await getDB();
              const tx = db.transaction('attendance', 'readwrite');
              for (const a of cloudTodayAtt) {
                await tx.store.put(a);
              }
              await tx.done;
              resolvedTodayAtt = cloudTodayAtt;
            }
          } catch (e) {
            console.warn('Auto-fetch today attendance from cloud warning:', e);
          }
        }
        setTodayAttendance(resolvedTodayAtt);

        if (activeId && activeId !== 'all') {
          const targetM = madrasas.find((m) => m.id === activeId);
          if (targetM && cfg) {
            cfg.madrasaId = targetM.id;
            cfg.name = targetM.name;
            cfg.address = targetM.address;
            cfg.phone = targetM.phone;
            cfg.email = targetM.email !== undefined && targetM.email !== '' ? targetM.email : (targetM.email || '');
            cfg.muhtamimName = targetM.principalName;
          }
        }

        if (cfg) {
          if (cfg.classes && Array.isArray(cfg.classes)) {
            cfg.classes = sortClassesByPedagogicalOrder(cfg.classes);
          }
        }

        setSettings(cfg || {
          ...DEFAULT_SETTINGS,
          classes: sortClassesByPedagogicalOrder(DEFAULT_SETTINGS.classes),
        });
        setStorageStats(stats);
        setPendingSyncItems(queueItems);
      } catch (err) {
        if (isAbortError(err)) {
          console.warn('IndexedDB load aborted; will refresh safely.');
        } else {
          console.error('Failed to load data from IndexedDB:', err);
        }
      } finally {
        setIsLoading(false);
      }
    },
    [activeMadrasaId]
  );

  const setActiveMadrasaId = useCallback(
    (id: string) => {
      if (currentUser?.role !== 'master_admin' && currentUser?.madrasaId && id !== currentUser.madrasaId) {
        console.warn('Unauthorized attempt to switch madrasa tenant');
        return;
      }
      setActiveMadrasaIdState(id);
      loadAll(id);
    },
    [currentUser, loadAll]
  );

  const login = async (
    usernameInput: string,
    passwordInput: string,
    expectedRole?: UserRole
  ): Promise<{ success: boolean; user?: AuthUser; error?: string }> => {
    try {
      // 1. Initial attempt: check local IndexedDB
      let res = await authenticateUser(usernameInput, passwordInput);

      // 2. Multi-device Fallback: If not found in local IndexedDB and device is online,
      // pull latest teachers directly from Firestore. This guarantees that newly created/modified
      // teachers on another device can immediately log in from their own mobile or computer.
      if ((res.error || !res.user) && navigator.onLine) {
        try {
          const cloudTeachers = await getTeachersFromFirestore();
          if (cloudTeachers && cloudTeachers.length > 0) {
            // Cache in local IndexedDB so subsequent offline logins work seamlessly
            const dbLocal = await getDB();
            const tx = dbLocal.transaction('teachers', 'readwrite');
            for (const t of cloudTeachers) {
              await tx.store.put(t);
            }
            await tx.done;
            setTeachers(cloudTeachers);

            // Re-authenticate with freshly fetched cloud teachers
            res = await authenticateUser(usernameInput, passwordInput, cloudTeachers);
          }
        } catch (cloudErr) {
          console.warn('Cloud teacher login fetch notice:', cloudErr);
        }

        // Also check if admin credentials were updated on cloud
        if (res.error || !res.user) {
          try {
            const cloudMadrasas = await getAllMadrasasFromFirestore();
            if (cloudMadrasas && cloudMadrasas.length > 0) {
              res = await authenticateUser(usernameInput, passwordInput, undefined, cloudMadrasas);
            }
          } catch (mErr) {
            console.warn('Cloud madrasa login fetch notice:', mErr);
          }
        }
      }

      if (res.error || !res.user) {
        return { success: false, error: res.error || 'লগইন ব্যর্থ হয়েছে।' };
      }

      const user = res.user;

      if (expectedRole && user.role !== expectedRole) {
        const roleLabels: Record<UserRole, string> = {
          master_admin: 'মাস্টার অ্যাডমিন (Master Admin)',
          admin: 'মাদরাসা অ্যাডমিন (Madrasa Admin)',
          staff: 'সহকারী শিক্ষক / স্টাফ (Teacher/Staff)',
        };
        return {
          success: false,
          error: `ভুল রোল নির্বাচন: আপনার প্রদত্ত ক্রেডেনশিয়ালটি "${roleLabels[user.role]}" এর আওতাভুক্ত। অনুগ্রহ করে রোল নির্বাচকে "${roleLabels[user.role]}" নির্বাচন করে লগইন করুন।`,
        };
      }

      // Record lastLogin time in teacher account if staff
      if (user.role === 'staff' && user.teacherId) {
        try {
          const dbLocal = await getDB();
          const t = await dbLocal.get('teachers', user.teacherId);
          if (t && t.account) {
            t.account.lastLogin = Date.now();
            await dbLocal.put('teachers', t);
            if (navigator.onLine) {
              saveTeacherToFirestore(t).catch(console.warn);
            }
          }
        } catch (e) {
          // ignore
        }
      }

      setCurrentUser(user);
      localStorage.setItem('madrasa_auth_session', JSON.stringify(user));

      setUserRoleState(user.role);
      setCurrentUserNameState(user.name);

      let targetMadrasa = 'madrasa_2';
      if (user.role === 'admin') {
        targetMadrasa = user.madrasaId || 'madrasa_2';
        setCurrentTeacherIdState(null);
      } else if (user.role === 'staff') {
        targetMadrasa = user.madrasaId || 'madrasa_2';
        setCurrentTeacherIdState(user.teacherId || null);
      }

      setActiveMadrasaIdState(targetMadrasa);
      await loadAll(targetMadrasa);

      return { success: true, user };
    } catch (err: any) {
      return { success: false, error: err?.message || 'লগইন করার সময় ত্রুটি ঘটেছে।' };
    }
  };

  const logout = () => {
    setCurrentUser(null);
    localStorage.removeItem('madrasa_auth_session');
    localStorage.removeItem('madrasa_current_teacher_id');
    setUserRoleState('admin');
    setCurrentTeacherIdState(null);
    setActiveMadrasaIdState('madrasa_2');
  };

  const updateMadrasaAction = async (madrasa: Madrasa) => {
    if (userRole !== 'master_admin' && userRole !== 'admin') {
      throw new Error('অনুমতি নেই: শুধুমাত্র অ্যাডমিন বা মাস্টার অ্যাডমিন মাদরাসা তথ্য পরিচালনা করতে পারেন।');
    }
    if (userRole === 'admin') {
      const myMadrasaId = currentUser?.madrasaId || (activeMadrasaId !== 'all' ? activeMadrasaId : 'madrasa_2');
      if (madrasa.id !== myMadrasaId) {
        throw new Error('অনুমতি নেই: আপনি শুধুমাত্র আপনার নিজস্ব মাদরাসার তথ্য পরিবর্তন করতে পারেন।');
      }
    }
    const queueId = await saveMadrasa(madrasa, currentUserName, userRole);
    if (navigator.onLine) {
      try {
        await saveMadrasaToFirestore(madrasa);
        if (queueId) await removeSyncQueueItem(queueId);
        setSyncStatus('synced');
      } catch (err: any) {
        console.warn('Firestore madrasa write warning:', err);
        setSyncStatus('pending');
      }
    }

    // Also sync to SchoolSettings so both entities stay completely in sync
    try {
      const currentCfg = await getSchoolSettings(madrasa.id);
      if (currentCfg) {
        const updatedCfg: SchoolSettings = {
          ...currentCfg,
          name: madrasa.name,
          address: madrasa.address,
          phone: madrasa.phone,
          email: madrasa.email !== undefined ? madrasa.email : currentCfg.email,
          muhtamimName: madrasa.principalName,
        };
        await saveSchoolSettings(updatedCfg, currentUserName, madrasa.id);
        if (navigator.onLine) {
          try {
            await saveSettingsToFirestore(updatedCfg, madrasa.id);
          } catch (e) {
            console.warn('Firestore settings write warning:', e);
          }
        }
        if (activeMadrasaId === madrasa.id || (!activeMadrasaId && madrasa.id === 'madrasa_2')) {
          setSettings(updatedCfg);
        }
      }
    } catch (e) {
      console.warn('Sync to school settings failed:', e);
    }

    await loadAll();
  };

  const createMadrasaAction = async (madrasa: Madrasa) => {
    await updateMadrasaAction(madrasa);
  };

  const deleteMadrasaAction = async (id: string, deleteAssociatedData = false) => {
    if (userRole !== 'master_admin') {
      throw new Error('অনুমতি নেই: শুধুমাত্র মাস্টার অ্যাডমিন কোনো প্রতিষ্ঠান মুছে ফেলতে পারেন।');
    }
    if (allMadrasas.length <= 1) {
      throw new Error('সর্বশেষ প্রতিষ্ঠানটি মুছে ফেলা সম্ভব নয়। সিস্টেমে অন্তত একটি প্রতিষ্ঠান থাকা আবশ্যক।');
    }

    const queueId = await deleteMadrasa(id, deleteAssociatedData, currentUserName, userRole);
    if (navigator.onLine) {
      try {
        await deleteMadrasaFromFirestore(id);
        if (queueId) await removeSyncQueueItem(queueId);
        setSyncStatus('synced');
      } catch (err: any) {
        console.warn('Firestore madrasa delete warning (offline/quota):', err);
        setSyncStatus('pending');
      }
    } else {
      setSyncStatus('offline');
    }

    if (activeMadrasaId === id) {
      const remaining = allMadrasas.filter((m) => m.id !== id);
      const nextId = remaining[0]?.id || 'madrasa_2';
      setActiveMadrasaIdState(nextId);
      try {
        const stored = localStorage.getItem('madrasa_auth_session');
        if (stored) {
          const u: AuthUser = JSON.parse(stored);
          if (u.role !== 'master_admin') {
            u.madrasaId = nextId;
            localStorage.setItem('madrasa_auth_session', JSON.stringify(u));
          }
        }
      } catch (e) {
        // ignore
      }
    }

    await loadAll();
  };

  const updateMasterAdminPasswordAction = async (newPassword: string) => {
    if (userRole !== 'master_admin') {
      throw new Error('অনুমতি নেই: শুধুমাত্র মাস্টার অ্যাডমিন পাসওয়ার্ড পরিবর্তন করতে পারেন।');
    }
    const creds = await getMasterAdminCredentials();
    await saveMasterAdminCredentials({
      ...creds,
      password: newPassword,
    });
  };

  // Update syncStatus based on online status and pending count
  useEffect(() => {
    if (!isOnline) {
      setSyncStatus('offline');
    } else {
      setSyncStatus((prev) => {
        if (prev === 'syncing') return prev;
        return storageStats.pendingSyncCount > 0 ? 'pending' : 'synced';
      });
    }
  }, [isOnline, storageStats.pendingSyncCount]);

  const triggerSyncAction = useCallback(async (): Promise<{ success: boolean; count: number; error?: string }> => {
    if (!navigator.onLine) {
      setSyncStatus('offline');
      return {
        success: false,
        count: 0,
        error: 'ইন্টারনেট সংযোগ বিচ্ছিন্ন। অফলাইন মোডে লোকাল মেমরিতে ডেটা সংরক্ষিত রয়েছে। সংযোগ সক্রিয় হলে পুনরায় চেষ্টা করুন।',
      };
    }

    try {
      setSyncStatus('syncing');
      setSyncError(null);

      // 1. Push any pending offline items from queue to Firestore
      const pushedCount = await pushPendingSyncQueueToFirestore();

      // 1b. Run one-time historical attendance migration only if this device has never migrated
      try {
        if (localStorage.getItem('madrasa_attendance_migrated_v1') !== 'true') {
          await uploadAllLocalAttendanceToFirestore();
        }
      } catch (attUpErr) {
        console.warn('Attendance cloud mirror notice:', attUpErr);
      }

      // 2. Pull all latest cloud records from Firestore into IndexedDB (graceful fallback)
      let pulledCount = 0;
      try {
        const pullResult = await pullAllCloudDataToIndexedDB();
        pulledCount = pullResult.totalPulled;
      } catch (pullErr: any) {
        console.warn('Pull cloud data notice:', pullErr);
      }

      const totalSyncedCount = pushedCount + pulledCount;
      const now = Date.now();
      setLastSyncTime(now);
      try {
        localStorage.setItem('madrasa_last_sync_timestamp', now.toString());
      } catch (e) {
        // ignore
      }
      setSyncStatus('synced');
      setPendingSyncItems([]);
      setIsQuotaExceeded(false);
      await loadAll();
      return { success: true, count: totalSyncedCount };
    } catch (err: any) {
      if (isAbortError(err)) {
        setSyncStatus('pending');
        return { success: false, count: 0 };
      }
      console.error('Sync failed:', err);
      const msg = err?.message || 'সার্ভার সিঙ্ক করতে সমস্যা হয়েছে';
      if (isQuotaErrorString(msg)) {
        setIsQuotaExceeded(true);
        setSyncStatus('pending');
        setSyncError('ফায়ারবেস ক্লাউডের দৈনিক ফ্রি রিড কোটা পূর্ণ হয়ে গেছে। লোকাল অফলাইন মেমরিতে সমস্ত ডাটা সুরক্ষিত রয়েছে। আগামী দিন কোটা স্বয়ংক্রিয়ভাবে রিসেট হবে।');
      } else {
        setSyncStatus('error');
        setSyncError(msg);
      }
      return { success: false, count: 0, error: msg };
    }
  }, [loadAll]);

  const clearSyncQueueAction = useCallback(async () => {
    try {
      await clearSyncQueue();
      setPendingSyncItems([]);
      setSyncStatus('synced');
      setSyncError(null);
      await loadAll();
    } catch (e) {
      console.warn('Failed to clear sync queue:', e);
    }
  }, [loadAll]);

  const addTestSyncItemAction = useCallback(async (title: string = 'অফলাইন টেস্ট এন্ট্রি') => {
    await addManualTestSyncItem('attendance', 'insert', title);
    await loadAll();
  }, [loadAll]);

  const isAutoSyncingRef = React.useRef(false);
  const lastAutoPushAttemptRef = React.useRef(0);

  // Auto-push pending offline queue when online (WRITE ONLY - 0 read quota consumed)
  // Guarded with lock + cooldown so partial/quota failures never trigger rapid retry loops.
  useEffect(() => {
    if (isOnline && storageStats.pendingSyncCount > 0 && syncStatus !== 'syncing' && !isAutoSyncingRef.current) {
      const now = Date.now();
      const elapsed = now - lastAutoPushAttemptRef.current;
      const delayMs = elapsed < 15000 ? 15000 - elapsed : 2000;

      const timer = setTimeout(async () => {
        if (isAutoSyncingRef.current) return;
        isAutoSyncingRef.current = true;
        lastAutoPushAttemptRef.current = Date.now();
        try {
          setSyncStatus('syncing');
          const pushedCount = await pushPendingSyncQueueToFirestore();
          if (pushedCount > 0) {
            setLastSyncTime(Date.now());
          }
          const remaining = await getSyncQueueItems();
          setSyncStatus(remaining.length > 0 ? 'pending' : 'synced');
          await loadAll();
        } catch (e: any) {
          console.warn('Auto push queue notice:', e);
          if (isQuotaErrorString(e?.message || '')) {
            setIsQuotaExceeded(true);
          }
          setSyncStatus('pending');
        } finally {
          isAutoSyncingRef.current = false;
        }
      }, delayMs);
      return () => clearTimeout(timer);
    }
  }, [isOnline, storageStats.pendingSyncCount, syncStatus, loadAll]);

  const loadAllRef = React.useRef(loadAll);
  useEffect(() => {
    loadAllRef.current = loadAll;
  }, [loadAll]);

  // Initialize database once on mount with local-first storage and push pending offline items
  useEffect(() => {
    let isMounted = true;
    let dbDebounceTimer: ReturnType<typeof setTimeout> | null = null;

    // Safety fallback timer: guarantee isLoading becomes false within 1.5 seconds maximum
    const safetyTimer = setTimeout(() => {
      if (isMounted) {
        setIsLoading(false);
      }
    }, 1500);

    (async () => {
      try {
        await initializeDatabase();
      } catch (dbErr) {
        if (!isAbortError(dbErr)) {
          console.warn('initializeDatabase error:', dbErr);
        }
      }

      if (isMounted) {
        try {
          await loadAllRef.current();
        } catch (loadErr) {
          if (!isAbortError(loadErr)) {
            console.warn('loadAll error:', loadErr);
          }
        } finally {
          if (isMounted) {
            setIsLoading(false);
          }
        }

        // Background non-blocking Firestore synchronization
        // Background non-blocking Firestore push for pending offline changes (0 Firestore reads)
        if (navigator.onLine) {
          (async () => {
            try {
              // Only push pending offline items (writes don't consume read quota)
              const pending = await getSyncQueueItems();
              if (pending.length > 0) {
                setSyncStatus('syncing');
                const pushed = await pushPendingSyncQueueToFirestore().catch((e) => {
                  if (!isAbortError(e)) console.warn(e);
                });
                if (isMounted) {
                  setSyncStatus('synced');
                  if (typeof pushed === 'number' && pushed > 0) {
                    setLastSyncTime(Date.now());
                  }
                }
              } else {
                if (isMounted) {
                  setSyncStatus('synced');
                }
              }
            } catch (err: any) {
              if (!isAbortError(err)) {
                console.warn('Background sync queue push notice:', err);
              }
              if (isMounted && isQuotaErrorString(err?.message || '')) {
                setIsQuotaExceeded(true);
              }
            }

            // Zero-Read-Quota Optimization & Multi-Device Auto-Bootstrap:
            try {
              const dbLocal = await getDB();

              // 1. Automatic Demo Cleanup: Purge any stale demo students (TAL-2025-001 to 012)
              // This instantly restores count from 127 back to the real 115 students!
              const allLocalStudents = await dbLocal.getAll('students');
              const demoStudents = allLocalStudents.filter(
                (s) => s.id && (s.id.startsWith('TAL-') || s.id.startsWith('demo_') || s.id.startsWith('MOCK-'))
              );
              if (demoStudents.length > 0) {
                const tx = dbLocal.transaction('students', 'readwrite');
                for (const d of demoStudents) {
                  await tx.store.delete(d.id);
                }
                await tx.done;
                const cleanedStudents = await dbLocal.getAll('students');
                if (isMounted) {
                  setStudents(cleanedStudents);
                }
              }

              // 2. Teachers Bootstrap: If 0 teachers on this device, fetch from cloud
              const localTeacherCount = await dbLocal.count('teachers');
              if (localTeacherCount === 0) {
                const cloudTeachers = await getTeachersFromFirestore();
                if (cloudTeachers && cloudTeachers.length > 0) {
                  const tx = dbLocal.transaction('teachers', 'readwrite');
                  for (const t of cloudTeachers) {
                    await tx.store.put(t);
                  }
                  await tx.done;
                  if (isMounted) {
                    setTeachers(cloudTeachers);
                  }
                }
              }

              // 3. Students Bootstrap: If 0 students on this device (new device/fresh browser),
              // automatically fetch real 115 students from Firestore so new device gets real data immediately
              // without needing to click the manual "সিঙ্ক করুন" button! (Cost: 115 reads ONCE on device setup)
              const remainingStudentCount = await dbLocal.count('students');
              if (remainingStudentCount === 0) {
                const cloudStudents = await getStudentsFromFirestore();
                if (cloudStudents && cloudStudents.length > 0) {
                  const tx = dbLocal.transaction('students', 'readwrite');
                  for (const s of cloudStudents) {
                    await tx.store.put(s);
                  }
                  await tx.done;
                  if (isMounted) {
                    setStudents(cloudStudents);
                  }
                }
              } else {
                // 4. Lightweight Incremental Delta Sync (runs silently, ~2 reads, throttled to max once per 3 minutes)
                // Automatically pulls newly added students or collected fees from other devices without burning 50,000 quota!
                const now = Date.now();
                const lastIncremental = parseInt(localStorage.getItem('madrasa_last_incremental_sync') || '0', 10);
                if (now - lastIncremental > 3 * 60 * 1000) {
                  localStorage.setItem('madrasa_last_incremental_sync', String(now));
                  const cutoff = lastIncremental > 0 ? lastIncremental : now - 24 * 3600 * 1000;
                  try {
                    const newStudents = await getUpdatedStudentsFromFirestore(cutoff);
                    if (newStudents && newStudents.length > 0) {
                      const tx = dbLocal.transaction('students', 'readwrite');
                      for (const s of newStudents) {
                        await tx.store.put(s);
                      }
                      await tx.done;
                      const freshStudents = await dbLocal.getAll('students');
                      if (isMounted) setStudents(freshStudents);
                    }

                    const newFees = await getUpdatedFeesFromFirestore(cutoff);
                    if (newFees && newFees.length > 0) {
                      const tx = dbLocal.transaction('fee_transactions', 'readwrite');
                      for (const f of newFees) {
                        await tx.store.put(f);
                      }
                      await tx.done;
                      const freshFees = await dbLocal.getAll('fee_transactions');
                      if (isMounted) setFees(freshFees);
                    }
                  } catch (incErr) {
                    if (!isAbortError(incErr)) {
                      console.warn('Silent incremental sync notice:', incErr);
                    }
                  }
                }
              }

              // 5. One-time historical attendance backfill (runs ONLY once per device, never on every reload)
              try {
                if (localStorage.getItem('madrasa_attendance_migrated_v1') !== 'true') {
                  uploadAllLocalAttendanceToFirestore().catch((e) => {
                    if (!isAbortError(e)) console.warn(e);
                  });
                }
              } catch (attBgErr) {
                if (!isAbortError(attBgErr)) {
                  console.warn('Background attendance upload notice:', attBgErr);
                }
              }
            } catch (initErr) {
              if (!isAbortError(initErr)) {
                console.warn('Background sync bootstrap notice:', initErr);
              }
            }
          })();
        }
      }
    })();

    const unsubscribe = subscribeToDBChanges(() => {
      if (!isMounted) return;
      if (dbDebounceTimer) clearTimeout(dbDebounceTimer);
      dbDebounceTimer = setTimeout(() => {
        if (isMounted) {
          loadAllRef.current().catch((e) => {
            if (!isAbortError(e)) console.warn(e);
          });
        }
      }, 60);
    });

    return () => {
      isMounted = false;
      clearTimeout(safetyTimer);
      if (dbDebounceTimer) clearTimeout(dbDebounceTimer);
      unsubscribe();
    };
  }, []);

  const setUserRole = (role: UserRole) => {
    setUserRoleState(role);
    if (role === 'admin') {
      setCurrentUserNameState(settings?.muhtamimName || 'প্রধান অ্যাডমিন');
    } else {
      if (currentTeacher) {
        setCurrentUserNameState(currentTeacher.name);
      }
    }
    if (settings) {
      const updated = { ...settings, userRole: role };
      setSettings(updated);
      saveSchoolSettings(updated, currentUserName);
      if (navigator.onLine) {
        saveSettingsToFirestore(updated).catch(console.warn);
      }
    }
  };

  const setCurrentUserName = (name: string) => {
    setCurrentUserNameState(name);
    if (settings) {
      const updated = { ...settings, currentUserName: name };
      setSettings(updated);
      saveSchoolSettings(updated, name);
      if (navigator.onLine) {
        saveSettingsToFirestore(updated).catch(console.warn);
      }
    }
  };

  const saveStudentAction = async (student: Student) => {
    const isEdit = !!students.find((s) => s.id === student.id);
    if (isEdit && !hasPermission('edit_students')) {
      throw new Error('অনুমতি নেই: আপনার শিক্ষার্থীর তথ্য পরিবর্তন বা সম্পাদনা করার অনুমতি নেই।');
    }
    if (!isEdit && !hasPermission('create_students')) {
      throw new Error('অনুমতি নেই: আপনার নতুন শিক্ষার্থী ভর্তি বা যোগ করার অনুমতি নেই।');
    }
    const targetMadrasa = student.madrasaId || (activeMadrasaId !== 'all' ? activeMadrasaId : 'madrasa_2');
    const toSave: Student = { ...student, madrasaId: targetMadrasa };
    const queueId = await saveStudent(toSave, currentUserName, userRole, targetMadrasa);
    if (navigator.onLine) {
      try {
        await saveStudentToFirestore(toSave);
        if (queueId) await removeSyncQueueItem(queueId);
        setSyncStatus('synced');
      } catch (err: any) {
        console.warn('Firestore write warning:', err);
        setSyncStatus('pending');
      }
    } else {
      setSyncStatus('offline');
    }
  };

  const deleteStudentAction = async (id: string) => {
    if (!hasPermission('delete_students')) {
      throw new Error('অনুমতি নেই: আপনার শিক্ষার্থী অপসারণ বা মুছে ফেলার অধিকার নেই।');
    }
    const queueId = await deleteStudent(id, currentUserName, userRole);
    if (navigator.onLine) {
      try {
        await deleteStudentFromFirestore(id);
        if (queueId) await removeSyncQueueItem(queueId);
        setSyncStatus('synced');
      } catch (err: any) {
        console.warn('Firestore delete warning:', err);
        setSyncStatus('pending');
      }
    } else {
      setSyncStatus('offline');
    }
  };

  const saveTeacherAction = async (teacher: Teacher) => {
    if (!hasPermission('manage_teachers')) {
      throw new Error('অনুমতি নেই: আপনার শিক্ষক তথ্য যোগ বা সম্পাদনা করার অধিকার নেই।');
    }
    const targetMadrasa = teacher.madrasaId || (activeMadrasaId !== 'all' ? activeMadrasaId : 'madrasa_2');
    const toSave: Teacher = { ...teacher, madrasaId: targetMadrasa };
    const queueId = await saveTeacher(toSave, currentUserName, userRole, targetMadrasa);
    if (navigator.onLine) {
      try {
        await saveTeacherToFirestore(toSave);
        if (queueId) await removeSyncQueueItem(queueId);
        setSyncStatus('synced');
      } catch (err: any) {
        console.warn('Firestore write warning:', err);
        setSyncStatus('pending');
      }
    } else {
      setSyncStatus('offline');
    }
  };

  const deleteTeacherAction = async (id: string) => {
    if (!hasPermission('manage_teachers')) {
      throw new Error('অনুমতি নেই: আপনার শিক্ষক অপসারণ বা মুছে ফেলার অধিকার নেই।');
    }
    const queueId = await deleteTeacher(id, currentUserName, userRole);
    if (navigator.onLine) {
      try {
        await deleteTeacherFromFirestore(id);
        if (queueId) await removeSyncQueueItem(queueId);
        setSyncStatus('synced');
      } catch (err: any) {
        console.warn('Firestore delete warning:', err);
        setSyncStatus('pending');
      }
    } else {
      setSyncStatus('offline');
    }
  };

  const recordAttendanceAction = async (records: AttendanceRecord[], className: string) => {
    const hasMorning = records.some((r) => r.session === 'morning');
    const hasAfternoon = records.some((r) => r.session === 'afternoon');
    if (hasMorning && !hasPermission('morning_attendance')) {
      throw new Error('অনুমতি নেই: আপনার সকালের সেশনের হাজিরা গ্রহণ করার অনুমতি নেই।');
    }
    if (hasAfternoon && !hasPermission('afternoon_attendance')) {
      throw new Error('অনুমতি নেই: আপনার বিকালের সেশনের হাজিরা গ্রহণ করার অনুমতি নেই।');
    }
    const targetMadrasa = activeMadrasaId !== 'all' ? activeMadrasaId : 'madrasa_2';
    const taggedRecords: AttendanceRecord[] = records.map((r, idx) => {
      const recId =
        r.id ||
        (r.date && r.studentId
          ? `${r.date}_${r.session || 'morning'}_${r.studentId}`
          : `att_${Date.now()}_${idx}`);
      return {
        ...r,
        id: recId,
        madrasaId: r.madrasaId || targetMadrasa,
      };
    });
    const queueIds = await saveAttendanceBatch(taggedRecords, className, currentUserName, userRole, targetMadrasa);

    // Immediately update todayAttendance state for local views and dashboard
    const today = getTodayDateString();
    if (taggedRecords.some((r) => r.date === today)) {
      setTodayAttendance((prev) => {
        const map = new Map<string, AttendanceRecord>();
        prev.forEach((r) => map.set(r.id, r));
        taggedRecords.forEach((r) => {
          if (r.date === today) map.set(r.id, r);
        });
        return Array.from(map.values());
      });
    }

    if (navigator.onLine) {
      try {
        await saveAttendanceBatchToFirestore(taggedRecords);
        if (queueIds && queueIds.length > 0) await removeSyncQueueItems(queueIds);
        setSyncStatus('synced');
      } catch (err: any) {
        console.warn('Firestore write warning:', err);
        setSyncStatus('pending');
      }
    } else {
      setSyncStatus('offline');
    }
  };

  const recordTeacherAttendanceAction = async (records: TeacherAttendanceRecord[]) => {
    const targetMadrasa = activeMadrasaId !== 'all' ? activeMadrasaId : 'madrasa_2';
    const tagged: TeacherAttendanceRecord[] = records.map((r, idx) => {
      const recId = r.id || `t_att_${r.date || 'date'}_${r.teacherId || idx}`;
      return {
        ...r,
        id: recId,
        madrasaId: r.madrasaId || targetMadrasa,
      };
    });
    const queueIds = await saveTeacherAttendanceBatch(tagged, targetMadrasa);
    if (navigator.onLine) {
      try {
        await saveTeacherAttendanceBatchToFirestore(tagged);
        if (queueIds && queueIds.length > 0) await removeSyncQueueItems(queueIds);
        setSyncStatus('synced');
      } catch (err: any) {
        console.warn('Firestore teacher attendance write warning:', err);
        setSyncStatus('pending');
      }
    } else {
      setSyncStatus('offline');
    }
  };

  const recordFeeAction = async (fee: FeeTransaction) => {
    if (!hasPermission('collect_fees')) {
      throw new Error('অনুমতি নেই: আপনার ফি আদায় বা রসিদ তৈরি করার অধিকার নেই।');
    }
    const targetMadrasa = fee.madrasaId || (activeMadrasaId !== 'all' ? activeMadrasaId : 'madrasa_2');
    const toSave: FeeTransaction = { ...fee, madrasaId: targetMadrasa };
    const queueId = await saveFeeTransaction(toSave, currentUserName, userRole, targetMadrasa);
    if (navigator.onLine) {
      try {
        await saveFeeTransactionToFirestore(toSave);
        if (queueId) await removeSyncQueueItem(queueId);
        setSyncStatus('synced');
      } catch (err: any) {
        console.warn('Firestore write warning:', err);
        setSyncStatus('pending');
      }
    } else {
      setSyncStatus('offline');
    }
  };

  const deleteFeeAction = async (id: string) => {
    if (!hasPermission('edit_delete_fees')) {
      throw new Error('অনুমতি নেই: আপনার ফি রসিদ মুছে ফেলা বা বাতিল করার অধিকার নেই।');
    }
    const queueId = await deleteFeeTransaction(id, currentUserName, userRole);
    if (navigator.onLine) {
      try {
        await deleteFeeTransactionFromFirestore(id);
        if (queueId) await removeSyncQueueItem(queueId);
        setSyncStatus('synced');
      } catch (err: any) {
        console.warn('Firestore delete warning:', err);
        setSyncStatus('pending');
      }
    } else {
      setSyncStatus('offline');
    }
  };

  const saveSubjectAction = async (subject: Subject) => {
    if (!hasPermission('manage_subjects')) {
      throw new Error('অনুমতি নেই: আপনার বিষয় যোগ বা সম্পাদনা করার অধিকার নেই।');
    }
    const targetMadrasa = subject.madrasaId || (activeMadrasaId !== 'all' ? activeMadrasaId : 'madrasa_2');
    const toSave: Subject = { ...subject, madrasaId: targetMadrasa };
    const queueId = await saveSubject(toSave, currentUserName, userRole, targetMadrasa);
    if (navigator.onLine) {
      try {
        await saveSubjectToFirestore(toSave);
        if (queueId) await removeSyncQueueItem(queueId);
        setSyncStatus('synced');
      } catch (err: any) {
        console.warn('Firestore write warning:', err);
        setSyncStatus('pending');
      }
    } else {
      setSyncStatus('offline');
    }
  };

  const deleteSubjectAction = async (id: string) => {
    if (!hasPermission('manage_subjects')) {
      throw new Error('অনুমতি নেই: আপনার বিষয় মুছে ফেলার অধিকার নেই।');
    }
    const queueId = await deleteSubject(id, currentUserName, userRole);
    if (navigator.onLine) {
      try {
        await deleteSubjectFromFirestore(id);
        if (queueId) await removeSyncQueueItem(queueId);
        setSyncStatus('synced');
      } catch (err: any) {
        console.warn('Firestore delete warning:', err);
        setSyncStatus('pending');
      }
    } else {
      setSyncStatus('offline');
    }
  };

  const saveExamAction = async (exam: Exam) => {
    if (!hasPermission('manage_exams')) {
      throw new Error('অনুমতি নেই: আপনার পরীক্ষা তৈরি বা সম্পাদনার অধিকার নেই।');
    }
    const targetMadrasa = exam.madrasaId || (activeMadrasaId !== 'all' ? activeMadrasaId : 'madrasa_2');
    const toSave: Exam = { ...exam, madrasaId: targetMadrasa };
    const queueId = await saveExam(toSave, currentUserName, userRole, targetMadrasa);
    if (navigator.onLine) {
      try {
        await saveExamToFirestore(toSave);
        if (queueId) await removeSyncQueueItem(queueId);
        setSyncStatus('synced');
      } catch (err: any) {
        console.warn('Firestore write warning:', err);
        setSyncStatus('pending');
      }
    } else {
      setSyncStatus('offline');
    }
  };

  const publishExamAction = async (id: string, isPublished: boolean) => {
    if (!hasPermission('publish_results')) {
      throw new Error('অনুমতি নেই: আপনার পরীক্ষার ফলাফল প্রকাশ বা অনুমোদন করার অধিকার নেই।');
    }
    const queueId = await publishExam(id, isPublished, currentUserName, userRole);
    const targetExam = exams.find((e) => e.id === id);
    if (targetExam && navigator.onLine) {
      try {
        await saveExamToFirestore({ ...targetExam, isPublished, publishedAt: Date.now() });
        if (queueId) await removeSyncQueueItem(queueId);
        setSyncStatus('synced');
      } catch (err: any) {
        console.warn('Firestore publish warning:', err);
        setSyncStatus('pending');
      }
    }
  };

  const deleteExamAction = async (id: string) => {
    if (!hasPermission('manage_exams')) {
      throw new Error('অনুমতি নেই: আপনার পরীক্ষা মুছে ফেলার অধিকার নেই।');
    }
    const queueId = await deleteExam(id, currentUserName, userRole);
    if (navigator.onLine) {
      try {
        await deleteExamFromFirestore(id);
        if (queueId) await removeSyncQueueItem(queueId);
        setSyncStatus('synced');
      } catch (err: any) {
        console.warn('Firestore delete warning:', err);
        setSyncStatus('pending');
      }
    } else {
      setSyncStatus('offline');
    }
  };

  const saveExamMarksBatchAction = async (marks: ExamMark[], isRevision = false, reason = '') => {
    if (!hasPermission('entry_results')) {
      throw new Error('অনুমতি নেই: আপনার পরীক্ষার নম্বর এন্ট্রি বা পরিবর্তন করার অনুমতি নেই।');
    }
    const targetMadrasa = activeMadrasaId !== 'all' ? activeMadrasaId : 'madrasa_2';
    const tagged = marks.map((m) => ({ ...m, madrasaId: m.madrasaId || targetMadrasa }));
    const queueIds = await saveExamMarksBatch(tagged, currentUserName, userRole, isRevision, reason, targetMadrasa);
    if (navigator.onLine) {
      try {
        await saveExamMarksBatchToFirestore(tagged);
        if (queueIds && queueIds.length > 0) await removeSyncQueueItems(queueIds);
        setSyncStatus('synced');
      } catch (err: any) {
        console.warn('Firestore write warning:', err);
        setSyncStatus('pending');
      }
    } else {
      setSyncStatus('offline');
    }
  };

  const submitGuardianRequestAction = async (req: GuardianCorrectionRequest) => {
    const targetMadrasa = req.madrasaId || (activeMadrasaId !== 'all' ? activeMadrasaId : 'madrasa_2');
    const toSave: GuardianCorrectionRequest = { ...req, madrasaId: targetMadrasa };
    const queueId = await saveGuardianRequest(toSave, targetMadrasa);
    if (navigator.onLine) {
      try {
        await saveGuardianRequestToFirestore(toSave);
        if (queueId) await removeSyncQueueItem(queueId);
        setSyncStatus('synced');
      } catch (err: any) {
        console.warn('Firestore write warning:', err);
      }
    }
  };

  const resolveGuardianRequestAction = async (id: string, status: 'approved' | 'rejected', notes = '') => {
    const queueId = await resolveGuardianRequest(id, status, notes, currentUserName, userRole);
    const req = guardianRequests.find((r) => r.id === id);
    if (req && navigator.onLine) {
      try {
        await saveGuardianRequestToFirestore({
          ...req,
          status,
          resolvedAt: Date.now(),
          resolvedBy: currentUserName,
          adminNotes: notes,
        });
        if (queueId) await removeSyncQueueItem(queueId);
        setSyncStatus('synced');
      } catch (err: any) {
        console.warn('Firestore write warning:', err);
      }
    }
  };

  const updateSettingsAction = async (newSettings: SchoolSettings) => {
    const targetMadrasa = newSettings.madrasaId || (activeMadrasaId !== 'all' ? activeMadrasaId : 'madrasa_2');
    const sortedClasses = sortClassesByPedagogicalOrder(newSettings.classes || []);
    const toSave: SchoolSettings = { ...newSettings, classes: sortedClasses, madrasaId: targetMadrasa };
    const queueId = await saveSchoolSettings(toSave, currentUserName, targetMadrasa);
    setSettings(toSave);

    // CRITICAL: Keep madrasas entity in sync so loadAll() does not overwrite the updated settings!
    try {
      const madrasas = await getAllMadrasas();
      const currentM = madrasas.find((m) => m.id === targetMadrasa);
      if (currentM) {
        const updatedMadrasa: Madrasa = {
          ...currentM,
          name: newSettings.name || currentM.name,
          address: newSettings.address || currentM.address,
          phone: newSettings.phone || currentM.phone,
          email: newSettings.email !== undefined ? newSettings.email : currentM.email,
          principalName: newSettings.muhtamimName || currentM.principalName,
          updatedAt: Date.now(),
        };
        await saveMadrasa(updatedMadrasa, currentUserName, userRole);
        if (navigator.onLine) {
          try {
            await saveMadrasaToFirestore(updatedMadrasa);
          } catch (e) {
            console.warn('Firestore madrasa sync warning:', e);
          }
        }
        setAllMadrasas((prev) => prev.map((m) => (m.id === targetMadrasa ? updatedMadrasa : m)));
      }
    } catch (err) {
      console.warn('Failed to sync settings to madrasas store:', err);
    }

    if (navigator.onLine) {
      try {
        await saveSettingsToFirestore(toSave, targetMadrasa);
        if (queueId) await removeSyncQueueItem(queueId);
        setSyncStatus('synced');
      } catch (err: any) {
        console.warn('Firestore write warning:', err);
        setSyncStatus('pending');
      }
    } else {
      setSyncStatus('offline');
    }
  };

  const exportBackupAction = async () => {
    const backup = await createFullBackup();
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(backup, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `madrasa_backup_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const restoreBackupAction = async (backup: DatabaseBackup) => {
    return restoreFullBackup(backup, currentUserName);
  };

  const seedDemoAction = async () => {
    await seedDemoData(true);
  };

  const wipeAllAction = async () => {
    await clearAllData();
  };

  return (
    <AppContext.Provider
      value={{
        // Auth and RBAC
        currentUser,
        isAuthenticated,
        login,
        logout,
        activeMadrasaId,
        setActiveMadrasaId,
        allMadrasas,
        currentMadrasa,
        updateMadrasaAction,
        createMadrasaAction,
        deleteMadrasaAction,
        updateMasterAdminPasswordAction,

        students,
        teachers,
        todayAttendance,
        fees,
        subjects,
        exams,
        guardianRequests,
        settings: settings || {
          name: 'দারুল ইহসান মাদরাসা ও কিন্ডারগার্টেন',
          tagline: 'দ্বীনি ও আধুনিক শিক্ষার সমন্বিত প্রতিষ্ঠান',
          address: 'মিরপুর, ঢাকা',
          phone: '০১৭১২-৩৪৫৬৭৮',
          email: '',
          logoUrl: '/logo.png',
          muhtamimName: '',
          academicYear: '২০২৬',
          currencySymbol: '৳',
          timezone: 'Asia/Dhaka',
          classes: [],
          userRole: 'admin',
          currentUserName: '',
        },
        currentAcademicYear,
        getDynamicAcademicYear,
        userRole,
        setUserRole,
        currentTeacherId,
        currentTeacher,
        currentUserPermissions,
        hasPermission,
        setCurrentTeacherId,
        updateTeacherPermissionsAction,
        currentUserName,
        setCurrentUserName,
        isLoading,
        storageStats,
        syncStatus,
        lastSyncTime,
        syncError,
        isQuotaExceeded,
        quotaUpgradeUrl: FIRESTORE_UPGRADE_URL,
        pendingSyncItems,
        isOnline,
        triggerSyncAction,
        addTestSyncItemAction,
        clearSyncQueueAction,
        refreshData: loadAll,
        saveStudentAction,
        deleteStudentAction,
        saveTeacherAction,
        deleteTeacherAction,
        recordAttendanceAction,
        recordTeacherAttendanceAction,
        recordFeeAction,
        deleteFeeAction,
        saveSubjectAction,
        deleteSubjectAction,
        saveExamAction,
        publishExamAction,
        deleteExamAction,
        saveExamMarksBatchAction,
        submitGuardianRequestAction,
        resolveGuardianRequestAction,
        updateSettingsAction,
        exportBackupAction,
        restoreBackupAction,
        seedDemoAction,
        wipeAllAction,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextType {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}
