export type StudentStatus = 'active' | 'inactive' | 'archived';
export type AttendanceStatus = 'present' | 'absent' | 'late' | 'leave';
export type SessionType = 'morning' | 'afternoon';
export type PaymentMethod = 'cash' | 'bkash' | 'nagad' | 'rocket' | 'bank';
export type UserRole = 'master_admin' | 'admin' | 'staff';

export interface Madrasa {
  id: string; // e.g. "madrasa_1", "madrasa_2", "madrasa_3", "madrasa_4", "madrasa_5"
  name: string;
  code: string;
  address: string;
  phone: string;
  email?: string;
  principalName: string;
  adminUsername: string;
  adminPassword?: string;
  isActive: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface AuthUser {
  id: string;
  username: string;
  name: string;
  role: UserRole;
  madrasaId?: string; // undefined for master_admin
  madrasaName?: string;
  teacherId?: string; // for staff
  permissions?: TeacherPermissions;
}

export interface Student {
  id: string; // e.g. "TAL-2025-001"
  madrasaId?: string; // e.g. "madrasa_1"
  name: string;
  nameEn?: string;
  photo?: string; // base64 or image url
  fatherName: string;
  motherName: string;
  classId: string;
  section: string;
  roll: number;
  admissionDate: string; // YYYY-MM-DD
  dob?: string;
  gender?: 'male' | 'female' | 'other';
  guardianPhone: string;
  emergencyContact?: string;
  address: string; // present address
  permanentAddress?: string;
  monthlyFee: number;
  status: StudentStatus;
  notes?: string;
  createdAt: number;
  updatedAt: number;
}

export interface TeacherPermissions {
  view_dashboard: boolean;
  view_students: boolean;
  create_students: boolean;
  edit_students: boolean;
  delete_students: boolean;
  edit_student_photos: boolean;
  manage_classes: boolean;
  manage_subjects: boolean;
  manage_syllabus: boolean;
  morning_attendance: boolean;
  afternoon_attendance: boolean;
  edit_attendance: boolean;
  view_fees: boolean;
  collect_fees: boolean;
  edit_delete_fees: boolean;
  manage_exams: boolean;
  entry_results: boolean;
  publish_results: boolean;
  manage_teachers: boolean;
  view_reports: boolean;
  manage_settings: boolean;
}

export interface TeacherAccount {
  username: string; // e.g. "01812887766" or unique ID
  password?: string;
  isActive: boolean;
  permissions: TeacherPermissions;
  lastLogin?: number;
}

export const DEFAULT_STAFF_PERMISSIONS: TeacherPermissions = {
  view_dashboard: true,
  view_students: true,
  create_students: false,
  edit_students: false,
  delete_students: false,
  edit_student_photos: false,
  manage_classes: false,
  manage_subjects: false,
  manage_syllabus: true,
  morning_attendance: true,
  afternoon_attendance: true,
  edit_attendance: false,
  view_fees: false,
  collect_fees: false,
  edit_delete_fees: false,
  manage_exams: false,
  entry_results: true,
  publish_results: false,
  manage_teachers: false,
  view_reports: false,
  manage_settings: false,
};

export const FULL_ADMIN_PERMISSIONS: TeacherPermissions = {
  view_dashboard: true,
  view_students: true,
  create_students: true,
  edit_students: true,
  delete_students: true,
  edit_student_photos: true,
  manage_classes: true,
  manage_subjects: true,
  manage_syllabus: true,
  morning_attendance: true,
  afternoon_attendance: true,
  edit_attendance: true,
  view_fees: true,
  collect_fees: true,
  edit_delete_fees: true,
  manage_exams: true,
  entry_results: true,
  publish_results: true,
  manage_teachers: true,
  view_reports: true,
  manage_settings: true,
};

export interface Teacher {
  id: string; // e.g. "TCH-001"
  madrasaId?: string; // e.g. "madrasa_1"
  name: string;
  designation: string; // মুহতামিম / প্রধান শিক্ষক / সহকারী শিক্ষক / ক্বারী ইত্যাদি
  phone: string;
  email?: string;
  assignedClasses: string[];
  assignedSubjects: string[];
  joiningDate: string;
  monthlySalary: number;
  status: 'active' | 'on-leave' | 'resigned';
  notes?: string;
  account?: TeacherAccount;
  createdAt: number;
  updatedAt: number;
}

export interface AttendanceRecord {
  id: string; // `${date}_${session}_${studentId}`
  madrasaId?: string;
  date: string; // YYYY-MM-DD
  session: SessionType;
  studentId: string;
  classId: string;
  section: string;
  roll: number;
  status: AttendanceStatus;
  remarks?: string;
  markedBy?: string;
  timestamp: number;
}

export interface TeacherAttendanceRecord {
  id: string; // `${date}_${teacherId}`
  madrasaId?: string;
  date: string; // YYYY-MM-DD
  teacherId: string;
  status: AttendanceStatus;
  inTime?: string; // e.g. "08:15 AM" or "০৮:১৫"
  outTime?: string; // e.g. "04:30 PM" or "০৪:৩০"
  totalHours?: number; // e.g. 8.25
  remarks?: string;
  timestamp: number;
}

export interface FeeTransaction {
  id: string;
  madrasaId?: string;
  receiptNo: string;
  studentId: string;
  studentName: string;
  classId: string;
  roll: number;
  feeMonthYear: string; // e.g. "2025-01"
  feeType: 'tuition' | 'admission' | 'exam' | 'boarding' | 'other';
  feeTypeName: string; // বাংলা নাম: মাসিক বেতন, ভর্তি ফি, ইত্যাদি
  amountDue: number;
  amountPaid: number;
  discount: number;
  balanceRemaining: number;
  paymentMethod: PaymentMethod;
  paymentDate: string; // YYYY-MM-DD
  collectorName: string;
  notes?: string;
  timestamp: number;
}

export interface AuditLog {
  id: string;
  madrasaId?: string;
  action: string;
  module: 'students' | 'attendance' | 'fees' | 'teachers' | 'settings' | 'backup' | 'results' | 'guardian';
  details: string;
  performedBy: string;
  role: UserRole;
  timestamp: number;
}

export interface Subject {
  id: string; // e.g. "sub_nurani_shishu_bangla"
  madrasaId?: string;
  code?: string; // Optional for backward compatibility, not used in UI
  name: string; // e.g. "বাংলা ও বর্ণমালা"
  classId: string; // matches ClassDefinition.id
  fullMarks: number; // default 100
  passMarks: number; // default 33 or 40
  isActive: boolean; // active or deactivated
  isOptional?: boolean;
  order?: number;
}

export interface Exam {
  id: string; // e.g. "exam_2025_first_term"
  madrasaId?: string;
  name: string; // e.g. "১ম সাময়িক পরীক্ষা"
  academicYear: string; // e.g. "২০২৫-২০২৬"
  startDate?: string;
  endDate?: string;
  isPublished: boolean; // Admin approval status
  publishedAt?: number;
  approvedBy?: string;
  description?: string;
}

export interface ExamMark {
  id: string; // `${examId}_${studentId}_${subjectId}`
  madrasaId?: string;
  examId: string;
  studentId: string;
  classId: string;
  subjectId: string;
  marksObtained: number | null; // null means Pending/Not evaluated yet!
  isAbsent: boolean;
  remarks?: string;
  updatedAt: number;
  updatedBy: string;
}

export interface StudentSubjectResult {
  subject: Subject;
  marksObtained: number | null;
  isAbsent: boolean;
  grade: string;
  gradePoint: number;
  isPassed: boolean;
  isPending: boolean;
}

export interface StudentExamSummary {
  student: Student;
  exam: Exam;
  subjectResults: StudentSubjectResult[];
  totalMarks: number;
  totalFullMarks: number;
  percentage: number;
  gpa: number;
  finalGrade: string;
  isPassed: boolean;
  hasIncompleteMarks: boolean; // If true, cannot publish as complete
  hasNoMarks?: boolean; // If true, no marks entered yet for this student
  meritRank?: number;
  remarks?: string;
}

export interface GuardianCorrectionRequest {
  id: string; // e.g. "req_123456"
  madrasaId?: string;
  guardianPhone: string;
  studentId: string;
  studentName: string;
  requestType: 'address_update' | 'name_update' | 'phone_change' | 'link_student';
  requestedData: {
    guardianName?: string;
    address?: string;
    newPhone?: string;
    additionalStudentId?: string;
    reason?: string;
  };
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: number;
  resolvedAt?: number;
  resolvedBy?: string;
  adminNotes?: string;
}

export interface ClassDefinition {
  id: string;
  name: string; // e.g. "নূরানী ১ম জামাত"
  sections: string[]; // ["ক", "খ"]
  defaultFee: number;
  sessions: 'both' | 'morning' | 'afternoon';
}

export interface SchoolSettings {
  madrasaId?: string;
  name: string;
  englishName?: string;
  tagline: string;
  logoUrl?: string;
  address: string;
  phone: string;
  email: string;
  muhtamimName: string;
  academicYear: string;
  receiptFooterNote?: string;
  currencySymbol: string;
  timezone: string;
  classes: ClassDefinition[];
  userRole: UserRole;
  currentUserName: string;
}

export interface DatabaseBackup {
  version: number;
  exportedAt: string;
  institution: string;
  students: Student[];
  teachers: Teacher[];
  attendance: AttendanceRecord[];
  teacherAttendance: TeacherAttendanceRecord[];
  feeTransactions: FeeTransaction[];
  auditLogs: AuditLog[];
  settings: SchoolSettings;
}

export interface QuestionPatternItem {
  type: string; // e.g. "রচনামূলক প্রশ্ন", "সংক্ষিপ্ত প্রশ্ন", "শূন্যস্থান পূরণ", "মৌখিক ও সুর-তাজবিদ"
  count?: string; // e.g. "৫টির মধ্যে ৩টি"
  marks: number; // e.g. ৩০
}

export interface SyllabusItem {
  id: string; // e.g. "syl_c1_term1_quran"
  madrasaId?: string;
  classId: string; // e.g. "nurani_shishu", "class_one", "class_two", etc.
  examId: string; // e.g. "exam_term_1", "exam_term_2", "exam_annual"
  subjectId: string; // e.g. "sub_c1_quran"
  subjectName: string;
  bookName?: string;
  syllabusCoverage: string; // কতটুকু পড়ানো হবে / অধ্যায় ও পৃষ্ঠা
  topics: string[]; // পাঠের মূল বিষয়বস্তু
  questionPatterns: QuestionPatternItem[]; // প্রশ্নের ধরণ ও নম্বর কাঠামো
  marksDistribution: {
    written: number; // লিখিত নম্বর
    oral: number; // মৌখিক নম্বর
    practicalOrAssignment: number; // শ্রেণি কাজ / বাড়ির কাজ
    totalMarks: number; // মোট পূর্ণমান
    passMarks: number; // পাস নম্বর
  };
  specialInstructions?: string; // শিক্ষক ও অভিভাবকদের প্রতি নির্দেশনা
  updatedAt?: number;
}

export type DocumentType =
  | 'transfer_certificate' // ছাড়পত্র / Transfer Certificate
  | 'testimonial'          // প্রত্যয়নপত্র / Testimonial
  | 'academic_certificate' // শিক্ষাগত সনদপত্র / Academic Certificate
  | 'application';         // প্রাতিষ্ঠানিক আবেদনপত্র / Official Application

export interface AcademicDocumentData {
  id: string;
  docType: DocumentType;
  memoNo: string;
  issueDate: string;

