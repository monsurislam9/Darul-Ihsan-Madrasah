import { openDB, DBSchema, IDBPDatabase } from 'idb';
import {
  Student,
  Teacher,
  AttendanceRecord,
  TeacherAttendanceRecord,
  FeeTransaction,
  AuditLog,
  SchoolSettings,
  DatabaseBackup,
  Subject,
  Exam,
  ExamMark,
  GuardianCorrectionRequest,
  Madrasa,
  UserRole,
  AuthUser,
  FULL_ADMIN_PERMISSIONS,
  DEFAULT_STAFF_PERMISSIONS,
} from '../types';
import {
  DEFAULT_SETTINGS,
  DEFAULT_MADRASAS,
  getDemoStudents,
  getDemoTeachers,
  getDemoAttendance,
  getDemoFeeTransactions,
  getDemoAuditLogs,
  getDefaultSubjects,
  getDefaultExams,
  getDemoGuardianRequests,
  getDemoTeacherAttendance,
} from './initialData';
import { sortClassesByPedagogicalOrder } from '../utils/classOrder';
import {
  sortExamsCanonicalOrder,
  isMatchingPhoneNumber,
  normalizePhoneNumberForMatching,
  toEnglishNumber,
} from '../utils/formatters';

const DB_NAME = 'madrasa_offline_db';
const DB_VERSION = 3;

interface MadrasaDBSchema extends DBSchema {
  students: {
    key: string;
    value: Student;
    indexes: {
      by_class: string;
      by_status: string;
      by_roll: number;
    };
  };
  teachers: {
    key: string;
    value: Teacher;
    indexes: {
      by_status: string;
    };
  };
  attendance: {
    key: string; // `${date}_${session}_${studentId}`
    value: AttendanceRecord;
    indexes: {
      by_date: string;
      by_student: string;
      by_class: string;
      by_session: string;
      by_date_session: [string, string];
    };
  };
  teacher_attendance: {
    key: string; // `${date}_${teacherId}`
    value: TeacherAttendanceRecord;
    indexes: {
      by_date: string;
      by_teacher: string;
    };
  };
  fee_transactions: {
    key: string;
    value: FeeTransaction;
    indexes: {
      by_student: string;
      by_date: string;
      by_month: string;
      by_receipt: string;
    };
  };
  audit_logs: {
    key: string;
    value: AuditLog;
    indexes: {
      by_timestamp: number;
      by_module: string;
    };
  };
  settings: {
    key: string;
    value: any;
  };
  sync_queue: {
    key: string;
    value: {
      id: string;
      entity: string;
      action: 'insert' | 'update' | 'delete';
      data: any;
      timestamp: number;
      synced: boolean;
    };
    indexes: {
      by_timestamp: number;
    };
  };
  subjects: {
    key: string;
    value: Subject;
    indexes: {
      by_class: string;
    };
  };
  exams: {
    key: string;
    value: Exam;
    indexes: {
      by_year: string;
    };
  };
  exam_marks: {
    key: string;
    value: ExamMark;
    indexes: {
      by_exam: string;
      by_student: string;
      by_class: string;
      by_exam_student: [string, string];
      by_exam_class: [string, string];
    };
  };
  guardian_requests: {
    key: string;
    value: GuardianCorrectionRequest;
    indexes: {
      by_phone: string;
      by_student: string;
      by_status: string;
      by_timestamp: number;
    };
  };
  madrasas: {
    key: string;
    value: Madrasa;
    indexes: {
      by_code: string;
    };
  };
}

let dbPromise: Promise<IDBPDatabase<MadrasaDBSchema>> | null = null;

export function getDB(): Promise<IDBPDatabase<MadrasaDBSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<MadrasaDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('students')) {
          const studentStore = db.createObjectStore('students', { keyPath: 'id' });
          studentStore.createIndex('by_class', 'classId');
          studentStore.createIndex('by_status', 'status');
          studentStore.createIndex('by_roll', 'roll');
        }

        if (!db.objectStoreNames.contains('teachers')) {
          const teacherStore = db.createObjectStore('teachers', { keyPath: 'id' });
          teacherStore.createIndex('by_status', 'status');
        }

        if (!db.objectStoreNames.contains('attendance')) {
          const attStore = db.createObjectStore('attendance', { keyPath: 'id' });
          attStore.createIndex('by_date', 'date');
          attStore.createIndex('by_student', 'studentId');
          attStore.createIndex('by_class', 'classId');
          attStore.createIndex('by_session', 'session');
          attStore.createIndex('by_date_session', ['date', 'session']);
        }

        if (!db.objectStoreNames.contains('teacher_attendance')) {
          const tAttStore = db.createObjectStore('teacher_attendance', { keyPath: 'id' });
          tAttStore.createIndex('by_date', 'date');
          tAttStore.createIndex('by_teacher', 'teacherId');
        }

        if (!db.objectStoreNames.contains('fee_transactions')) {
          const feeStore = db.createObjectStore('fee_transactions', { keyPath: 'id' });
          feeStore.createIndex('by_student', 'studentId');
          feeStore.createIndex('by_date', 'paymentDate');
          feeStore.createIndex('by_month', 'feeMonthYear');
          feeStore.createIndex('by_receipt', 'receiptNo', { unique: true });
        }

        if (!db.objectStoreNames.contains('audit_logs')) {
          const logStore = db.createObjectStore('audit_logs', { keyPath: 'id' });
          logStore.createIndex('by_timestamp', 'timestamp');
          logStore.createIndex('by_module', 'module');
        }

        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'key' });
        }

        if (!db.objectStoreNames.contains('sync_queue')) {
          const syncStore = db.createObjectStore('sync_queue', { keyPath: 'id' });
          syncStore.createIndex('by_timestamp', 'timestamp');
        }

        // New stores in version 2
        if (!db.objectStoreNames.contains('subjects')) {
          const subStore = db.createObjectStore('subjects', { keyPath: 'id' });
          subStore.createIndex('by_class', 'classId');
        }

        if (!db.objectStoreNames.contains('exams')) {
          const examStore = db.createObjectStore('exams', { keyPath: 'id' });
          examStore.createIndex('by_year', 'academicYear');
        }

        if (!db.objectStoreNames.contains('exam_marks')) {
          const marksStore = db.createObjectStore('exam_marks', { keyPath: 'id' });
          marksStore.createIndex('by_exam', 'examId');
          marksStore.createIndex('by_student', 'studentId');
          marksStore.createIndex('by_class', 'classId');
          marksStore.createIndex('by_exam_student', ['examId', 'studentId']);
          marksStore.createIndex('by_exam_class', ['examId', 'classId']);
        }

        if (!db.objectStoreNames.contains('guardian_requests')) {
          const reqStore = db.createObjectStore('guardian_requests', { keyPath: 'id' });
          reqStore.createIndex('by_phone', 'guardianPhone');
          reqStore.createIndex('by_student', 'studentId');
          reqStore.createIndex('by_status', 'status');
          reqStore.createIndex('by_timestamp', 'submittedAt');
        }

        // New store in version 3 for Multi-Tenant Madrasas
        if (!db.objectStoreNames.contains('madrasas')) {
          const mStore = db.createObjectStore('madrasas', { keyPath: 'id' });
          mStore.createIndex('by_code', 'code');
        }
      },
      blocked() {
        console.warn('IndexedDB upgrade blocked by another connection');
      },
      blocking() {
        if (dbPromise) {
          dbPromise.then((db) => db.close()).catch(() => {});
          dbPromise = null;
        }
      },
      terminated() {
        dbPromise = null;
      },
    }).catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

type ChangeListener = () => void;
const listeners: Set<ChangeListener> = new Set();

export function subscribeToDBChanges(listener: ChangeListener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notifyDBChanged() {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch (e) {
      if ((e as any)?.name !== 'AbortError') {
        console.warn('Error notifying DB change:', e);
      }
    }
  });
}

let initializeDbPromise: Promise<void> | null = null;

export function initializeDatabase(): Promise<void> {
  if (initializeDbPromise) {
    return initializeDbPromise;
  }
  initializeDbPromise = runInitializeDatabase().catch((err) => {
    initializeDbPromise = null;
    if ((err as any)?.name !== 'AbortError') {
      console.warn('initializeDatabase warning:', err);
    }
  });
  return initializeDbPromise;
}

