import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  getDocs,
  getDoc,
  writeBatch,
  onSnapshot,
  query,
  where,
  limit,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  Student,
  Teacher,
  ExamMark,
  AttendanceRecord,
  FeeTransaction,
  Subject,
  Exam,
  SchoolSettings,
  GuardianCorrectionRequest,
  TeacherAttendanceRecord,
  SessionType,
  Madrasa,
} from '../types';
import { getDB, getSyncQueueItems, removeSyncQueueItems } from './indexedDB';
import { DEFAULT_SETTINGS } from './initialData';

// Quota exceeded tracking (transient in-memory only, never persisted across reloads)
let quotaExceededDetected = false;

// Clear any stale sessionStorage or localStorage quota flags from earlier versions
try {
  if (typeof window !== 'undefined') {
    window.sessionStorage?.removeItem('firestore_quota_exceeded');
    window.localStorage?.removeItem('firestore_quota_exceeded');
  }
} catch (e) {
  // ignore
}

export function isFirestoreQuotaExceeded(): boolean {
  return quotaExceededDetected;
}

export function resetFirestoreQuotaExceeded(): void {
  quotaExceededDetected = false;
  try {
    if (typeof window !== 'undefined') {
      window.sessionStorage?.removeItem('firestore_quota_exceeded');
      window.localStorage?.removeItem('firestore_quota_exceeded');
    }
  } catch (e) {
    // ignore
  }
}

export function checkIsQuotaError(err: unknown): boolean {
  if (!err) return false;
  const msg = err instanceof Error ? err.message : String(err);
  if (
    msg.includes('Quota limit exceeded') ||
    msg.includes('Quota exceeded') ||
    msg.includes('Free daily read units') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('quota metric')
  ) {
    quotaExceededDetected = true;
    return true;
  }
  return false;
}

/**
 * Recursively removes keys with `undefined` values and cleans array items.
 * Guarantees that Firestore setDoc or batch.set never throws:
 * "Unsupported field value: undefined"
 */
export function sanitizeForFirestore<T>(data: T): T {
  if (data === undefined) {
    return null as unknown as T;
  }
  if (data === null || typeof data !== 'object') {
    return data;
  }
  if (data instanceof Date) {
    return data;
  }
  if (Array.isArray(data)) {
    return data
      .filter((item) => item !== undefined)
      .map((item) => sanitizeForFirestore(item)) as unknown as T;
  }

  const cleaned: Record<string, any> = {};
  for (const [key, value] of Object.entries(data)) {
    if (value !== undefined) {
      cleaned[key] = sanitizeForFirestore(value);
    }
  }
  return cleaned as T;
}

// ============================================================================
// 1. STUDENTS COLLECTION (/students/{id})
// ============================================================================