  // Student details
  studentId?: string;
  studentName: string;
  studentNameEn?: string;
  roll?: string | number;
  classId: string;
  className: string;
  sessionYear: string;

  // Specific required fields
  birthRegNo: string;     // জন্মনিবন্ধন নং
  dob: string;            // জন্ম তারিখ
  fatherName: string;     // পিতা
  motherName: string;     // মাতা
  guardianPhone?: string; // অভিভাবক মোবাইল

  // Address details
  village: string;        // গ্রাম / পাড়া
  wardNo?: string;        // ওয়ার্ড নং
  postOffice: string;     // ডাকঘর / পোস্ট
  upazila: string;        // থানা / উপজেলা
  district: string;       // জেলা

  // Document specific
  conduct: string;        // আচরণ / চরিত্র
  leaveReason?: string;   // ছাড়ার কারণ
  duesStatus?: string;    // পাওনাদি সংক্রান্ত
  admissionDate?: string; // ভর্তির তারিখ
  examName?: string;      // পরীক্ষার নাম
  gpaOrGrade?: string;    // প্রাপ্ত গ্রেড / জিপিএ
  meritRank?: string;     // মেধাক্রম

  // Application specific
  applicationSubject?: string; // আবেদনের বিষয়
  applicantName?: string;      // আবেদনকারীর নাম
  applicationBody?: string;    // আবেদনের বিবরণ