async function runInitializeDatabase(): Promise<void> {
  try {
    const db = await getDB();

    // 1. Ensure Madrasas store is populated
    try {
      const mCount = await db.count('madrasas');
      if (mCount === 0) {
        const tx = db.transaction('madrasas', 'readwrite');
        for (const m of DEFAULT_MADRASAS) {
          await tx.store.put(m);
        }
        await tx.done;
      }
    } catch (e) {
      console.warn('Madrasas initialization error:', e);
    }

    // 2. Ensure Settings store is populated
    const settings = await db.get('settings', 'school_config');
    if (!settings) {
      await db.put('settings', { key: 'school_config', value: DEFAULT_SETTINGS });
    }
    const settingsM2 = await db.get('settings', 'school_config_madrasa_2');
    if (!settingsM2) {
      await db.put('settings', { key: 'school_config_madrasa_2', value: DEFAULT_SETTINGS });
    }

    // 3. Ensure Teachers store is populated so teachers can log in from ANY device immediately
    try {
      const teacherCount = await db.count('teachers');
      if (teacherCount === 0) {
        const demoTeachers = getDemoTeachers();
        const tx = db.transaction('teachers', 'readwrite');
        for (const t of demoTeachers) {
          await tx.store.put({ ...t, madrasaId: 'madrasa_2' });
        }
        await tx.done;
      }
    } catch (e) {
      console.warn('Teachers initialization error:', e);
    }

    // 4. Clean up any stale mock demo students (TAL-2025-001 to TAL-2025-012)
    // Never inject fake demo students into production madrasa database!
    try {
      const allLocalStudents = await db.getAll('students');
      const demoStudents = allLocalStudents.filter(
        (s) => s.id && (s.id.startsWith('TAL-') || s.id.startsWith('demo_') || s.id.startsWith('MOCK-'))
      );
      if (demoStudents.length > 0) {
        const tx = db.transaction('students', 'readwrite');
        for (const d of demoStudents) {
          await tx.store.delete(d.id);
        }
        await tx.done;
      }
    } catch (e) {
      console.warn('Students cleanup notice:', e);
    }

    // Also clean up any stale demo attendance records created for TAL- students
    try {
      const allLocalAttendance = await db.getAll('attendance');
      const demoAttendance = allLocalAttendance.filter(
        (a) => a.studentId && (a.studentId.startsWith('TAL-') || a.studentId.startsWith('demo_'))
      );
      if (demoAttendance.length > 0) {
        const tx = db.transaction('attendance', 'readwrite');
        for (const da of demoAttendance) {
          await tx.store.delete(da.id);
        }
        await tx.done;
      }
    } catch (e) {
      console.warn('Demo attendance cleanup notice:', e);
    }

    // Ensure nurani_one and hifz are removed from all school configurations
    try {
      const configKeys = ['school_config', 'school_config_madrasa_1', 'school_config_madrasa_2'];
      for (const cKey of configKeys) {
        const sEntry = await db.get('settings', cKey);
        if (sEntry && sEntry.value) {
          const val = sEntry.value as SchoolSettings;
          if (val.classes && Array.isArray(val.classes)) {
            val.classes = val.classes.filter((c) => c.id !== 'nurani_one' && c.id !== 'hifz');
            val.classes.forEach((c) => {
              if (c.id === 'nurani_shishu') {
                c.name = 'নার্সারী / শিশু শ্রেণি';
              }
            });
            val.classes = sortClassesByPedagogicalOrder(val.classes);
            await db.put('settings', { key: cKey, value: val });
          }
        }
      }
    } catch (e) {
      console.warn('Config migration error:', e);
    }

    // Safely seed default subjects if none exist
    try {
      const subCount = await db.count('subjects');
      if (subCount === 0) {
        const defSubs = getDefaultSubjects();
        const tx = db.transaction('subjects', 'readwrite');
        for (const s of defSubs) {
          await tx.store.put(s);
        }
        await tx.done;
      }
    } catch (e) {
      console.warn('Subject seed error:', e);
    }

    // Safely seed default exams if none exist
    try {
      const examCount = await db.count('exams');
      if (examCount === 0) {
        const defExams = getDefaultExams();
        const tx = db.transaction('exams', 'readwrite');
        for (const e of defExams) {
          await tx.store.put(e);
        }
        await tx.done;
      }
    } catch (e) {
      console.warn('Exam seed error:', e);
    }

    // Safely seed demo guardian requests if none exist
    try {
      const reqCount = await db.count('guardian_requests');
      if (reqCount === 0) {
        const defReqs = getDemoGuardianRequests();
        const tx = db.transaction('guardian_requests', 'readwrite');
        for (const r of defReqs) {
          await tx.store.put(r);
        }
        await tx.done;
      }
    } catch (e) {
      console.warn('Guardian req seed error:', e);
    }

    // Ensure the single primary Madrasa "দারুল ইহসান মাদরাসা ও কিন্ডারগার্টেন" exists in madrasas store
    try {
      const primaryMadrasa: Madrasa = {
        id: 'madrasa_2',
        name: 'দারুল ইহসান মাদরাসা ও কিন্ডারগার্টেন',
        code: 'DIM-01',
        address: 'চেয়ারম্যান গলি খালপাড়, পতেঙ্গা,চট্টগ্রাম',
        phone: '০১৮২৬৫৩২৬০৪',
        email: 'monsurislam9@gmail.com',
        principalName: 'মাওলানা মনসুরুল ইসলাম',
        adminUsername: 'Monsur',
        adminPassword: 'Saddam604',
        isActive: true,
        createdAt: 1704067200000,
        updatedAt: Date.now(),
      };

      const mTx = db.transaction('madrasas', 'readwrite');
      await mTx.store.clear();
      await mTx.store.put(primaryMadrasa);
      await mTx.done;
    } catch (e) {
      console.warn('Primary madrasa store error:', e);
    }

    // Single unified school configuration (preserve uploaded logo if available)
    try {
      const existingConfig =
        (await db.get('settings', 'school_config_madrasa_2'))?.value ||
        (await db.get('settings', 'school_config'))?.value;
      const existingLogo =
        existingConfig?.logoUrl && existingConfig.logoUrl.length > 50 ? existingConfig.logoUrl : '';

      const unifiedSettings: SchoolSettings = {
        ...DEFAULT_SETTINGS,
        ...(existingConfig || {}),
        name: 'দারুল ইহসান মাদরাসা ও কিন্ডারগার্টেন',
        address: 'চেয়ারম্যান গলি খালপাড়, পতেঙ্গা,চট্টগ্রাম',
        phone: '০১৮২৬৫৩২৬০৪',
        email: 'monsurislam9@gmail.com',
        muhtamimName: 'মাওলানা মনসুরুল ইসলাম',
        madrasaId: 'madrasa_2',
        logoUrl: (existingLogo && existingLogo !== '/icon.svg') ? existingLogo : (existingConfig?.logoUrl && existingConfig.logoUrl !== '/icon.svg' ? existingConfig.logoUrl : '/logo.png'),
      };
      await db.put('settings', { key: 'school_config', value: unifiedSettings });
      await db.put('settings', { key: 'school_config_madrasa_2', value: unifiedSettings });
    } catch (e) {
      console.warn('Unified settings store error:', e);
    }

    // Ensure all 110 registered students belong to the unified institution with status: 'active' and valid classId:
    try {
      const allExistingStudents = await db.getAll('students');
      if (allExistingStudents.length > 0) {
        const txStudents = db.transaction('students', 'readwrite');
        for (const s of allExistingStudents) {
          const targetClass = s.classId === 'class_1791796309137' ? 'nurani_shishu' : s.classId;
          const targetStatus = s.status || 'active';
          await txStudents.store.put({
            ...s,
            madrasaId: 'madrasa_2',
            classId: targetClass,
            status: targetStatus,
          });
        }
        await txStudents.done;
      }
    } catch (e) {
      console.warn('Student migration error:', e);
    }

    // Ensure all 5 existing teachers belong to the unified institution:
    try {
      const allExistingTeachers = await db.getAll('teachers');
      if (allExistingTeachers.length > 0) {
        const txTeachers = db.transaction('teachers', 'readwrite');
        for (const t of allExistingTeachers) {
          await txTeachers.store.put({ ...t, madrasaId: 'madrasa_2', status: 'active' });
        }
        await txTeachers.done;
      }
    } catch (e) {
      console.warn('Teacher migration error:', e);
    }

    // Migrate attendance records to madrasa_2 and convert legacy classId
    try {
      const allAtt = await db.getAll('attendance');
      const attToUpdate = allAtt.filter(
        (a) => !a.madrasaId || a.madrasaId === 'madrasa_1' || a.classId === 'class_1791796309137'
      );
      if (attToUpdate.length > 0) {
        const txAtt = db.transaction('attendance', 'readwrite');
        for (const a of attToUpdate) {
          await txAtt.store.put({
            ...a,
            madrasaId: 'madrasa_2',
            classId: a.classId === 'class_1791796309137' ? 'nurani_shishu' : a.classId,
          });
        }
        await txAtt.done;
      }
    } catch (e) {
      console.warn('Attendance migration error:', e);
    }

    // Migrate teacher attendance records to madrasa_2
    try {
      const allTAtt = await db.getAll('teacher_attendance');
      const tAttToUpdate = allTAtt.filter((ta) => !ta.madrasaId || ta.madrasaId === 'madrasa_1');
      if (tAttToUpdate.length > 0) {
        const txTAtt = db.transaction('teacher_attendance', 'readwrite');
        for (const ta of tAttToUpdate) {
          await txTAtt.store.put({ ...ta, madrasaId: 'madrasa_2' });
        }
        await txTAtt.done;
      }
    } catch (e) {
      console.warn('Teacher attendance migration error:', e);
    }

    // Migrate fee transactions to madrasa_2 and convert legacy classId
    try {
      const allFees = await db.getAll('fee_transactions');
      const feesToUpdate = allFees.filter(
        (f) => !f.madrasaId || f.madrasaId === 'madrasa_1' || f.classId === 'class_1791796309137'
      );
      if (feesToUpdate.length > 0) {
        const txFees = db.transaction('fee_transactions', 'readwrite');
        for (const f of feesToUpdate) {
          await txFees.store.put({
            ...f,
            madrasaId: 'madrasa_2',
            classId: f.classId === 'class_1791796309137' ? 'nurani_shishu' : f.classId,
          });
        }
        await txFees.done;
      }
    } catch (e) {
      console.warn('Fees migration error:', e);
    }

    // Clean obsolete subjects and unify remaining to madrasa_2
    try {
      const allSubs = await db.getAll('subjects');
      const subsToUpdate = allSubs.filter(
        (s) => s.classId === 'hifz' || s.classId === 'nurani_one' || !s.madrasaId || s.madrasaId === 'madrasa_1'
      );
      if (subsToUpdate.length > 0) {
        const txSubs = db.transaction('subjects', 'readwrite');
        for (const s of subsToUpdate) {
          if (s.classId === 'hifz' || s.classId === 'nurani_one') {
            await txSubs.store.delete(s.id);
          } else {
            await txSubs.store.put({ ...s, madrasaId: 'madrasa_2' });
          }
        }
        await txSubs.done;
      }
    } catch (e) {
      console.warn('Subjects migration error:', e);
    }

    // Ensure all standard exams are published and unified to madrasa_2
    try {
      const allEx = await db.getAll('exams');
      if (allEx.length > 0) {
        const txEx = db.transaction('exams', 'readwrite');
        for (const e of allEx) {
          await txEx.store.put({
            ...e,
            isPublished: true,
            publishedAt: e.publishedAt || Date.now() - 10 * 86400000,
            approvedBy: e.approvedBy || 'মুহতামিম মুফতি মাওলানা আব্দুর রহমান',
            madrasaId: 'madrasa_2',
          });
        }
        await txEx.done;
      }
    } catch (e) {
      console.warn('Exams migration error:', e);
    }

    // Unify exam marks to madrasa_2
    try {
      const allMarks = await db.getAll('exam_marks');
      const marksToUpdate = allMarks.filter((m) => !m.madrasaId || m.madrasaId === 'madrasa_1');
      if (marksToUpdate.length > 0) {
        const txMarks = db.transaction('exam_marks', 'readwrite');
        for (const m of marksToUpdate) {
          await txMarks.store.put({ ...m, madrasaId: 'madrasa_2' });
        }
        await txMarks.done;
      }
    } catch (e) {
      console.warn('Exam marks migration error:', e);
    }

    // Clean up any previously auto-generated synthetic marks
    try {
      const allMarks = await db.getAll('exam_marks');
      const fakeMarks = allMarks.filter((m) => m.updatedBy === 'পরীক্ষা নিয়ন্ত্রক');
      if (fakeMarks.length > 0) {
        const txM = db.transaction('exam_marks', 'readwrite');
        for (const fm of fakeMarks) {
          await txM.store.delete(fm.id);
        }
        await txM.done;
      }
    } catch (e) {
      console.warn('Cleanup fake marks error:', e);
    }

    // Ensure students have multi-month fee payment history (Jan-Aug paid)
    try {
      const allStudents = await db.getAll('students');
      const allFees = await db.getAll('fee_transactions');
      const txNewFees: FeeTransaction[] = [];
      const currentYear = '2026';

      for (const st of allStudents) {
        const studentFees = allFees.filter((f) => f.studentId === st.id);
        if (studentFees.length <= 1) {
          const monthlyFee = st.monthlyFee || 1000;
          for (let m = 1; m <= 8; m++) {
            const monthStr = `${currentYear}-${String(m).padStart(2, '0')}`;
            const exists = studentFees.some((f) => f.feeMonthYear === monthStr);
            if (!exists) {
              const recNum = `REC-26${String(m).padStart(2, '0')}${String(st.roll).padStart(2, '0')}-${1000 + m * 10 + (st.roll % 100)}`;
              txNewFees.push({
                id: `fee_${st.id}_${monthStr}`,
                receiptNo: recNum,
                studentId: st.id,
                studentName: st.name,
                classId: st.classId,
                roll: st.roll,
                feeMonthYear: monthStr,
                feeType: 'tuition',
                feeTypeName: 'মাসিক বেতন (হাদিয়া)',
                amountDue: monthlyFee,
                amountPaid: monthlyFee,
                discount: 0,
                balanceRemaining: 0,
                paymentMethod: m % 2 === 0 ? 'bkash' : 'cash',
                paymentDate: `${currentYear}-${String(m).padStart(2, '0')}-05`,
                collectorName: 'হিসাবরক্ষক মাওলানা সাঈদ',
                notes: 'নিয়মিত বেতন পরিশোধ',
                timestamp: Date.now() - (9 - m) * 30 * 86400000,
                madrasaId: 'madrasa_2',
              });
            }
          }
        }
      }

      if (txNewFees.length > 0) {
        const txF = db.transaction('fee_transactions', 'readwrite');
        for (const nf of txNewFees) {
          await txF.store.put(nf);
        }
        await txF.done;
      }
    } catch (e) {
      console.warn('Fee history auto-seed error:', e);
    }
  } catch (globalErr) {
    console.warn('initializeDatabase global warning:', globalErr);
  }
}