export async function saveStudentToFirestore(student: Student): Promise<void> {
  const path = `students/${student.id}`;
  try {
    const cleaned = sanitizeForFirestore({
      ...student,
      updatedAt: Date.now(),
    });
    await setDoc(doc(db, 'students', student.id), cleaned);
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteStudentFromFirestore(id: string): Promise<void> {
  const path = `students/${id}`;
  try {
    await deleteDoc(doc(db, 'students', id));
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function getStudentsFromFirestore(): Promise<Student[]> {
  const path = 'students';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs.map((d) => d.data() as Student);
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

export async function getUpdatedStudentsFromFirestore(sinceTimestamp: number): Promise<Student[]> {
  const path = 'students';
  try {
    const q = query(
      collection(db, path),
      where('updatedAt', '>', sinceTimestamp),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Student);
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}


// ============================================================================
// 2. TEACHERS COLLECTION (/teachers/{id})
// ============================================================================

export async function saveTeacherToFirestore(teacher: Teacher): Promise<void> {
  const path = `teachers/${teacher.id}`;
  try {
    const teacherData = {
      ...teacher,
      account: teacher.account
        ? {
            ...teacher.account,
            lastLogin: teacher.account.lastLogin || null,
          }
        : undefined,
      updatedAt: Date.now(),
    };
    const cleaned = sanitizeForFirestore(teacherData);
    await setDoc(doc(db, 'teachers', teacher.id), cleaned);
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteTeacherFromFirestore(id: string): Promise<void> {
  const path = `teachers/${id}`;
  try {
    await deleteDoc(doc(db, 'teachers', id));
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function getTeachersFromFirestore(): Promise<Teacher[]> {
  const path = 'teachers';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs.map((d) => d.data() as Teacher);
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

// ============================================================================
// 3. EXAM MARKS COLLECTION (/exam_marks/{id})
// ============================================================================

export async function saveExamMarksBatchToFirestore(marks: ExamMark[]): Promise<void> {
  const path = 'exam_marks';
  const validMarks = (marks || []).filter(Boolean);
  if (validMarks.length === 0) return;

  try {
    const batch = writeBatch(db);
    validMarks.forEach((mark, idx) => {
      const docId = mark.id || `${mark.examId || 'exam'}_${mark.studentId || 'std'}_${mark.subjectId || idx}`;
      const docRef = doc(db, 'exam_marks', docId);
      const cleaned = sanitizeForFirestore({
        ...mark,
        id: docId,
        updatedAt: Date.now(),
      });
      batch.set(docRef, cleaned, { merge: true });
    });
    await batch.commit();
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function getAllExamMarksFromFirestore(limitCount: number = 200): Promise<ExamMark[]> {
  const path = 'exam_marks';
  try {
    const q = query(collection(db, path), limit(limitCount));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ExamMark);
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

export async function getExamMarksFromFirestore(examId?: string, classId?: string): Promise<ExamMark[]> {
  const path = 'exam_marks';
  try {
    const snap = await getDocs(collection(db, path));
    let results = snap.docs.map((d) => d.data() as ExamMark);
    if (examId) results = results.filter((m) => m.examId === examId);
    if (classId) results = results.filter((m) => m.classId === classId);
    return results;
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

export async function deleteExamMarkFromFirestore(id: string): Promise<void> {
  const path = `exam_marks/${id}`;
  try {
    await deleteDoc(doc(db, 'exam_marks', id));
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// 4. ATTENDANCE COLLECTION (/attendance/{id})
// ============================================================================

export async function saveAttendanceBatchToFirestore(records: AttendanceRecord[]): Promise<void> {
  const path = 'attendance';
  const validRecords = (records || []).filter(Boolean);
  if (validRecords.length === 0) return;

  try {
    const batch = writeBatch(db);
    validRecords.forEach((rec, idx) => {
      const docId =
        rec.id ||
        (rec.date && rec.studentId
          ? `${rec.date}_${rec.session || 'morning'}_${rec.studentId}`
          : `att_${Date.now()}_${idx}`);
      const cleaned = sanitizeForFirestore({
        ...rec,
        id: docId,
        updatedAt: Date.now(),
      });
      const docRef = doc(db, 'attendance', docId);
      batch.set(docRef, cleaned, { merge: true });
    });
    await batch.commit();
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function getAttendanceForDateFromFirestore(date: string): Promise<AttendanceRecord[]> {
  const path = 'attendance';
  try {
    const q = query(collection(db, path), where('date', '==', date));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AttendanceRecord);
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

export async function getAttendanceByDateAndClassFromFirestore(
  date: string,
  classId: string,
  session: SessionType
): Promise<AttendanceRecord[]> {
  const path = 'attendance';
  try {
    const q = query(
      collection(db, path),
      where('date', '==', date),
      where('classId', '==', classId),
      where('session', '==', session)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AttendanceRecord);
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

export async function getAttendanceForMonthFromFirestore(monthYear: string): Promise<AttendanceRecord[]> {
  const path = 'attendance';
  try {
    const startDate = `${monthYear}-01`;
    const endDate = `${monthYear}-31\uf8ff`;
    const q = query(
      collection(db, path),
      where('date', '>=', startDate),
      where('date', '<=', endDate)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AttendanceRecord);
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

export async function getTeacherAttendanceForMonthFromFirestore(monthYear: string): Promise<TeacherAttendanceRecord[]> {
  const path = 'teacher_attendance';
  try {
    const startDate = `${monthYear}-01`;
    const endDate = `${monthYear}-31\uf8ff`;
    const q = query(
      collection(db, path),
      where('date', '>=', startDate),
      where('date', '<=', endDate)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as TeacherAttendanceRecord);
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

export async function uploadAllLocalAttendanceToFirestore(options?: {
  monthYear?: string;
  forceAll?: boolean;
}): Promise<{
  uploadedStudentAttendance: number;
  uploadedTeacherAttendance: number;
}> {
  const result = { uploadedStudentAttendance: 0, uploadedTeacherAttendance: 0 };
  const monthYear = options?.monthYear?.trim();
  const forceAll = !!options?.forceAll;

  // Prevent re-uploading entire attendance history on every startup/sync once migrated
  if (!monthYear && !forceAll) {
    try {
      if (typeof window !== 'undefined' && window.localStorage?.getItem('madrasa_attendance_migrated_v1') === 'true') {
        return result;
      }
    } catch {
      // ignore storage access issues
    }
  }

  try {
    const dbLocal = await getDB();

    // 1. Student attendance (scoped by monthYear index range when specified)
    const allAtt = monthYear
      ? await dbLocal.getAllFromIndex('attendance', 'by_date', IDBKeyRange.bound(`${monthYear}-00`, `${monthYear}-32`))
      : await dbLocal.getAll('attendance');
    const validAtt = (allAtt || []).filter(
      (a) => a && a.date && a.studentId && !a.studentId.startsWith('TAL-') && !a.studentId.startsWith('demo_')
    );
    if (validAtt.length > 0) {
      const chunkSize = 400;
      for (let i = 0; i < validAtt.length; i += chunkSize) {
        const chunk = validAtt.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        chunk.forEach((rec, idx) => {
          const docId =
            rec.id ||
            `${rec.date}_${rec.session || 'morning'}_${rec.studentId}` ||
            `att_${Date.now()}_${idx}`;
          const cleaned = sanitizeForFirestore({
            ...rec,
            id: docId,
            madrasaId: rec.madrasaId || 'madrasa_2',
            updatedAt: rec.timestamp || Date.now(),
          });
          batch.set(doc(db, 'attendance', docId), cleaned, { merge: true });
        });
        await batch.commit();
        result.uploadedStudentAttendance += chunk.length;
      }
    }

    // 2. Teacher attendance (scoped by monthYear index range when specified)
    const allTeacherAtt = monthYear
      ? await dbLocal.getAllFromIndex('teacher_attendance', 'by_date', IDBKeyRange.bound(`${monthYear}-00`, `${monthYear}-32`))
      : await dbLocal.getAll('teacher_attendance');
    const validTeacherAtt = (allTeacherAtt || []).filter((a) => a && a.date && a.teacherId);
    if (validTeacherAtt.length > 0) {
      const chunkSize = 400;
      for (let i = 0; i < validTeacherAtt.length; i += chunkSize) {
        const chunk = validTeacherAtt.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        chunk.forEach((rec, idx) => {
          const docId = rec.id || `t_att_${rec.date}_${rec.teacherId || idx}`;
          const cleaned = sanitizeForFirestore({
            ...rec,
            id: docId,
            madrasaId: rec.madrasaId || 'madrasa_2',
            updatedAt: Date.now(),
          });
          batch.set(doc(db, 'teacher_attendance', docId), cleaned, { merge: true });
        });
        await batch.commit();
        result.uploadedTeacherAttendance += chunk.length;
      }
    }

    if (!monthYear) {
      try {
        if (typeof window !== 'undefined') {
          window.localStorage?.setItem('madrasa_attendance_migrated_v1', 'true');
        }
      } catch {
        // ignore
      }
    }
  } catch (e) {
    console.warn('uploadAllLocalAttendanceToFirestore notice:', e);
  }
  return result;
}

export async function getAllAttendanceFromFirestore(limitCount: number = 100): Promise<AttendanceRecord[]> {
  const path = 'attendance';
  try {
    const q = query(collection(db, path), limit(limitCount));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AttendanceRecord);
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

export async function deleteAttendanceFromFirestore(id: string): Promise<void> {
  const path = `attendance/${id}`;
  try {
    await deleteDoc(doc(db, 'attendance', id));
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// 4b. TEACHER ATTENDANCE COLLECTION (/teacher_attendance/{id})
// ============================================================================

export async function saveTeacherAttendanceBatchToFirestore(records: TeacherAttendanceRecord[]): Promise<void> {
  const path = 'teacher_attendance';
  const validRecords = (records || []).filter(Boolean);
  if (validRecords.length === 0) return;

  try {
    const batch = writeBatch(db);
    validRecords.forEach((rec, idx) => {
      const docId = rec.id || `t_att_${rec.date || 'date'}_${rec.teacherId || idx}`;
      const docRef = doc(db, 'teacher_attendance', docId);
      const cleaned = sanitizeForFirestore({
        ...rec,
        id: docId,
        updatedAt: Date.now(),
      });
      batch.set(docRef, cleaned, { merge: true });
    });
    await batch.commit();
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function getAllTeacherAttendanceFromFirestore(): Promise<TeacherAttendanceRecord[]> {
  const path = 'teacher_attendance';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs.map((d) => d.data() as TeacherAttendanceRecord);
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

// ============================================================================
// 5. FEE TRANSACTIONS COLLECTION (/fee_transactions/{id})
// ============================================================================

export async function saveFeeTransactionToFirestore(fee: FeeTransaction): Promise<void> {
  const fId = fee.id || `fee_${Date.now()}`;
  const path = `fee_transactions/${fId}`;
  try {
    const cleaned = sanitizeForFirestore({ ...fee, id: fId });
    await setDoc(doc(db, 'fee_transactions', fId), cleaned);
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteFeeTransactionFromFirestore(id: string): Promise<void> {
  const path = `fee_transactions/${id}`;
  try {
    await deleteDoc(doc(db, 'fee_transactions', id));
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function getAllFeeTransactionsFromFirestore(limitCount: number = 100): Promise<FeeTransaction[]> {
  const path = 'fee_transactions';
  try {
    const q = query(collection(db, path), limit(limitCount));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as FeeTransaction);
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

export async function getUpdatedFeesFromFirestore(sinceTimestamp: number): Promise<FeeTransaction[]> {
  const path = 'fee_transactions';
  try {
    const q = query(
      collection(db, path),
      where('timestamp', '>', sinceTimestamp),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as FeeTransaction);
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

// ============================================================================
// 6. SUBJECTS COLLECTION (/subjects/{id})
// ============================================================================

export async function saveSubjectToFirestore(subject: Subject): Promise<void> {
  const sId = subject.id || `sub_${Date.now()}`;
  const path = `subjects/${sId}`;
  try {
    const cleaned = sanitizeForFirestore({ ...subject, id: sId });
    await setDoc(doc(db, 'subjects', sId), cleaned);
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSubjectFromFirestore(id: string): Promise<void> {
  const path = `subjects/${id}`;
  try {
    await deleteDoc(doc(db, 'subjects', id));
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function getAllSubjectsFromFirestore(): Promise<Subject[]> {
  const path = 'subjects';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs.map((d) => d.data() as Subject);
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

// ============================================================================
// 7. EXAMS COLLECTION (/exams/{id})
// ============================================================================

export async function saveExamToFirestore(exam: Exam): Promise<void> {
  const exId = exam.id || `exam_${Date.now()}`;
  const path = `exams/${exId}`;
  try {
    const cleaned = sanitizeForFirestore({ ...exam, id: exId });
    await setDoc(doc(db, 'exams', exId), cleaned);
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteExamFromFirestore(id: string): Promise<void> {
  const path = `exams/${id}`;
  try {
    await deleteDoc(doc(db, 'exams', id));
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function getAllExamsFromFirestore(): Promise<Exam[]> {
  const path = 'exams';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs.map((d) => d.data() as Exam);
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

// ============================================================================
// 8. SETTINGS COLLECTION (/settings/school_settings_{id})
// ============================================================================

export async function saveSettingsToFirestore(settings: SchoolSettings, targetMadrasaId?: string): Promise<void> {
  const mId = targetMadrasaId || settings.madrasaId || 'madrasa_2';
  const path = `settings/school_settings_${mId}`;
  try {
    const toSave: SchoolSettings = sanitizeForFirestore({ ...settings, madrasaId: mId });
    await setDoc(doc(db, 'settings', `school_settings_${mId}`), toSave);
    await setDoc(doc(db, 'settings', 'school_settings'), toSave);
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function getSettingsFromFirestore(targetMadrasaId: string = 'madrasa_2'): Promise<SchoolSettings | null> {
  const path = `settings/school_settings_${targetMadrasaId}`;
  try {
    const snap = await getDoc(doc(db, 'settings', `school_settings_${targetMadrasaId}`));
    if (snap.exists()) {
      return snap.data() as SchoolSettings;
    }
    const snapLegacy = await getDoc(doc(db, 'settings', 'school_settings'));
    if (snapLegacy.exists()) {
      return snapLegacy.data() as SchoolSettings;
    }
    return null;
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

// ============================================================================
// 9. GUARDIAN REQUESTS COLLECTION (/guardian_requests/{id})
// ============================================================================

export async function saveGuardianRequestToFirestore(req: GuardianCorrectionRequest): Promise<void> {
  const reqId = req.id || `req_${Date.now()}`;
  const path = `guardian_requests/${reqId}`;
  try {
    const cleaned = sanitizeForFirestore({ ...req, id: reqId });
    await setDoc(doc(db, 'guardian_requests', reqId), cleaned);
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function getAllGuardianRequestsFromFirestore(): Promise<GuardianCorrectionRequest[]> {
  const path = 'guardian_requests';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs.map((d) => d.data() as GuardianCorrectionRequest);
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

export async function deleteGuardianRequestFromFirestore(id: string): Promise<void> {
  const path = `guardian_requests/${id}`;
  try {
    await deleteDoc(doc(db, 'guardian_requests', id));
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// 9b. MADRASAS COLLECTION (/madrasas/{id})
// ============================================================================

export async function saveMadrasaToFirestore(madrasa: Madrasa): Promise<void> {
  const mId = madrasa.id || `madrasa_${Date.now()}`;
  const path = `madrasas/${mId}`;
  try {
    const cleaned = sanitizeForFirestore({
      ...madrasa,
      id: mId,
      updatedAt: Date.now(),
    });
    await setDoc(doc(db, 'madrasas', mId), cleaned);
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteMadrasaFromFirestore(id: string): Promise<void> {
  const path = `madrasas/${id}`;
  try {
    await deleteDoc(doc(db, 'madrasas', id));
    try {
      await deleteDoc(doc(db, 'settings', `school_settings_${id}`));
    } catch (e) {
      // ignore
    }
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function getAllMadrasasFromFirestore(): Promise<Madrasa[]> {
  const path = 'madrasas';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs.map((d) => d.data() as Madrasa);
  } catch (error) {
    checkIsQuotaError(error);
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

// ============================================================================
// 10. OFFLINE QUEUE FLUSH TO FIRESTORE
// ============================================================================

export async function pushPendingSyncQueueToFirestore(): Promise<number> {
  const pendingItems = await getSyncQueueItems();
  if (pendingItems.length === 0) return 0;

  let pushedCount = 0;
  const processedIds: string[] = [];

  // Coalesce batchable inserts so offline attendance/marks flush in 1 batch instead of N round-trips
  const batchedAttendanceRecords: AttendanceRecord[] = [];
  const batchedAttendanceQueueIds: string[] = [];
  const batchedTeacherAttRecords: TeacherAttendanceRecord[] = [];
  const batchedTeacherAttQueueIds: string[] = [];
  const batchedExamMarks: ExamMark[] = [];
  const batchedExamMarksQueueIds: string[] = [];

  for (const item of pendingItems) {
    try {
      if (!item || !item.entity) {
        if (item?.id) processedIds.push(item.id);
        continue;
      }

      if (item.entity === 'attendance' && item.action !== 'delete' && item.data) {
        const rawRecs = Array.isArray(item.data) ? item.data : [item.data];
        rawRecs.forEach((r: any, idx: number) => {
          const docId =
            r.id ||
            (r.date && r.studentId
              ? `${r.date}_${r.session || 'morning'}_${r.studentId}`
              : `att_${item.id || Date.now()}_${idx}`);
          batchedAttendanceRecords.push({
            ...r,
            id: docId,
            date: r.date || new Date().toISOString().split('T')[0],
            session: r.session || 'morning',
            studentId: r.studentId || 'sample_student',
            studentName: r.studentName || r.title || 'উপস্থিত শিক্ষার্থী',
            classId: r.classId || 'nurani_shishu',
            roll: r.roll || 1,
            status: r.status || 'present',
            remarks: r.remarks || '',
            updatedAt: Date.now(),
          });
        });
        batchedAttendanceQueueIds.push(item.id);
        continue;
      }

      if (item.entity === 'teacher_attendance' && item.action !== 'delete' && item.data) {
        const rawRecs = Array.isArray(item.data) ? item.data : [item.data];
        rawRecs.forEach((r: any, idx: number) => {
          batchedTeacherAttRecords.push({
            ...r,
            id: r.id || `t_att_${r.date || 'date'}_${r.teacherId || idx}`,
            updatedAt: Date.now(),
          });
        });
        batchedTeacherAttQueueIds.push(item.id);
        continue;
      }

      if (item.entity === 'exam_marks' && item.action !== 'delete' && item.data) {
        const marks = Array.isArray(item.data) ? item.data : [item.data];
        batchedExamMarks.push(...marks);
        batchedExamMarksQueueIds.push(item.id);
        continue;
      }

      if (item.entity === 'students') {
        if (item.action === 'delete') {
          if (item.data?.id) await deleteStudentFromFirestore(item.data.id);
        } else if (item.data) {
          const sId = item.data.id || `student_${Date.now()}`;
          await saveStudentToFirestore({ ...item.data, id: sId });
        }
      } else if (item.entity === 'teachers') {
        if (item.action === 'delete') {
          if (item.data?.id) await deleteTeacherFromFirestore(item.data.id);
        } else if (item.data) {
          const tId = item.data.id || `teacher_${Date.now()}`;
          await saveTeacherToFirestore({ ...item.data, id: tId });
        }
      } else if (item.entity === 'fee_transactions') {
        if (item.action === 'delete') {
          if (item.data?.id) await deleteFeeTransactionFromFirestore(item.data.id);
        } else if (item.data) {
          const fId = item.data.id || `fee_${Date.now()}`;
          await saveFeeTransactionToFirestore({ ...item.data, id: fId });
        }
      } else if (item.entity === 'attendance') {
        if (item.action === 'delete' && item.data?.id) {
          await deleteAttendanceFromFirestore(item.data.id);
        }
      } else if (item.entity === 'subjects') {
        if (item.action === 'delete') {
          if (item.data?.id) await deleteSubjectFromFirestore(item.data.id);
        } else if (item.data) {
          const subId = item.data.id || `sub_${Date.now()}`;
          await saveSubjectToFirestore({ ...item.data, id: subId });
        }
      } else if (item.entity === 'exams') {
        if (item.action === 'delete') {
          if (item.data?.id) await deleteExamFromFirestore(item.data.id);
        } else if (item.data) {
          const exId = item.data.id || `exam_${Date.now()}`;
          await saveExamToFirestore({ ...item.data, id: exId });
        }
      } else if (item.entity === 'settings') {
        if (item.data) {
          const mId = item.data?.madrasaId || 'madrasa_2';
          await saveSettingsToFirestore(item.data, mId);
        }
      } else if (item.entity === 'guardian_requests') {
        if (item.data) {
          const reqId = item.data.id || `req_${Date.now()}`;
          await saveGuardianRequestToFirestore({ ...item.data, id: reqId });
        }
      } else if (item.entity === 'madrasas') {
        if (item.action === 'delete') {
          if (item.data?.id) await deleteMadrasaFromFirestore(item.data.id);
        } else if (item.data) {
          const mId = item.data.id || `madrasa_${Date.now()}`;
          await saveMadrasaToFirestore({ ...item.data, id: mId });
        }
      }
      processedIds.push(item.id);
      pushedCount++;
    } catch (err: any) {
      console.warn(`Failed to push queue item ${item.id} to Firestore:`, err);
      if (checkIsQuotaError(err)) {
        break;
      }
      const errStr = String(err?.message || err);
      // Prune corrupt items from queue so they don't deadlock the user forever
      if (
        errStr.includes('Document ID must be') ||
        errStr.includes('Invalid document reference') ||
        errStr.includes('Function setDoc()') ||
        errStr.includes('Unsupported field value') ||
        errStr.includes('empty path')
      ) {
        console.warn(`Discarding malformed queue item ${item.id} to prevent deadlock:`, err);
        processedIds.push(item.id);
      }
    }
  }

  // Flush coalesced attendance batch
  if (batchedAttendanceRecords.length > 0) {
    try {
      const chunkSize = 400;
      for (let i = 0; i < batchedAttendanceRecords.length; i += chunkSize) {
        await saveAttendanceBatchToFirestore(batchedAttendanceRecords.slice(i, i + chunkSize));
      }
      processedIds.push(...batchedAttendanceQueueIds);
      pushedCount += batchedAttendanceQueueIds.length;
    } catch (err: any) {
      console.warn('Failed to flush coalesced attendance batch:', err);
    }
  }

  // Flush coalesced teacher attendance batch
  if (batchedTeacherAttRecords.length > 0) {
    try {
      const chunkSize = 400;
      for (let i = 0; i < batchedTeacherAttRecords.length; i += chunkSize) {
        await saveTeacherAttendanceBatchToFirestore(batchedTeacherAttRecords.slice(i, i + chunkSize));
      }
      processedIds.push(...batchedTeacherAttQueueIds);
      pushedCount += batchedTeacherAttQueueIds.length;
    } catch (err: any) {
      console.warn('Failed to flush coalesced teacher attendance batch:', err);
    }
  }

  // Flush coalesced exam marks batch
  if (batchedExamMarks.length > 0) {
    try {
      const chunkSize = 400;
      for (let i = 0; i < batchedExamMarks.length; i += chunkSize) {
        await saveExamMarksBatchToFirestore(batchedExamMarks.slice(i, i + chunkSize));
      }
      processedIds.push(...batchedExamMarksQueueIds);
      pushedCount += batchedExamMarksQueueIds.length;
    } catch (err: any) {
      console.warn('Failed to flush coalesced exam marks batch:', err);
    }
  }

  if (processedIds.length > 0) {
    await removeSyncQueueItems(processedIds);
  }

  return pushedCount;
}

// ============================================================================
// 11. PULL ALL CLOUD DATA TO INDEXEDDB
// ============================================================================

export async function pullAllCloudDataToIndexedDB(): Promise<{
  totalPulled: number;
  students: number;
  teachers: number;
  subjects: number;
  exams: number;
  fees: number;
  marks: number;
  attendance: number;
}> {
  const dbLocal = await getDB();
  const result = {
    totalPulled: 0,
    students: 0,
    teachers: 0,
    subjects: 0,
    exams: 0,
    fees: 0,
    marks: 0,
    attendance: 0,
  };

  const pendingItems = await getSyncQueueItems();
  const pendingSet = new Set(pendingItems.map((p) => `${p.entity}_${p.data?.id || ''}`));

  // 1. Students
  try {
    const cloudStudents = await getStudentsFromFirestore();
    if (cloudStudents.length > 0) {
      const cloudIdSet = new Set(cloudStudents.map((s) => s.id));
      const tx = dbLocal.transaction('students', 'readwrite');

      // Purge any local student not in cloud (e.g. demo TAL- students or deleted students)
      // provided they are not waiting in the pending offline sync queue
      const existingLocal = await tx.store.getAll();
      for (const ls of existingLocal) {
        if (!cloudIdSet.has(ls.id) && !pendingSet.has(`students_${ls.id}`)) {
          await tx.store.delete(ls.id);
        }
      }

      for (const s of cloudStudents) {
        if (!pendingSet.has(`students_${s.id}`)) {
          // All existing student records belong to Unit 2 (madrasa_2)
          const targetMadrasa = !s.madrasaId || s.madrasaId === 'madrasa_1' ? 'madrasa_2' : s.madrasaId;
          const targetClass = s.classId === 'class_1791796309137' ? 'nurani_shishu' : s.classId;
          const targetStatus = s.status || 'active';
          await tx.store.put({ ...s, madrasaId: targetMadrasa, classId: targetClass, status: targetStatus });
          result.students++;
        }
      }
      await tx.done;
    }
  } catch (e) {
    if (checkIsQuotaError(e)) return result;
    console.warn('Error pulling students from Firestore:', e);
  }

  // 2. Teachers
  try {
    const cloudTeachers = await getTeachersFromFirestore();
    if (cloudTeachers.length > 0) {
      const tx = dbLocal.transaction('teachers', 'readwrite');
      for (const t of cloudTeachers) {
        if (!pendingSet.has(`teachers_${t.id}`)) {
          // All 5 existing teachers belong to Unit 2 (madrasa_2)
          const targetMadrasa = !t.madrasaId || t.madrasaId === 'madrasa_1' ? 'madrasa_2' : t.madrasaId;
          await tx.store.put({ ...t, madrasaId: targetMadrasa });
          result.teachers++;
        }
      }
      await tx.done;
    }
  } catch (e) {
    console.warn('Error pulling teachers from Firestore:', e);
  }

  // 3. Subjects
  try {
    const cloudSubjects = await getAllSubjectsFromFirestore();
    if (cloudSubjects.length > 0) {
      const tx = dbLocal.transaction('subjects', 'readwrite');
      for (const s of cloudSubjects) {
        if (!pendingSet.has(`subjects_${s.id}`)) {
          await tx.store.put(s);
          result.subjects++;
        }
      }
      await tx.done;
    }
  } catch (e) {
    console.warn('Error pulling subjects from Firestore:', e);
  }

  // 4. Exams
  try {
    const cloudExams = await getAllExamsFromFirestore();
    if (cloudExams.length > 0) {
      const tx = dbLocal.transaction('exams', 'readwrite');
      for (const ex of cloudExams) {
        if (!pendingSet.has(`exams_${ex.id}`)) {
          await tx.store.put(ex);
          result.exams++;
        }
      }
      await tx.done;
    }
  } catch (e) {
    console.warn('Error pulling exams from Firestore:', e);
  }

  // 5. Fee Transactions
  try {
    const cloudFees = await getAllFeeTransactionsFromFirestore();
    if (cloudFees.length > 0) {
      const tx = dbLocal.transaction('fee_transactions', 'readwrite');
      for (const f of cloudFees) {
        if (!pendingSet.has(`fee_transactions_${f.id}`)) {
          await tx.store.put(f);
          result.fees++;
        }
      }
      await tx.done;
    }
  } catch (e) {
    console.warn('Error pulling fee transactions from Firestore:', e);
  }

  // 6. Exam Marks
  try {
    const cloudMarks = await getAllExamMarksFromFirestore();
    if (cloudMarks.length > 0) {
      const tx = dbLocal.transaction('exam_marks', 'readwrite');
      for (const m of cloudMarks) {
        if (!pendingSet.has(`exam_marks_${m.id}`)) {
          await tx.store.put(m);
          result.marks++;
        }
      }
      await tx.done;
    }
  } catch (e) {
    console.warn('Error pulling marks from Firestore:', e);
  }

  // 7. Attendance (Only pull today's attendance to avoid reading thousands of historical documents)
  try {
    const today = new Date().toISOString().slice(0, 10);
    const cloudAtt = await getAttendanceForDateFromFirestore(today);
    if (cloudAtt.length > 0) {
      const tx = dbLocal.transaction('attendance', 'readwrite');
      for (const a of cloudAtt) {
        if (!pendingSet.has(`attendance_${a.id}`)) {
          await tx.store.put(a);
          result.attendance++;
        }
      }
      await tx.done;
    }
  } catch (e) {
    console.warn('Error pulling attendance from Firestore:', e);
  }

  // 8. Settings
  try {
    const snap = await getDocs(collection(db, 'settings'));
    if (!snap.empty) {
      for (const d of snap.docs) {
        const docId = d.id;
        const data = d.data() as SchoolSettings;
        if (docId === 'school_settings' || docId === 'school_settings_madrasa_2') {
          await dbLocal.put('settings', { key: 'school_config', value: data });
          await dbLocal.put('settings', { key: 'school_config_madrasa_2', value: data });
        } else if (docId.startsWith('school_settings_') && docId !== 'school_settings_madrasa_1') {
          const mId = docId.replace('school_settings_', '');
          await dbLocal.put('settings', { key: `school_config_${mId}`, value: data });
        }
      }
    }
  } catch (e) {
    console.warn('Error pulling settings from Firestore:', e);
  }

  // 9. Guardian requests
  try {
    const cloudReqs = await getAllGuardianRequestsFromFirestore();
    if (cloudReqs.length > 0) {
      const tx = dbLocal.transaction('guardian_requests', 'readwrite');
      for (const r of cloudReqs) {
        if (!pendingSet.has(`guardian_requests_${r.id}`)) {
          await tx.store.put(r);
        }
      }
      await tx.done;
    }
  } catch (e) {
    console.warn('Error pulling guardian requests from Firestore:', e);
  }

  // 10. Teacher Attendance
  try {
    const cloudTeacherAtt = await getAllTeacherAttendanceFromFirestore();
    if (cloudTeacherAtt.length > 0) {
      const tx = dbLocal.transaction('teacher_attendance', 'readwrite');
      for (const ta of cloudTeacherAtt) {
        if (!pendingSet.has(`teacher_attendance_${ta.id}`)) {
          await tx.store.put(ta);
        }
      }
      await tx.done;
    }
  } catch (e) {
    console.warn('Error pulling teacher attendance from Firestore:', e);
  }

  // 11. Madrasas
  try {
    const cloudMadrasas = await getAllMadrasasFromFirestore();
    if (cloudMadrasas.length > 0) {
      const tx = dbLocal.transaction('madrasas', 'readwrite');
      for (const m of cloudMadrasas) {
        if (!pendingSet.has(`madrasas_${m.id}`)) {
          // Guard: prevent corrupted cloud Unit 1 info from overwriting Unit 2 madrasa
          if (m.id === 'madrasa_2' && m.principalName && m.principalName.includes('আব্দুর রহমান কাসেমী')) {
            console.warn('Preventing cloud Unit 1 data from overwriting Unit 2 madrasa');
            continue;
          }
          await tx.store.put(m);
        }
      }
      await tx.done;
    }
  } catch (e) {
    console.warn('Error pulling madrasas from Firestore:', e);
  }

  result.totalPulled =
    result.students +
    result.teachers +
    result.subjects +
    result.exams +
    result.fees +
    result.marks +
    result.attendance;

  return result;
}

// ============================================================================
// 12. REAL-TIME SNAPSHOT LISTENERS SETUP
// ============================================================================

export function setupRealtimeListeners(
  onDataChange: () => void,
  onSyncError?: (error: string) => void
): () => void {
  if (isFirestoreQuotaExceeded()) {
    console.warn('Firestore daily read quota limit reached for today. Running safely with local IndexedDB storage.');
    return () => {};
  }

  const unsubscribes: (() => void)[] = [];
  let isDetaching = false;

  const detachAll = () => {
    if (isDetaching) return;
    isDetaching = true;
    while (unsubscribes.length > 0) {
      const unsub = unsubscribes.pop();
      try {
        if (unsub) unsub();
      } catch (e) {
        // ignore
      }
    }
  };

  const handleListenerError = (name: string, error: any) => {
    const isQuota = checkIsQuotaError(error);
    if (isQuota) {
      detachAll();
      console.warn(`[Firestore Quota] Daily free read quota limit reached on '${name}'. Listeners paused; offline IndexedDB fully active.`);
      if (onSyncError) {
        onSyncError('Firestore দৈনিক ফ্রি রিড কোটা পূর্ণ হয়েছে। অ্যাপটি লোকাল IndexedDB স্টোরেজে সম্পূর্ণ সচল রয়েছে।');
      }
      return;
    }
    const msg = error?.message || `Real-time listener failed for ${name}`;
    console.warn(`Firestore listener notice on ${name}:`, msg);
    if (onSyncError) onSyncError(msg);
  };

  const collectionsList: Array<{
    name: string;
    store:
      | 'students'
      | 'teachers'
      | 'subjects'
      | 'exams'
      | 'fee_transactions'
      | 'attendance'
      | 'teacher_attendance'
      | 'exam_marks'
      | 'guardian_requests'
      | 'madrasas';
  }> = [
    { name: 'students', store: 'students' },
    { name: 'teachers', store: 'teachers' },
    { name: 'subjects', store: 'subjects' },
    { name: 'exams', store: 'exams' },
    { name: 'fee_transactions', store: 'fee_transactions' },
    { name: 'attendance', store: 'attendance' },
    { name: 'teacher_attendance', store: 'teacher_attendance' },
    { name: 'exam_marks', store: 'exam_marks' },
    { name: 'guardian_requests', store: 'guardian_requests' },
    { name: 'madrasas', store: 'madrasas' },
  ];

  collectionsList.forEach(({ name, store }) => {
    const colRef = collection(db, name);
    const unsub = onSnapshot(
      colRef,
      async (snapshot) => {
        try {
          const docChanges = snapshot.docChanges();
          if (docChanges.length === 0) return;

          const dbLocal = await getDB();
          const pendingItems = await getSyncQueueItems();
          const pendingSet = new Set(pendingItems.map((p) => `${p.entity}_${p.data?.id || ''}`));

          let changed = false;
          for (const change of docChanges) {
            const docId = change.doc.id;
            const docData = change.doc.data();

            if (change.type === 'added' || change.type === 'modified') {
              // Guard: prevent corrupted cloud Unit 1 info from overwriting Unit 2 madrasa in real-time
              if (store === 'madrasas' && docId === 'madrasa_2' && (docData as any)?.principalName?.includes('আব্দুর রহমান কাসেমী')) {
                continue;
              }
              if (!pendingSet.has(`${store}_${docId}`)) {
                let toSaveData = docData as any;
                if (store === 'students') {
                  const mId = !toSaveData.madrasaId || toSaveData.madrasaId === 'madrasa_1'
                    ? 'madrasa_2'
                    : toSaveData.madrasaId;
                  const cId = toSaveData.classId === 'class_1791796309137' ? 'nurani_shishu' : toSaveData.classId;
                  toSaveData = { ...toSaveData, madrasaId: mId, classId: cId, status: toSaveData.status || 'active' };
                } else if (store === 'teachers') {
                  const mId = !toSaveData.madrasaId || toSaveData.madrasaId === 'madrasa_1'
                    ? 'madrasa_2'
                    : toSaveData.madrasaId;
                  toSaveData = { ...toSaveData, madrasaId: mId };
                }
                await dbLocal.put(store, toSaveData).catch((e) => console.warn(`Error putting ${store}:`, e));
                changed = true;
              }
            } else if (change.type === 'removed') {
              if (!pendingSet.has(`${store}_${docId}`)) {
                await dbLocal.delete(store, docId).catch((e) => console.warn(`Error deleting ${store}:`, e));
                changed = true;
              }
            }
          }

          if (changed) {
            onDataChange();
          }
        } catch (err: any) {
          console.warn(`Error applying real-time snapshot for ${name}:`, err);
        }
      },
      (error) => {
        handleListenerError(name, error);
      }
    );
    unsubscribes.push(unsub);
  });

  // School Settings listener for all madrasas
  const unsubSettings = onSnapshot(
    collection(db, 'settings'),
    async (snapshot) => {
      try {
        const dbLocal = await getDB();
        let changed = false;
        snapshot.docChanges().forEach((change) => {
          if (change.type === 'added' || change.type === 'modified') {
            const docId = change.doc.id;
            const data = change.doc.data() as SchoolSettings;
            if (docId === 'school_settings' || docId === 'school_settings_madrasa_2') {
              dbLocal.put('settings', { key: 'school_config', value: data });
              dbLocal.put('settings', { key: 'school_config_madrasa_2', value: data });
              changed = true;
            } else if (docId.startsWith('school_settings_') && docId !== 'school_settings_madrasa_1') {
              const mId = docId.replace('school_settings_', '');
              dbLocal.put('settings', { key: `school_config_${mId}`, value: data });
              changed = true;
            }
          }
        });
        if (changed) {
          onDataChange();
        }
      } catch (err) {
        console.warn('Error applying real-time settings snapshot:', err);
      }
    },
    (error) => {
      handleListenerError('settings', error);
    }
  );
  unsubscribes.push(unsubSettings);

  return () => {
    detachAll();
  };
}

// ============================================================================
// 13. FULL CLOUD SYNCHRONIZATION HELPERS (LOCAL -> CLOUD BATCH)
// ============================================================================

export interface CloudSyncResult {
  success: boolean;
  syncedStudents: number;
  syncedTeachers: number;
  syncedMarks: number;
  syncedFees: number;
  syncedSubjects: number;
  syncedExams: number;
  totalSynced: number;
  error?: string;
}

/**
 * Synchronize local datasets to Firestore collections in batches
 */
export async function syncAllLocalDataToFirestore(localData: {
  students?: Student[];
  teachers?: Teacher[];
  subjects?: Subject[];
  exams?: Exam[];
  fees?: FeeTransaction[];
  settings?: SchoolSettings | null;
}): Promise<CloudSyncResult> {
  const result: CloudSyncResult = {
    success: false,
    syncedStudents: 0,
    syncedTeachers: 0,
    syncedMarks: 0,
    syncedFees: 0,
    syncedSubjects: 0,
    syncedExams: 0,
    totalSynced: 0,
  };

  try {
    // 1. Students
    if (localData.students && localData.students.length > 0) {
      const batch = writeBatch(db);
      localData.students.forEach((s) => {
        batch.set(doc(db, 'students', s.id), sanitizeForFirestore(s));
      });
      await batch.commit();
      result.syncedStudents = localData.students.length;
    }

    // 2. Teachers
    if (localData.teachers && localData.teachers.length > 0) {
      const batch = writeBatch(db);
      localData.teachers.forEach((t) => {
        const teacherData = {
          ...t,
          account: t.account
            ? {
                ...t.account,
                lastLogin: t.account.lastLogin || null,
              }
            : undefined,
        };
        batch.set(doc(db, 'teachers', t.id), sanitizeForFirestore(teacherData));
      });
      await batch.commit();
      result.syncedTeachers = localData.teachers.length;
    }

    // 3. Subjects
    if (localData.subjects && localData.subjects.length > 0) {
      const batch = writeBatch(db);
      localData.subjects.forEach((sub) => {
        batch.set(doc(db, 'subjects', sub.id), sub);
      });
      await batch.commit();
      result.syncedSubjects = localData.subjects.length;
    }

    // 4. Exams
    if (localData.exams && localData.exams.length > 0) {
      const batch = writeBatch(db);
      localData.exams.forEach((ex) => {
        batch.set(doc(db, 'exams', ex.id), ex);
      });
      await batch.commit();
      result.syncedExams = localData.exams.length;
    }

    // 5. Fees
    if (localData.fees && localData.fees.length > 0) {
      const batch = writeBatch(db);
      localData.fees.forEach((fee) => {
        batch.set(doc(db, 'fee_transactions', fee.id), fee);
      });
      await batch.commit();
      result.syncedFees = localData.fees.length;
    }

    // 6. Settings
    if (localData.settings) {
      const targetId = localData.settings.madrasaId || 'madrasa_2';
      await setDoc(doc(db, 'settings', `school_settings_${targetId}`), localData.settings);
      await setDoc(doc(db, 'settings', 'school_settings'), localData.settings);
    }

    result.totalSynced =
      result.syncedStudents +
      result.syncedTeachers +
      result.syncedSubjects +
      result.syncedExams +
      result.syncedFees;
    result.success = true;
    return result;
  } catch (err: any) {
    console.error('Error during cloud sync to Firestore:', err);
    result.error = err?.message || 'Firestore ক্লাউড সিঙ্ক করতে ত্রুটি হয়েছে';
    return result;
  }
}

export async function syncMadrasasUnit1AndUnit2ToFirestore(): Promise<void> {
  try {
    // Delete obsolete madrasa_1 and school_settings_madrasa_1
    try {
      await deleteDoc(doc(db, 'madrasas', 'madrasa_1'));
      await deleteDoc(doc(db, 'settings', 'school_settings_madrasa_1'));
    } catch (e) {
      // Ignored
    }

    const targetM2: Madrasa = {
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
    await setDoc(doc(db, 'madrasas', 'madrasa_2'), targetM2);

    // Read existing settings to preserve uploaded logo
    let existingLogo = '';
    try {
      const snapS2 = await getDoc(doc(db, 'settings', 'school_settings_madrasa_2'));
      const snapSDef = await getDoc(doc(db, 'settings', 'school_settings'));
      if (snapS2.exists() && snapS2.data()?.logoUrl && snapS2.data().logoUrl.length > 50) {
        existingLogo = snapS2.data().logoUrl;
      } else if (snapSDef.exists() && snapSDef.data()?.logoUrl && snapSDef.data().logoUrl.length > 50) {
        existingLogo = snapSDef.data().logoUrl;
      }
    } catch (e) {
      // ignore
    }

    const m2Settings: any = {
      ...DEFAULT_SETTINGS,
      madrasaId: 'madrasa_2',
      name: 'দারুল ইহসান মাদরাসা ও কিন্ডারগার্টেন',
      tagline: 'দ্বীনি ও আধুনিক শিক্ষার সমন্বিত প্রতিষ্ঠান',
      address: 'চেয়ারম্যান গলি খালপাড়, পতেঙ্গা,চট্টগ্রাম',
      phone: '০১৮২৬৫৩২৬০৪',
      email: 'monsurislam9@gmail.com',
      muhtamimName: 'মাওলানা মনসুরুল ইসলাম',
      academicYear: '২০২৬',
      currencySymbol: '৳',
      timezone: 'Asia/Dhaka',
      classes: DEFAULT_SETTINGS.classes,
      userRole: 'admin',
      currentUserName: 'মাওলানা মনসুরুল ইসলাম',
    };
    if (existingLogo) {
      m2Settings.logoUrl = existingLogo;
    }
    await setDoc(doc(db, 'settings', 'school_settings_madrasa_2'), m2Settings, { merge: true });
    await setDoc(doc(db, 'settings', 'school_settings'), m2Settings, { merge: true });
  } catch (e) {
    console.warn('syncUnifiedMadrasaToFirestore warning:', e);
  }
}