  // For Certificate Layout (Matching exact certificate photo layout)
  certificateTitle?: string;              // ডিফল্ট: "সনদপত্র"
  examPassingYear?: string;               // ডিফল্ট: "২০২৪ ইং"
  outOfGpa?: string;                      // ডিফল্ট: "৫.০০"
  achievedGpa?: string;                   // ডিফল্ট: "৪.০০"
  educationSecretaryTitle?: string;       // ডিফল্ট: "শিক্ষা সচিব"
  headmasterTitle?: string;               // ডিফল্ট: "প্রধান শিক্ষক"
  certificateExamPhrase?: string;         // ডিফল্ট: "শ্রেণীর বার্ষিক পরীক্ষায় অংশ গ্রহণ করে জিপিএ"
  certificateAchievedPhrase?: string;     // ডিফল্ট: "এর মধ্যে জিপিএ"
  certificateEndPhrase?: string;          // ডিফল্ট: "অর্জন করেছে।"
  madrasaNameBnOverride?: string;         // ডিফল্ট: "দারুল ইহসান মাদরাসা ও কিন্ডারগার্টেন"
  madrasaNameBnFont?: 'sutonny_sushree_mj' | 'ki_rag_korla_matra' | 'solaiman_lipi'; // ফন্ট: SutonnySushreeMJ, কি রাগ করলা মাত্রা বা সোলায়মানলিপি
  madrasaNameBnSpacing?: 'compact' | 'balanced' | 'justified'; // অক্ষরের মাত্রা ও শব্দের মধ্যকার গ্যাপ
  madrasaNameEnOverride?: string;         // ডিফল্ট: "Darul Ihsan Madrasah & Kindergarten"
  madrasaAddressOverride?: string;        // ডিফল্ট: "চেয়ারম্যানগলি, খালপাড়, পতেঙ্গা, চট্টগ্রাম। মোবাইল: ০১৮২৩১৮৬১৬৯, ০১৮২৬৫৩২৬০৪"

  customNotes?: string;
  createdAt: number;
}