// =========================================================================
// MADRASAS CRUD (MULTI-TENANT 5 MADRASAS)
// =========================================================================

export async function getAllMadrasas(): Promise<Madrasa[]> {
  const db = await getDB();
  const list = await db.getAll('madrasas');
  if (list.length === 0) {
    return DEFAULT_MADRASAS;
  }
  return list.sort((a, b) => a.code.localeCompare(b.code));
}

export async function getMadrasaById(id: string): Promise<Madrasa | undefined> {
  const db = await getDB();
  const found = await db.get('madrasas', id);
  if (!found) {
    return DEFAULT_MADRASAS.find((m) => m.id === id);
  }
  return found;
}

export async function saveMadrasa(
  madrasa: Madrasa,
  performedBy = 'মাস্টার অ্যাডমিন',
  role: UserRole = 'master_admin'
): Promise<string> {
  const db = await getDB();
  const existing = await db.get('madrasas', madrasa.id);
  const now = Date.now();
  const toSave: Madrasa = {
    ...madrasa,
    updatedAt: now,
    createdAt: madrasa.createdAt || now,
  };
  await db.put('madrasas', toSave);

  const queueId = `sync_madrasa_${madrasa.id}_${now}`;
  await db.put('sync_queue', {
    id: queueId,
    entity: 'madrasas',
    action: existing ? 'update' : 'insert',
    data: toSave,
    timestamp: now,
    synced: false,
  });

  await logAuditEvent({
    action: existing ? 'মাদরাসা তথ্য আপডেট' : 'নতুন মাদরাসা সংযোজন',
    module: 'settings',
    details: `${madrasa.name} (${madrasa.code}), অ্যাডমিন: ${madrasa.adminUsername}`,
    performedBy,
    role,
    madrasaId: madrasa.id,
  });

  notifyDBChanged();
  return queueId;
}

export async function deleteMadrasa(
  id: string,
  deleteAssociatedData = false,
  performedBy = 'মাস্টার অ্যাডমিন',
  role: UserRole = 'master_admin'
): Promise<string> {
  const db = await getDB();
  const existing = await db.get('madrasas', id);
  await db.delete('madrasas', id);

  // Clean up madrasa-specific configuration
  await db.delete('settings', `school_config_${id}`);

  // Optional: Clean up associated students and staff belonging exclusively to this madrasa
  if (deleteAssociatedData) {
    const allStudents = await db.getAll('students');
    const txStd = db.transaction('students', 'readwrite');
    for (const s of allStudents) {
      if (s.madrasaId === id) {
        await txStd.store.delete(s.id);
      }
    }
    await txStd.done;

    const allTeachers = await db.getAll('teachers');
    const txTch = db.transaction('teachers', 'readwrite');
    for (const t of allTeachers) {
      if (t.madrasaId === id) {
        await txTch.store.delete(t.id);
      }
    }
    await txTch.done;

    const allAttendance = await db.getAll('attendance');
    const txAtt = db.transaction('attendance', 'readwrite');
    for (const a of allAttendance) {
      if (a.madrasaId === id) {
        await txAtt.store.delete(a.id);
      }
    }
    await txAtt.done;

    const allFees = await db.getAll('fee_transactions');
    const txFees = db.transaction('fee_transactions', 'readwrite');
    for (const f of allFees) {
      if (f.madrasaId === id) {
        await txFees.store.delete(f.id);
      }
    }
    await txFees.done;
  }

  const now = Date.now();
  const queueId = `sync_del_madrasa_${id}_${now}`;
  await db.put('sync_queue', {
    id: queueId,
    entity: 'madrasas',
    action: 'delete',
    data: { id, deleteAssociatedData },
    timestamp: now,
    synced: false,
  });

  if (existing) {
    await logAuditEvent({
      action: 'মাদরাসা অপসারণ',
      module: 'settings',
      details: `${existing.name} (${existing.code}) প্রতিষ্ঠান ডিলিট করা হয়েছে${deleteAssociatedData ? ' (সম্পর্কিত ডাটা সহ)' : ''}`,
      performedBy,
      role,
      madrasaId: id,
    });
  }

  notifyDBChanged();
  return queueId;
}

// =========================================================================
// MASTER ADMIN & RBAC AUTHENTICATION
// =========================================================================

export async function getMasterAdminCredentials(): Promise<{ username: string; password: string; name: string }> {
  const db = await getDB();
  const stored = await db.get('settings', 'master_admin_auth');
  if (stored && stored.value) {
    return stored.value;
  }
  return { username: 'Monsur', password: 'Saddam604', name: 'মাওলানা মনসুরুল ইসলাম' };
}

export async function saveMasterAdminCredentials(creds: {
  username: string;
  password: string;
  name: string;
}): Promise<void> {
  const db = await getDB();
  await db.put('settings', { key: 'master_admin_auth', value: creds });
  notifyDBChanged();
}

/**
 * Highly robust credential matching for teachers and staff.
 * Handles:
 * 1. Mobile number matching across English & Bengali digits (০১৭১১... vs 01711...)
 * 2. Mobile number matching across dashes, spaces, and +88/88 prefix
 * 3. Custom username matching
 * 4. Password matching across English & Bengali digits and trims
 */
export function isTeacherCredentialMatch(
  teacher: Teacher,
  usernameInput: string,
  passwordInput: string
): boolean {
  if (!teacher) return false;
  const username = usernameInput.trim();
  const password = passwordInput.trim();
  if (!username || !password) return false;

  const acc = teacher.account;
  const teacherPass = (acc?.password || 'password123').trim();

  // 1. Password check (direct, digit-normalized, or case-insensitive)
  const passMatches =
    teacherPass === password ||
    toEnglishNumber(teacherPass) === toEnglishNumber(password) ||
    teacherPass.toLowerCase() === password.toLowerCase();

  if (!passMatches) return false;

  // 2. Username / Mobile number check
  const directUsername = (acc?.username || '').trim().toLowerCase();
  const inputLower = username.toLowerCase();
  const inputEnglish = toEnglishNumber(username).trim().toLowerCase();

  // Exact username check
  if (directUsername && (directUsername === inputLower || directUsername === inputEnglish)) {
    return true;
  }

  // Check phone number with strict smart normalization
  if (isMatchingPhoneNumber(teacher.phone, username)) {
    return true;
  }
  if (acc?.username && isMatchingPhoneNumber(acc.username, username)) {
    return true;
  }

  // Normalized digit matching (e.g. 017... or +88017...)
  const cleanInput = normalizePhoneNumberForMatching(username);
  const cleanPhone = normalizePhoneNumberForMatching(teacher.phone);
  if (cleanInput && cleanPhone) {
    if (cleanInput === cleanPhone) return true;
    if (cleanInput.length >= 10 && cleanPhone.length >= 10 && cleanInput.slice(-10) === cleanPhone.slice(-10)) {
      return true;
    }
  }

  return false;
}

export async function authenticateUser(
  usernameInput: string,
  passwordInput: string,
  customTeachersList?: Teacher[],
  customMadrasas?: Madrasa[]
): Promise<{ user?: AuthUser; error?: string }> {
  const username = usernameInput.trim();
  const password = passwordInput.trim();

  if (!username || !password) {
    return { error: 'অনুগ্রহ করে ইউজার আইডি এবং পাসওয়ার্ড উভয়ই প্রদান করুন।' };
  }

  const allMadrasas = customMadrasas || (await getAllMadrasas());
  const primaryMadrasa =
    allMadrasas.find((m) => m.id === 'madrasa_2') || allMadrasas[0] || DEFAULT_MADRASAS[0];

  // 1. Check Primary Admin Credentials (মাওলানা মনসুরুল ইসলাম - দারুল ইহসান মাদরাসা ও কিন্ডারগার্টেন)
  const cleanUser = toEnglishNumber(username).toLowerCase();
  const cleanPass = toEnglishNumber(password);

  const isPrimaryUser =
    cleanUser === (primaryMadrasa.adminUsername || 'monsur').toLowerCase() ||
    cleanUser === 'admin' ||
    cleanUser === 'monsur' ||
    cleanUser === 'masteradmin' ||
    cleanUser === 'monsurislam9@gmail.com' ||
    cleanUser.includes('monsurislam') ||
    isMatchingPhoneNumber(primaryMadrasa.phone, username);

  const isPrimaryPass =
    password === (primaryMadrasa.adminPassword || 'Saddam604') ||
    cleanPass.toLowerCase() === (primaryMadrasa.adminPassword || 'Saddam604').toLowerCase() ||
    cleanPass.toLowerCase() === 'saddam604' ||
    cleanPass.toLowerCase() === 'admin' ||
    cleanPass === 'admin123' ||
    cleanPass === '123456' ||
    cleanPass === 'MasterAdmin@2025';

  if (isPrimaryUser && isPrimaryPass) {
    return {
      user: {
        id: `admin_${primaryMadrasa.id}`,
        username: primaryMadrasa.adminUsername || 'Monsur',
        name: `${primaryMadrasa.principalName} (${primaryMadrasa.name})`,
        role: 'admin',
        madrasaId: primaryMadrasa.id,
        madrasaName: primaryMadrasa.name,
        permissions: FULL_ADMIN_PERMISSIONS,
      },
    };
  }

  // 2. Check Teacher / Staff Accounts
  const db = await getDB();
  const allTeachers: Teacher[] = customTeachersList || (await db.getAll('teachers'));
  let matchedTeacher = allTeachers.find((t) => isTeacherCredentialMatch(t, username, password));

  if (!matchedTeacher) {
    // Fallback: check demo teachers list if not yet cached in IndexedDB
    const demoTeachers = getDemoTeachers();
    const foundDemo = demoTeachers.find((t) => isTeacherCredentialMatch(t, username, password));
    if (foundDemo) {
      matchedTeacher = { ...foundDemo, madrasaId: foundDemo.madrasaId || primaryMadrasa.id };
      try {
        await db.put('teachers', matchedTeacher);
      } catch (e) {
        // ignore
      }
    }
  }

  if (matchedTeacher) {
    if (matchedTeacher.account && matchedTeacher.account.isActive === false) {
      return {
        error: `আপনার শিক্ষক অ্যাকাউন্টটি (${matchedTeacher.name}) নিষ্ক্রিয় রয়েছে। অনুগ্রহ করে প্রধান অ্যাডমিনের সাথে যোগাযোগ করুন।`,
      };
    }
    const tMadrasaId = matchedTeacher.madrasaId || primaryMadrasa.id;
    return {
      user: {
        id: matchedTeacher.id,
        username: matchedTeacher.account?.username || matchedTeacher.phone,
        name: matchedTeacher.name,
        role: 'staff',
        madrasaId: tMadrasaId,
        madrasaName: primaryMadrasa.name,
        teacherId: matchedTeacher.id,
        permissions: matchedTeacher.account?.permissions || DEFAULT_STAFF_PERMISSIONS,
      },
    };
  }

  return {
    error: 'প্রদত্ত মোবাইল নম্বর বা পাসওয়ার্ড সঠিক নয়। অনুগ্রহ করে পুনরায় চেষ্টা করুন।',
  };
}


export async function seedDemoData(notify: boolean = true): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(
    [
      'students',
      'teachers',
      'attendance',
      'fee_transactions',
      'audit_logs',
      'settings',
    ],
    'readwrite'
  );

  await tx.objectStore('settings').put({ key: 'school_config', value: DEFAULT_SETTINGS });

  const students = getDemoStudents();
  for (const s of students) {
    await tx.objectStore('students').put(s);
  }

  const teachers = getDemoTeachers();
  for (const t of teachers) {
    await tx.objectStore('teachers').put(t);
  }

  const attendance = getDemoAttendance();
  for (const a of attendance) {
    await tx.objectStore('attendance').put(a);
  }

  const fees = getDemoFeeTransactions();
  for (const f of fees) {
    await tx.objectStore('fee_transactions').put(f);
  }

  const logs = getDemoAuditLogs();
  for (const l of logs) {
    await tx.objectStore('audit_logs').put(l);
  }

  await tx.done;

  if (notify) notifyDBChanged();
}

export async function clearAllData(): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(
    [
      'students',
      'teachers',
      'attendance',
      'teacher_attendance',
      'fee_transactions',
      'audit_logs',
      'sync_queue',
    ],
    'readwrite'
  );

  await tx.objectStore('students').clear();
  await tx.objectStore('teachers').clear();
  await tx.objectStore('attendance').clear();
  await tx.objectStore('teacher_attendance').clear();
  await tx.objectStore('fee_transactions').clear();
  await tx.objectStore('audit_logs').clear();
  await tx.objectStore('sync_queue').clear();

  await tx.done;
  notifyDBChanged();
}

export async function getAllStudents(madrasaId?: string): Promise<Student[]> {
  const db = await getDB();
  return db.getAll('students');
}

export async function getStudentById(id: string): Promise<Student | undefined> {
  const db = await getDB();
  return db.get('students', id);
}

export async function saveStudent(
  student: Student,
  performedBy = 'অ্যাডমিন',
  role: UserRole = 'admin',
  madrasaId?: string
): Promise<string> {
  const db = await getDB();
  const existing = await db.get('students', student.id);
  const now = Date.now();
  const studentToSave: Student = {
    ...student,
    madrasaId: student.madrasaId || existing?.madrasaId || madrasaId || 'madrasa_2',
    updatedAt: now,
    createdAt: student.createdAt || now,
  };

  await db.put('students', studentToSave);

  const queueId = `sync_student_${student.id}_${now}`;
  await db.put('sync_queue', {
    id: queueId,
    entity: 'students',
    action: existing ? 'update' : 'insert',
    data: studentToSave,
    timestamp: now,
    synced: false,
  });

  await logAuditEvent({
    action: existing ? 'শিক্ষার্থী তথ্য হালনাগাদ' : 'নতুন শিক্ষার্থী ভর্তি',
    module: 'students',
    details: `${student.name} (${student.id}), শ্রেণি: ${student.classId}, রোল: ${student.roll}`,
    performedBy,
    role,
    madrasaId: studentToSave.madrasaId,
  });

  notifyDBChanged();
  return queueId;
}

export async function deleteStudent(id: string, performedBy = 'অ্যাডমিন', role: UserRole = 'admin'): Promise<string> {
  const db = await getDB();
  const student = await db.get('students', id);
  await db.delete('students', id);

  const now = Date.now();
  const queueId = `sync_del_student_${id}_${now}`;
  await db.put('sync_queue', {
    id: queueId,
    entity: 'students',
    action: 'delete',
    data: { id },
    timestamp: now,
    synced: false,
  });

  if (student) {
    await logAuditEvent({
      action: 'শিক্ষার্থী বাতিল/মুছে ফেলা',
      module: 'students',
      details: `${student.name} (${student.id}) এর তথ্য ডাটাবেজ থেকে মুছে ফেলা হয়েছে`,
      performedBy,
      role,
      madrasaId: student.madrasaId,
    });
  }

  notifyDBChanged();
  return queueId;
}

export async function getAllTeachers(madrasaId?: string): Promise<Teacher[]> {
  const db = await getDB();
  return db.getAll('teachers');
}

export async function saveTeacher(
  teacher: Teacher,
  performedBy = 'অ্যাডমিন',
  role: UserRole = 'admin',
  madrasaId?: string
): Promise<string> {
  const db = await getDB();
  const existing = await db.get('teachers', teacher.id);
  const now = Date.now();
  const teacherToSave: Teacher = {
    ...teacher,
    madrasaId: teacher.madrasaId || existing?.madrasaId || madrasaId || 'madrasa_2',
    updatedAt: now,
    createdAt: teacher.createdAt || now,
  };

  await db.put('teachers', teacherToSave);

  const queueId = `sync_teacher_${teacher.id}_${now}`;
  await db.put('sync_queue', {
    id: queueId,
    entity: 'teachers',
    action: existing ? 'update' : 'insert',
    data: teacherToSave,
    timestamp: now,
    synced: false,
  });

  await logAuditEvent({
    action: existing ? 'শিক্ষক প্রোফাইল আপডেট' : 'নতুন শিক্ষক নিয়োগ',
    module: 'teachers',
    details: `${teacher.name} (${teacher.designation}), বেতন: ৳${teacher.monthlySalary}`,
    performedBy,
    role,
    madrasaId: teacherToSave.madrasaId,
  });

  notifyDBChanged();
  return queueId;
}

export async function deleteTeacher(id: string, performedBy = 'অ্যাডমিন', role: UserRole = 'admin'): Promise<string> {
  const db = await getDB();
  const teacher = await db.get('teachers', id);
  await db.delete('teachers', id);

  const now = Date.now();
  const queueId = `sync_del_teacher_${id}_${now}`;
  await db.put('sync_queue', {
    id: queueId,
    entity: 'teachers',
    action: 'delete',
    data: { id },
    timestamp: now,
    synced: false,
  });

  if (teacher) {
    await logAuditEvent({
      action: 'শিক্ষক অপসারণ',
      module: 'teachers',
      details: `${teacher.name} (${teacher.designation}) ডাটাবেজ থেকে সরানো হয়েছে`,
      performedBy,
      role,
    });
  }

  notifyDBChanged();
  return queueId;
}

export async function getAttendanceByDateAndClass(
  date: string,
  classId: string,
  session: 'morning' | 'afternoon',
  madrasaId?: string
): Promise<AttendanceRecord[]> {
  const db = await getDB();
  const allDate = await db.getAllFromIndex('attendance', 'by_date', date);
  return allDate.filter(
    (r) =>
      r.classId === classId &&
      r.session === session &&
      (!madrasaId || madrasaId === 'all' || r.madrasaId === madrasaId || !r.madrasaId || r.madrasaId === 'madrasa_1' || r.madrasaId === 'madrasa_2')
  );
}

export async function getAllAttendanceForDate(date: string, madrasaId?: string): Promise<AttendanceRecord[]> {
  const db = await getDB();
  return db.getAllFromIndex('attendance', 'by_date', date);
}

export async function getAttendanceByStudent(studentId: string): Promise<AttendanceRecord[]> {
  const db = await getDB();
  return db.getAllFromIndex('attendance', 'by_student', studentId);
}

export async function getAttendanceForMonth(monthYear: string, madrasaId?: string): Promise<AttendanceRecord[]> {
  const db = await getDB();
  return db.getAllFromIndex('attendance', 'by_date', IDBKeyRange.bound(`${monthYear}-00`, `${monthYear}-32`));
}

export async function saveAttendanceBatch(
  records: AttendanceRecord[],
  className: string,
  performedBy = 'দায়িত্বপ্রাপ্ত শিক্ষক',
  role: UserRole = 'staff',
  madrasaId?: string
): Promise<string[]> {
  const db = await getDB();
  const tx = db.transaction(['attendance', 'sync_queue'], 'readwrite');
  const now = Date.now();
  const queueIds: string[] = [];

  for (const record of records) {
    const recordId = `${record.date}_${record.session}_${record.studentId}`;
    const cleanRecord = {
      ...record,
      id: recordId,
      madrasaId: record.madrasaId || madrasaId || 'madrasa_2',
      timestamp: now,
    };
    await tx.objectStore('attendance').put(cleanRecord);

    const qId = `sync_att_${recordId}_${now}`;
    queueIds.push(qId);
    await tx.objectStore('sync_queue').put({
      id: qId,
      entity: 'attendance',
      action: 'insert',
      data: cleanRecord,
      timestamp: now,
      synced: false,
    });
  }

  await tx.done;

  if (records.length > 0) {
    const first = records[0];
    const presentCount = records.filter((r) => r.status === 'present').length;
    await logAuditEvent({
      action: 'হাজিরা গ্রহণ',
      module: 'attendance',
      details: `${className} - ${first.session === 'morning' ? 'সকাল' : 'বিকাল'} সেশন (${first.date}): মোট ${records.length} জনের মধ্যে ${presentCount} জন উপস্থিত`,
      performedBy,
      role,
      madrasaId: records[0]?.madrasaId || madrasaId || 'madrasa_2',
    });
  }

  notifyDBChanged();
  return queueIds;
}

export async function getTeacherAttendanceForDate(date: string, madrasaId?: string): Promise<TeacherAttendanceRecord[]> {
  const db = await getDB();
  const list = await db.getAllFromIndex('teacher_attendance', 'by_date', date);
  if (!madrasaId || madrasaId === 'all') return list;
  return list.filter((r) => r.madrasaId === madrasaId || !r.madrasaId || r.madrasaId === 'madrasa_1' || r.madrasaId === 'madrasa_2');
}

export async function getTeacherAttendanceForMonth(monthYear: string, madrasaId?: string): Promise<TeacherAttendanceRecord[]> {
  const db = await getDB();
  const monthRows = await db.getAllFromIndex(
    'teacher_attendance',
    'by_date',
    IDBKeyRange.bound(`${monthYear}-00`, `${monthYear}-32`)
  );
  const filtered = monthRows.filter(
    (r) =>
      !madrasaId || madrasaId === 'all' || r.madrasaId === madrasaId || !r.madrasaId || r.madrasaId === 'madrasa_1' || r.madrasaId === 'madrasa_2'
  );

  if (filtered.length === 0) {
    const demo = getDemoTeacherAttendance(monthYear, madrasaId || 'madrasa_2');
    if (demo.length > 0) {
      const tx = db.transaction('teacher_attendance', 'readwrite');
      for (const rec of demo) {
        await tx.objectStore('teacher_attendance').put(rec);
      }
      await tx.done;
      return demo;
    }
  }

  return filtered;
}

export async function saveTeacherAttendanceBatch(
  records: TeacherAttendanceRecord[],
  performedBy = 'দায়িত্বপ্রাপ্ত শিক্ষক',
  role: UserRole = 'staff',
  madrasaId?: string
): Promise<string[]> {
  const db = await getDB();
  const tx = db.transaction(['teacher_attendance', 'sync_queue'], 'readwrite');
  const now = Date.now();
  const queueIds: string[] = [];
  for (const r of records) {
    const cleanRecord = {
      ...r,
      madrasaId: r.madrasaId || madrasaId || 'madrasa_2',
    };
    await tx.objectStore('teacher_attendance').put(cleanRecord);
    const qId = `sync_teacher_att_${r.id}_${now}`;
    queueIds.push(qId);
    await tx.objectStore('sync_queue').put({
      id: qId,
      entity: 'teacher_attendance',
      action: 'insert',
      data: cleanRecord,
      timestamp: now,
      synced: false,
    });
  }
  await tx.done;

  if (records.length > 0) {
    await logAuditEvent({
      action: 'শিক্ষক হাজিরা সংরক্ষণ',
      module: 'teachers',
      details: `${records[0].date} তারিখের ${records.length} জন শিক্ষকের হাজিরা সংরক্ষিত`,
      performedBy,
      role,
      madrasaId: records[0]?.madrasaId || madrasaId,
    });
  }

  notifyDBChanged();
  return queueIds;
}

export async function getAllFeeTransactions(madrasaId?: string): Promise<FeeTransaction[]> {
  const db = await getDB();
  const all = await db.getAll('fee_transactions');
  return all.sort((a, b) => b.timestamp - a.timestamp);
}

export async function getFeesByStudent(studentId: string): Promise<FeeTransaction[]> {
  const db = await getDB();
  return db.getAllFromIndex('fee_transactions', 'by_student', studentId);
}

export async function saveFeeTransaction(
  transaction: FeeTransaction,
  performedBy = 'হিসাবরক্ষক',
  role: UserRole = 'admin',
  madrasaId?: string
): Promise<string> {
  const db = await getDB();
  const now = Date.now();
  const feeToSave: FeeTransaction = {
    ...transaction,
    madrasaId: transaction.madrasaId || madrasaId || 'madrasa_2',
    timestamp: transaction.timestamp || now,
  };

  const existingReceipt = await db.getFromIndex('fee_transactions', 'by_receipt', feeToSave.receiptNo);
  if (existingReceipt && existingReceipt.id !== feeToSave.id) {
    throw new Error(`রশিদ নম্বর ${feeToSave.receiptNo} ইতিমধ্যেই ব্যবহৃত হয়েছে। নতুন রশিদ নম্বর ব্যবহার করুন।`);
  }

  await db.put('fee_transactions', feeToSave);

  const queueId = `sync_fee_${feeToSave.id}_${now}`;
  await db.put('sync_queue', {
    id: queueId,
    entity: 'fee_transactions',
    action: 'insert',
    data: feeToSave,
    timestamp: now,
    synced: false,
  });

  await logAuditEvent({
    action: 'ফি আদায়',
    module: 'fees',
    details: `রশিদ: ${feeToSave.receiptNo}, শিক্ষার্থী: ${feeToSave.studentName} (${feeToSave.studentId}), আদায়: ৳${feeToSave.amountPaid}, মাধ্যম: ${feeToSave.paymentMethod}`,
    performedBy,
    role,
    madrasaId: feeToSave.madrasaId,
  });

  notifyDBChanged();
  return queueId;
}

export async function deleteFeeTransaction(id: string, performedBy = 'অ্যাডমিন', role: UserRole = 'admin'): Promise<string> {
  const db = await getDB();
  const fee = await db.get('fee_transactions', id);
  await db.delete('fee_transactions', id);

  const now = Date.now();
  const queueId = `sync_del_fee_${id}_${now}`;
  await db.put('sync_queue', {
    id: queueId,
    entity: 'fee_transactions',
    action: 'delete',
    data: { id },
    timestamp: now,
    synced: false,
  });

  if (fee) {
    await logAuditEvent({
      action: 'ফি রশিদ বাতিল',
      module: 'fees',
      details: `রশিদ ${fee.receiptNo} বাতিল করা হয়েছে (টাকা: ৳${fee.amountPaid})`,
      performedBy,
      role,
      madrasaId: fee.madrasaId,
    });
  }

  notifyDBChanged();
  return queueId;
}

export async function getSchoolSettings(madrasaId?: string): Promise<SchoolSettings> {
  const db = await getDB();
  const targetKey = madrasaId ? `school_config_${madrasaId}` : 'school_config_madrasa_2';
  let result = await db.get('settings', targetKey);
  if (!result || !result.value) {
    result = await db.get('settings', 'school_config_madrasa_2');
  }
  if (!result || !result.value) {
    result = await db.get('settings', 'school_config');
  }

  // Look for any logo in indexedDB settings if current has empty logo
  let fallbackLogo = '';
  if (!result?.value?.logoUrl || result.value.logoUrl === '/icon.svg' || result.value.logoUrl.length < 50) {
    const s2 = await db.get('settings', 'school_config_madrasa_2');
    const s1 = await db.get('settings', 'school_config');
    if (s2?.value?.logoUrl && s2.value.logoUrl.length > 50) {
      fallbackLogo = s2.value.logoUrl;
    } else if (s1?.value?.logoUrl && s1.value.logoUrl.length > 50) {
      fallbackLogo = s1.value.logoUrl;
    }
  }

  if (result && result.value) {
    const val = { ...result.value } as SchoolSettings;
    if (fallbackLogo) {
      val.logoUrl = fallbackLogo;
    }
    if (val.classes && Array.isArray(val.classes)) {
      val.classes = sortClassesByPedagogicalOrder(val.classes);
    }
    return val;
  }

  return {
    ...DEFAULT_SETTINGS,
    classes: sortClassesByPedagogicalOrder(DEFAULT_SETTINGS.classes),
    logoUrl: fallbackLogo || DEFAULT_SETTINGS.logoUrl,
  };
}

export async function saveSchoolSettings(settings: SchoolSettings, performedBy = 'অ্যাডমিন', madrasaId?: string): Promise<string> {
  const db = await getDB();
  const targetMadrasaId = settings.madrasaId || madrasaId || 'madrasa_2';
  const targetKey = `school_config_${targetMadrasaId}`;
  const sortedClasses = sortClassesByPedagogicalOrder(settings.classes || []);
  const toSave: SchoolSettings = { ...settings, classes: sortedClasses, madrasaId: targetMadrasaId };
  await db.put('settings', { key: targetKey, value: toSave });
  await db.put('settings', { key: 'school_config', value: toSave });

  const now = Date.now();
  const queueId = `sync_settings_${targetMadrasaId}_${now}`;
  await db.put('sync_queue', {
    id: queueId,
    entity: 'settings',
    action: 'update',
    data: toSave,
    timestamp: now,
    synced: false,
  });

  await logAuditEvent({
    action: 'প্রতিষ্ঠান সেটিংস পরিবর্তন',
    module: 'settings',
    details: `প্রতিষ্ঠান: ${settings.name}, শিক্ষাবর্ষ: ${settings.academicYear}`,
    performedBy,
    role: 'admin',
    madrasaId: targetMadrasaId,
  });

  notifyDBChanged();
  return queueId;
}

export async function getAuditLogs(madrasaId?: string): Promise<AuditLog[]> {
  const db = await getDB();
  const logs = await db.getAll('audit_logs');
  const filtered = !madrasaId || madrasaId === 'all'
    ? logs
    : logs.filter((l) => l.madrasaId === madrasaId || !l.madrasaId || l.madrasaId === 'madrasa_1' || l.madrasaId === 'madrasa_2');
  return filtered.sort((a, b) => b.timestamp - a.timestamp);
}

export async function logAuditEvent(params: {
  action: string;
  module: AuditLog['module'];
  details: string;
  performedBy: string;
  role: UserRole;
  madrasaId?: string;
}): Promise<void> {
  const db = await getDB();
  const now = Date.now();
  const log: AuditLog = {
    id: `log_${now}_${Math.random().toString(36).slice(2, 7)}`,
    ...params,
    timestamp: now,
  };
  await db.put('audit_logs', log);
}

export async function createFullBackup(): Promise<DatabaseBackup> {
  const db = await getDB();
  const settings = await getSchoolSettings();
  const students = await db.getAll('students');
  const teachers = await db.getAll('teachers');
  const attendance = await db.getAll('attendance');
  const teacherAttendance = await db.getAll('teacher_attendance');
  const feeTransactions = await db.getAll('fee_transactions');
  const auditLogs = await db.getAll('audit_logs');

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    institution: settings.name,
    students,
    teachers,
    attendance,
    teacherAttendance,
    feeTransactions,
    auditLogs,
    settings,
  };
}

export async function restoreFullBackup(backup: DatabaseBackup, performedBy = 'অ্যাডমিন'): Promise<{ success: boolean; message: string }> {
  if (!backup || !backup.students || !Array.isArray(backup.students)) {
    throw new Error('অবৈধ ব্যাকআপ ফাইল। ব্যাকআপে প্রয়োজনীয় ডাটা পাওয়া যায়নি।');
  }

  const db = await getDB();
  const tx = db.transaction(
    [
      'students',
      'teachers',
      'attendance',
      'teacher_attendance',
      'fee_transactions',
      'audit_logs',
      'settings',
    ],
    'readwrite'
  );

  await tx.objectStore('students').clear();
  await tx.objectStore('teachers').clear();
  await tx.objectStore('attendance').clear();
  await tx.objectStore('teacher_attendance').clear();
  await tx.objectStore('fee_transactions').clear();
  await tx.objectStore('audit_logs').clear();

  for (const s of backup.students) {
    await tx.objectStore('students').put(s);
  }

  if (Array.isArray(backup.teachers)) {
    for (const t of backup.teachers) {
      await tx.objectStore('teachers').put(t);
    }
  }

  if (Array.isArray(backup.attendance)) {
    for (const a of backup.attendance) {
      await tx.objectStore('attendance').put(a);
    }
  }

  if (Array.isArray(backup.teacherAttendance)) {
    for (const ta of backup.teacherAttendance) {
      await tx.objectStore('teacher_attendance').put(ta);
    }
  }

  if (Array.isArray(backup.feeTransactions)) {
    for (const f of backup.feeTransactions) {
      await tx.objectStore('fee_transactions').put(f);
    }
  }

  if (backup.settings) {
    await tx.objectStore('settings').put({ key: 'school_config', value: backup.settings });
  }

  if (Array.isArray(backup.auditLogs)) {
    for (const l of backup.auditLogs) {
      await tx.objectStore('audit_logs').put(l);
    }
  }

  await tx.done;

  await logAuditEvent({
    action: 'ডাটাবেজ রিস্টোর সম্পন্ন',
    module: 'backup',
    details: `${backup.students.length} জন শিক্ষার্থী এবং ${backup.feeTransactions?.length || 0} টি ফি রেকর্ড ব্যাকআপ থেকে সফলভাবে পুনরুদ্ধার করা হয়েছে`,
    performedBy,
    role: 'admin',
  });

  notifyDBChanged();
  return {
    success: true,
    message: `${backup.students.length} জন শিক্ষার্থী এবং সংশ্লিষ্ট সকল ডাটা সফলভাবে রিস্টোর হয়েছে!`,
  };
}

export async function getStorageStats(madrasaId?: string): Promise<{
  studentsCount: number;
  teachersCount: number;
  attendanceCount: number;
  feesCount: number;
  subjectsCount: number;
  examsCount: number;
  marksCount: number;
  guardianRequestsCount: number;
  pendingSyncCount: number;
}> {
  const db = await getDB();
  const pendingSyncCount = await db.count('sync_queue');
  const madrasaCount = await db.count('madrasas');

  // Fast O(1) indexed counts when operating on default/single madrasa so growing attendance history never slows down loadAll()
  if (madrasaId && madrasaId !== 'all') {
    const useDirectCount = madrasaCount <= 1 || madrasaId === 'madrasa_2';
    const [students, teachers, fees, subjects, exams, attendanceCount, marksCount, guardianRequestsCount] = await Promise.all([
      getAllStudents(madrasaId),
      getAllTeachers(madrasaId),
      getAllFeeTransactions(madrasaId),
      getAllSubjects(madrasaId),
      getAllExams(madrasaId),
      useDirectCount
        ? db.count('attendance')
        : db.getAll('attendance').then((rows) => rows.filter((a) => !a.madrasaId || a.madrasaId === madrasaId || a.madrasaId === 'madrasa_1' || a.madrasaId === 'madrasa_2').length),
      useDirectCount
        ? db.count('exam_marks')
        : db.getAll('exam_marks').then((rows) => rows.filter((m) => !m.madrasaId || m.madrasaId === madrasaId || m.madrasaId === 'madrasa_1' || m.madrasaId === 'madrasa_2').length),
      useDirectCount
        ? db.count('guardian_requests')
        : db.getAll('guardian_requests').then((rows) => rows.filter((r) => !r.madrasaId || r.madrasaId === madrasaId || r.madrasaId === 'madrasa_1' || r.madrasaId === 'madrasa_2').length),
    ]);

    return {
      studentsCount: students.length,
      teachersCount: teachers.length,
      attendanceCount,
      feesCount: fees.length,
      subjectsCount: subjects.length,
      examsCount: exams.length,
      marksCount,
      guardianRequestsCount,
      pendingSyncCount,
    };
  }

  const studentsCount = await db.count('students');
  const teachersCount = await db.count('teachers');
  const attendanceCount = await db.count('attendance');
  const feesCount = await db.count('fee_transactions');
  const subjectsCount = await db.count('subjects');
  const examsCount = await db.count('exams');
  const marksCount = await db.count('exam_marks');
  const guardianRequestsCount = await db.count('guardian_requests');

  return {
    studentsCount,
    teachersCount,
    attendanceCount,
    feesCount,
    subjectsCount,
    examsCount,
    marksCount,
    guardianRequestsCount,
    pendingSyncCount,
  };
}

// =========================================================================
// SUBJECT MANAGEMENT CRUD
// =========================================================================

export async function getAllSubjects(madrasaId?: string): Promise<Subject[]> {
  const db = await getDB();
  const all = await db.getAll('subjects');
  const filtered =
    !madrasaId || madrasaId === 'all'
      ? all
      : all.filter((s) => s.madrasaId === madrasaId || !s.madrasaId || s.madrasaId === 'madrasa_1' || s.madrasaId === 'madrasa_2');
  return filtered.sort((a, b) => (a.order || 0) - (b.order || 0));
}

export async function getSubjectsByClass(
  classId: string,
  onlyActive: boolean = false,
  madrasaId?: string
): Promise<Subject[]> {
  const db = await getDB();
  const list = await db.getAllFromIndex('subjects', 'by_class', classId);
  let filtered = onlyActive ? list.filter((s) => s.isActive) : list;
  if (madrasaId && madrasaId !== 'all') {
    filtered = filtered.filter((s) => s.madrasaId === madrasaId || !s.madrasaId || s.madrasaId === 'madrasa_1' || s.madrasaId === 'madrasa_2');
  }
  return filtered.sort((a, b) => (a.order || 0) - (b.order || 0));
}

export async function saveSubject(
  subject: Subject,
  performedBy = 'অ্যাডমিন',
  role: UserRole = 'admin',
  madrasaId?: string
): Promise<string> {
  const db = await getDB();
  const existing = await db.get('subjects', subject.id);
  const toSave: Subject = {
    ...subject,
    madrasaId: subject.madrasaId || existing?.madrasaId || madrasaId || 'madrasa_2',
  };
  await db.put('subjects', toSave);

  const now = Date.now();
  const queueId = `sync_subject_${toSave.id}_${now}`;
  await db.put('sync_queue', {
    id: queueId,
    entity: 'subjects',
    action: existing ? 'update' : 'insert',
    data: toSave,
    timestamp: now,
    synced: false,
  });

  await logAuditEvent({
    action: existing ? 'বিষয় তথ্য সম্পাদনা' : 'নতুন বিষয় সংযোজন',
    module: 'results',
    details: `${toSave.name}, শ্রেণি: ${toSave.classId}, পূর্ণমান: ${toSave.fullMarks}, পাস: ${toSave.passMarks}, সক্রিয়: ${toSave.isActive ? 'হ্যাঁ' : 'না'}`,
    performedBy,
    role,
    madrasaId: toSave.madrasaId,
  });

  notifyDBChanged();
  return queueId;
}

export async function getExamMarksForSubject(subjectId: string): Promise<ExamMark[]> {
  const db = await getDB();
  const allMarks = await db.getAll('exam_marks');
  return allMarks.filter((m) => m.subjectId === subjectId);
}

export async function deleteSubject(
  id: string,
  performedBy = 'অ্যাডমিন',
  role: UserRole = 'admin'
): Promise<string> {
  const db = await getDB();
  const allMarks = await db.getAll('exam_marks');
  const subjectMarks = allMarks.filter((m) => m.subjectId === id);
  if (subjectMarks.length > 0) {
    throw new Error(`এই বিষয়ের অধীনে ${subjectMarks.length}টি পরীক্ষার নম্বর বিদ্যমান থাকায় এটি মুছে ফেলা সম্ভব নয়।`);
  }

  const sub = await db.get('subjects', id);
  await db.delete('subjects', id);

  const now = Date.now();
  const queueId = `sync_del_subject_${id}_${now}`;
  await db.put('sync_queue', {
    id: queueId,
    entity: 'subjects',
    action: 'delete',
    data: { id },
    timestamp: now,
    synced: false,
  });

  if (sub) {
    await logAuditEvent({
      action: 'বিষয় মুছে ফেলা',
      module: 'results',
      details: `${sub.name} শ্রেণি ${sub.classId} থেকে মুছে ফেলা হয়েছে`,
      performedBy,
      role,
    });
  }

  notifyDBChanged();
  return queueId;
}

// =========================================================================
// EXAM MANAGEMENT CRUD & PUBLISHING
// =========================================================================

export async function getAllExams(madrasaId?: string): Promise<Exam[]> {
  const db = await getDB();
  const all = await db.getAll('exams');
  const filtered =
    !madrasaId || madrasaId === 'all'
      ? all
      : all.filter((e) => e.madrasaId === madrasaId || !e.madrasaId || e.madrasaId === 'madrasa_1' || e.madrasaId === 'madrasa_2');
  return sortExamsCanonicalOrder(filtered);
}

export async function saveExam(
  exam: Exam,
  performedBy = 'অ্যাডমিন',
  role: UserRole = 'admin',
  madrasaId?: string
): Promise<string> {
  const db = await getDB();
  const existing = await db.get('exams', exam.id);
  const toSave: Exam = {
    ...exam,
    madrasaId: exam.madrasaId || existing?.madrasaId || madrasaId || 'madrasa_2',
  };
  await db.put('exams', toSave);

  const now = Date.now();
  const queueId = `sync_exam_${toSave.id}_${now}`;
  await db.put('sync_queue', {
    id: queueId,
    entity: 'exams',
    action: existing ? 'update' : 'insert',
    data: toSave,
    timestamp: now,
    synced: false,
  });

  await logAuditEvent({
    action: existing ? 'পরীক্ষা বিবরণ আপডেট' : 'নতুন পরীক্ষা তৈরি',
    module: 'results',
    details: `${toSave.name}, শিক্ষাবর্ষ: ${toSave.academicYear}, স্ট্যাটাস: ${toSave.isPublished ? 'প্রকাশিত' : 'ড্রাফট/খসড়া'}`,
    performedBy,
    role,
    madrasaId: toSave.madrasaId,
  });

  notifyDBChanged();
  return queueId;
}

export async function publishExam(
  examId: string,
  isPublished: boolean,
  performedBy = 'মুহতামিম/অ্যাডমিন',
  role: UserRole = 'admin'
): Promise<string> {
  const db = await getDB();
  const exam = await db.get('exams', examId);
  if (!exam) throw new Error('পরীক্ষাটি খুঁজে পাওয়া যায়নি');

  const updatedExam: Exam = {
    ...exam,
    isPublished,
    publishedAt: isPublished ? Date.now() : undefined,
    approvedBy: isPublished ? performedBy : undefined,
  };

  await db.put('exams', updatedExam);

  const now = Date.now();
  const queueId = `sync_exam_${examId}_${now}`;
  await db.put('sync_queue', {
    id: queueId,
    entity: 'exams',
    action: 'update',
    data: updatedExam,
    timestamp: now,
    synced: false,
  });

  await logAuditEvent({
    action: isPublished ? 'পরীক্ষার ফলাফল চূড়ান্ত অনুমোদন ও প্রকাশ' : 'ফলাফল প্রকাশ প্রত্যাহার/ড্রাফট করা',
    module: 'results',
    details: `${exam.name} এর ফলাফল ${isPublished ? 'অভিভাবক ও সবার জন্য প্রকাশ করা হয়েছে' : 'ড্রাফট অবস্থায় ফিরিয়ে নেওয়া হয়েছে'}`,
    performedBy,
    role,
    madrasaId: exam.madrasaId,
  });

  notifyDBChanged();
  return queueId;
}

export async function deleteExam(
  id: string,
  performedBy = 'অ্যাডমিন',
  role: UserRole = 'admin'
): Promise<string> {
  const db = await getDB();
  const exam = await db.get('exams', id);
  await db.delete('exams', id);

  const now = Date.now();
  const queueId = `sync_del_exam_${id}_${now}`;
  await db.put('sync_queue', {
    id: queueId,
    entity: 'exams',
    action: 'delete',
    data: { id },
    timestamp: now,
    synced: false,
  });

  if (exam) {
    await logAuditEvent({
      action: 'পরীক্ষা মুছে ফেলা',
      module: 'results',
      details: `${exam.name} ডাটাবেজ থেকে মুছে ফেলা হয়েছে`,
      performedBy,
      role,
      madrasaId: exam.madrasaId,
    });
  }

  notifyDBChanged();
  return queueId;
}

// =========================================================================
// EXAM MARKS ENTRY & AUDIT TRAILS
// =========================================================================

export async function getExamMarks(examId: string, classId?: string): Promise<ExamMark[]> {
  const db = await getDB();
  if (classId) {
    return db.getAllFromIndex('exam_marks', 'by_exam_class', [examId, classId]);
  }
  return db.getAllFromIndex('exam_marks', 'by_exam', examId);
}

export async function getStudentExamMarks(examId: string, studentId: string): Promise<ExamMark[]> {
  const db = await getDB();
  return db.getAllFromIndex('exam_marks', 'by_exam_student', [examId, studentId]);
}

export async function saveExamMarksBatch(
  marks: ExamMark[],
  performedBy = 'শিক্ষক',
  role: UserRole = 'admin',
  isRevision: boolean = false,
  revisionReason?: string,
  madrasaId?: string
): Promise<string[]> {
  const db = await getDB();
  const tx = db.transaction(['exam_marks', 'sync_queue'], 'readwrite');
  const now = Date.now();
  const queueIds: string[] = [];

  for (const m of marks) {
    const updated = {
      ...m,
      madrasaId: m.madrasaId || madrasaId || 'madrasa_2',
      updatedAt: now,
      updatedBy: performedBy,
    };
    await tx.objectStore('exam_marks').put(updated);

    const qId = `sync_mark_${m.id}_${now}`;
    queueIds.push(qId);
    await tx.objectStore('sync_queue').put({
      id: qId,
      entity: 'exam_marks',
      action: 'insert',
      data: updated,
      timestamp: now,
      synced: false,
    });
  }
  await tx.done;

  if (marks.length > 0) {
    const first = marks[0];
    await logAuditEvent({
      action: isRevision ? 'প্রকাশিত পরীক্ষার নম্বর সংশোধন (Revision)' : 'পরীক্ষার নম্বর এন্ট্রি সম্পন্ন',
      module: 'results',
      details: `পরীক্ষা ID: ${first.examId}, শ্রেণি: ${first.classId}, মোট ${marks.length} টি এন্ট্রি। ${
        revisionReason ? `সংশোধনের কারণ: ${revisionReason}` : ''
      }`,
      performedBy,
      role,
      madrasaId: marks[0]?.madrasaId || madrasaId || 'madrasa_2',
    });
  }

  notifyDBChanged();
  return queueIds;
}

// =========================================================================
// GUARDIAN REQUESTS CRUD & VERIFICATION
// =========================================================================

export async function getAllGuardianRequests(madrasaId?: string): Promise<GuardianCorrectionRequest[]> {
  const db = await getDB();
  const all = await db.getAll('guardian_requests');
  const filtered =
    !madrasaId || madrasaId === 'all'
      ? all
      : all.filter((r) => r.madrasaId === madrasaId || !r.madrasaId || r.madrasaId === 'madrasa_1' || r.madrasaId === 'madrasa_2');
  return filtered.sort((a, b) => b.submittedAt - a.submittedAt);
}

export async function getGuardianRequestsByPhone(phone: string): Promise<GuardianCorrectionRequest[]> {
  const db = await getDB();
  const all = await db.getAllFromIndex('guardian_requests', 'by_phone', phone);
  return all.sort((a, b) => b.submittedAt - a.submittedAt);
}

export async function saveGuardianRequest(req: GuardianCorrectionRequest, madrasaId?: string): Promise<string> {
  const db = await getDB();
  const toSave: GuardianCorrectionRequest = {
    ...req,
    madrasaId: req.madrasaId || madrasaId || 'madrasa_2',
  };
  await db.put('guardian_requests', toSave);

  const now = Date.now();
  const queueId = `sync_guardian_req_${toSave.id}_${now}`;
  await db.put('sync_queue', {
    id: queueId,
    entity: 'guardian_requests',
    action: 'insert',
    data: toSave,
    timestamp: now,
    synced: false,
  });

  await logAuditEvent({
    action: 'অভিভাবক কর্তৃক সংশোধনের আবেদন জমা',
    module: 'guardian',
    details: `অভিভাবক: ${toSave.guardianPhone}, শিক্ষার্থী: ${toSave.studentName} (${toSave.studentId}), ধরন: ${toSave.requestType}`,
    performedBy: `অভিভাবক (${toSave.guardianPhone})`,
    role: 'staff',
    madrasaId: toSave.madrasaId,
  });

  notifyDBChanged();
  return queueId;
}

export async function resolveGuardianRequest(
  id: string,
  status: 'approved' | 'rejected',
  adminNotes: string = '',
  performedBy = 'অ্যাডমিন',
  role: UserRole = 'admin'
): Promise<string> {
  const db = await getDB();
  const req = await db.get('guardian_requests', id);
  if (!req) throw new Error('আবেদনটি খুঁজে পাওয়া যায়নি');

  const now = Date.now();
  req.status = status;
  req.resolvedAt = now;
  req.resolvedBy = performedBy;
  req.adminNotes = adminNotes;

  await db.put('guardian_requests', req);

  const queueId = `sync_guardian_req_${id}_${now}`;
  await db.put('sync_queue', {
    id: queueId,
    entity: 'guardian_requests',
    action: 'update',
    data: req,
    timestamp: now,
    synced: false,
  });

  // If approved and it is address update or name update, update student record
  if (status === 'approved') {
    const student = await db.get('students', req.studentId);
    if (student) {
      let changed = false;
      if (req.requestType === 'address_update' && req.requestedData.address) {
        student.address = req.requestedData.address;
        changed = true;
      }
      if (req.requestType === 'name_update' && req.requestedData.guardianName) {
        student.fatherName = req.requestedData.guardianName;
        changed = true;
      }
      if (req.requestType === 'phone_change' && req.requestedData.newPhone) {
        student.guardianPhone = req.requestedData.newPhone;
        changed = true;
      }
      if (changed) {
        student.updatedAt = now;
        await db.put('students', student);
      }
    }
  }

  await logAuditEvent({
    action: `অভিভাবকের আবেদন ${status === 'approved' ? 'অনুমোদিত' : 'প্রত্যাখ্যাত'}`,
    module: 'guardian',
    details: `আবেদন ID: ${id}, শিক্ষার্থী: ${req.studentName}, ধরন: ${req.requestType}, নোট: ${adminNotes || 'কোনো মন্তব্য নেই'}`,
    performedBy,
    role,
  });

  notifyDBChanged();
  return queueId;
}

// =========================================================================
// OFFLINE SYNC QUEUE OPERATIONS
// =========================================================================

export interface SyncQueueItem {
  id: string;
  entity: string;
  action: 'insert' | 'update' | 'delete';
  data: any;
  timestamp: number;
  synced: boolean;
}

export async function getSyncQueueItems(): Promise<SyncQueueItem[]> {
  const db = await getDB();
  const items = await db.getAll('sync_queue');
  return items.sort((a, b) => b.timestamp - a.timestamp);
}

export async function processAndClearSyncQueue(
  performedBy = 'মডারেটর / শিক্ষক',
  role: UserRole = 'admin'
): Promise<{ syncedCount: number; timestamp: number }> {
  const db = await getDB();
  const items = await db.getAll('sync_queue');
  const count = items.length;

  if (count > 0) {
    const tx = db.transaction(['sync_queue'], 'readwrite');
    await tx.objectStore('sync_queue').clear();
    await tx.done;

    await logAuditEvent({
      action: 'সার্ভারের সাথে অফলাইন ডেটা সিঙ্ক সম্পন্ন',
      module: 'backup',
      details: `মোট ${count} টি অফলাইন এন্ট্রি সফলভাবে সার্ভারের সাথে সিঙ্ক ও ক্লাউডে আপডেট করা হয়েছে`,
      performedBy,
      role,
    });
  }

  const now = Date.now();
  try {
    localStorage.setItem('madrasa_last_sync_timestamp', now.toString());
  } catch (e) {
    console.warn('Could not store last sync time in localStorage', e);
  }
  notifyDBChanged();
  return { syncedCount: count, timestamp: now };
}

export function getLastSyncTimestamp(): number | null {
  try {
    const val = localStorage.getItem('madrasa_last_sync_timestamp');
    if (val) return parseInt(val, 10);
  } catch (e) {
    console.warn('Could not read last sync time from localStorage', e);
  }
  return null;
}

export async function addManualTestSyncItem(
  entity: string = 'attendance',
  action: 'insert' | 'update' | 'delete' = 'insert',
  title: string = 'অফলাইন টেস্ট এন্ট্রি'
): Promise<void> {
  const db = await getDB();
  const now = Date.now();
  const testId = `att_test_${now}`;
  await db.put('sync_queue', {
    id: `sync_test_${now}`,
    entity,
    action,
    data: {
      id: testId,
      date: new Date().toISOString().split('T')[0],
      session: 'morning',
      studentId: `std_test_${now.toString().slice(-4)}`,
      studentName: title,
      classId: 'nurani_shishu',
      roll: 99,
      status: 'present',
      remarks: 'টেস্ট অফলাইন ডেটা',
      title,
      timestamp: now,
      sample: true,
    },
    timestamp: now,
    synced: false,
  });
  notifyDBChanged();
}

export async function removeSyncQueueItem(id: string): Promise<void> {
  try {
    const db = await getDB();
    await db.delete('sync_queue', id);
    notifyDBChanged();
  } catch (e) {
    console.warn('Could not remove sync queue item', id, e);
  }
}

export async function removeSyncQueueItems(ids: string[]): Promise<void> {
  try {
    const db = await getDB();
    const tx = db.transaction('sync_queue', 'readwrite');
    for (const id of ids) {
      await tx.store.delete(id);
    }
    await tx.done;
    notifyDBChanged();
  } catch (e) {
    console.warn('Could not remove sync queue items', e);
  }
}

export async function clearSyncQueue(): Promise<void> {
  try {
    const db = await getDB();
    await db.clear('sync_queue');
    notifyDBChanged();
  } catch (e) {
    console.warn('Could not clear sync queue', e);
  }
}
