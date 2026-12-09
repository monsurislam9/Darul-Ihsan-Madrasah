import {
  Student,
  Teacher,
  AttendanceRecord,
  TeacherAttendanceRecord,
  FeeTransaction,
  SchoolSettings,
  AuditLog,
  Subject,
  Exam,
  GuardianCorrectionRequest,
  Madrasa,
} from '../types';
import { getTodayDateString, getCurrentMonthYear, isFridayFromParts } from '../utils/formatters';

export const DEFAULT_CLASSES = [
  {
    id: 'nurani_shishu',
    name: 'নার্সারী / শিশু শ্রেণি',
    sections: ['ক', 'খ'],
    defaultFee: 1000,
    sessions: 'both' as const,
  },
  {
    id: 'class_one',
    name: '১ম শ্রেণি',
    sections: ['ক'],
    defaultFee: 1200,
    sessions: 'both' as const,
  },
  {
    id: 'class_two',
    name: '২য় শ্রেণি',
    sections: ['ক'],
    defaultFee: 1300,
    sessions: 'both' as const,
  },
  {
    id: 'class_three',
    name: '৩য় শ্রেণি',
    sections: ['ক'],
    defaultFee: 1400,
    sessions: 'both' as const,
  },
  {
    id: 'class_four',
    name: '৪র্থ শ্রেণি',
    sections: ['ক'],
    defaultFee: 1500,
    sessions: 'both' as const,
  },
  {
    id: 'class_five',
    name: '৫ম শ্রেণি',
    sections: ['ক'],
    defaultFee: 1600,
    sessions: 'both' as const,
  },
];

export const DEFAULT_MADRASAS: Madrasa[] = [
  {
    id: 'madrasa_2',
    name: 'দারুল ইহসান মাদরাসা ও কিন্ডারগার্টেন',
    code: 'DIM-01',
    address: 'চেয়ারম্যানগলি, খালপাড়, পতেঙ্গা, চট্টগ্রাম',
    phone: '০১৮২৩১৮৬১৬৯, ০১৮২৬৫৩২৬০৪',
    email: 'monsurislam9@gmail.com',
    principalName: 'মাওলানা মনসুরুল ইসলাম',
    adminUsername: 'Monsur',
    adminPassword: 'Saddam604',
    isActive: true,
    createdAt: 1704067200000,
    updatedAt: 1704067200000,
  },
];

export const DEFAULT_SETTINGS: SchoolSettings = {
  name: 'দারুল ইহসান মাদরাসা ও কিন্ডারগার্টেন',
  englishName: 'Darul Ihsan Madrasah & Kindergarten',
  tagline: 'দ্বীনি শিক্ষা ও আধুনিক জ্ঞানার্জনের সমন্বিত বিদ্যাপিঠ',
  logoUrl: '/logo.png',
  address: 'চেয়ারম্যানগলি, খালপাড়, পতেঙ্গা, চট্টগ্রাম',
  phone: '০১৮২৩১৮৬১৬৯, ০১৮২৬৫৩২৬০৪',
  email: 'monsurislam9@gmail.com',
  muhtamimName: 'মাওলানা মনসুরুল ইসলাম',
  academicYear: '২০২৬',
  currencySymbol: '৳',
  timezone: 'Asia/Dhaka',
  classes: DEFAULT_CLASSES,
  userRole: 'admin',
  currentUserName: 'মাওলানা মনসুরুল ইসলাম (প্রধান পরিচালক)',
};

export function getDemoStudents(): Student[] {
  const now = Date.now();
  return [
    {
      id: 'TAL-2025-001',
      name: 'মোহাম্মদ আব্দুল্লাহ',
      fatherName: 'মো. রফিকুল ইসলাম',
      motherName: 'মোসাম্মৎ আয়েশা আক্তার',
      classId: 'nurani_shishu',
      section: 'ক',
      roll: 1,
      admissionDate: '2025-01-02',
      guardianPhone: '01711223344',
      address: 'বাড়ি নং ১২, রোড ৩, মিরপুর-১১, ঢাকা',
      monthlyFee: 1000,
      status: 'active',
      notes: 'নিয়মিত ও ভদ্র শিক্ষার্থী',
      createdAt: now - 30 * 86400000,
      updatedAt: now,
    },
    {
      id: 'TAL-2025-002',
      name: 'উমর ফারুক',
      fatherName: 'হাফেজ দেলোয়ার হোসেন',
      motherName: 'মরিয়ম সুলতানা',
      classId: 'nurani_shishu',
      section: 'ক',
      roll: 2,
      admissionDate: '2025-01-03',
      guardianPhone: '01819334455',
      address: 'পশ্চিম শেওড়াপাড়া, মিরপুর, ঢাকা',
      monthlyFee: 1000,
      status: 'active',
      notes: 'কুরআন তিলাওয়াতে অত্যন্ত আগ্রহী',
      createdAt: now - 29 * 86400000,
      updatedAt: now,
    },
    {
      id: 'TAL-2025-003',
      name: 'মোসাম্মৎ ফাতেমা আক্তার',
      fatherName: 'মো. আনোয়ারুল হক',
      motherName: 'শাহিদা পারভীন',
      classId: 'nurani_shishu',
      section: 'খ',
      roll: 3,
      admissionDate: '2025-01-04',
      guardianPhone: '01912445566',
      address: 'পল্লবী, মিরপুর-১২, ঢাকা',
      monthlyFee: 1000,
      status: 'active',
      notes: 'অসুস্থতার কারণে ঘন ঘন অনুপস্থিত থাকে',
      createdAt: now - 28 * 86400000,
      updatedAt: now,
    },
    {
      id: 'TAL-2025-004',
      name: 'মুহাম্মদ তানভীর আহমেদ',
      fatherName: 'মাওলানা আবুল কালাম',
      motherName: 'রোকেয়া খাতুন',
      classId: 'class_five',
      section: 'ক',
      roll: 1,
      admissionDate: '2024-06-15',
      guardianPhone: '01723556677',
      address: 'কালশী মোড়, মিরপুর, ঢাকা',
      monthlyFee: 1600,
      status: 'active',
      notes: 'মেধাবী শিক্ষার্থী',
      createdAt: now - 60 * 86400000,
      updatedAt: now,
    },
    {
      id: 'TAL-2025-005',
      name: 'আবু বকর সিদ্দিক',
      fatherName: 'মো. শাহজাহান মিয়া',
      motherName: 'নাসরিন জাহান',
      classId: 'class_five',
      section: 'ক',
      roll: 2,
      admissionDate: '2024-08-10',
      guardianPhone: '01614667788',
      address: 'কাফরুল, ঢাকা সেনানিবাস',
      monthlyFee: 1600,
      status: 'active',
      notes: 'ক্লাসে উপস্থিতির হার ভালো',
      createdAt: now - 55 * 86400000,
      updatedAt: now,
    },
    {
      id: 'TAL-2025-006',
      name: 'মাহমুদুল হাসান',
      fatherName: 'মো. জহিরুল ইসলাম',
      motherName: 'তাসলিমা বেগম',
      classId: 'class_one',
      section: 'ক',
      roll: 1,
      admissionDate: '2025-01-05',
      guardianPhone: '01735778899',
      address: 'বাউনিয়া বাঁধ, মিরপুর, ঢাকা',
      monthlyFee: 1200,
      status: 'active',
      notes: 'বাংলা ও অংকে বিশেষ দক্ষতা',
      createdAt: now - 25 * 86400000,
      updatedAt: now,
    },
    {
      id: 'TAL-2025-007',
      name: 'মোসাম্মৎ আয়েশা সিদ্দিকা',
      fatherName: 'মো. মতিউর রহমান',
      motherName: 'খাদিজা আক্তার',
      classId: 'class_one',
      section: 'ক',
      roll: 2,
      admissionDate: '2025-01-06',
      guardianPhone: '01846889900',
      address: 'ইব্রাহীমপুর, ঢাকা',
      monthlyFee: 1200,
      status: 'active',
      createdAt: now - 24 * 86400000,
      updatedAt: now,
    },
    {
      id: 'TAL-2025-008',
      name: 'তাহমিদ আল মাহদী',
      fatherName: 'ইঞ্জিনিয়ার মোস্তফা কামাল',
      motherName: 'নাজমা বানু',
      classId: 'class_two',
      section: 'ক',
      roll: 1,
      admissionDate: '2025-01-07',
      guardianPhone: '01957990011',
      address: 'মিরপুর ডিওএইচএস, ঢাকা',
      monthlyFee: 1300,
      status: 'active',
      createdAt: now - 22 * 86400000,
      updatedAt: now,
    },
    {
      id: 'TAL-2025-009',
      name: 'জুনায়েদ জামশেদ',
      fatherName: 'মো. এনামুল হক',
      motherName: 'সুলতানা রাজিয়া',
      classId: 'class_three',
      section: 'ক',
      roll: 1,
      admissionDate: '2025-01-08',
      guardianPhone: '01768001122',
      address: 'আগারগাঁও, ঢাকা',
      monthlyFee: 1400,
      status: 'active',
      notes: 'ছুটি বেশি নেয়, অভিভাবকের সাথে যোগাযোগ দরকার',
      createdAt: now - 20 * 86400000,
      updatedAt: now,
    },
    {
      id: 'TAL-2025-010',
      name: 'খালিদ সাইফুল্লাহ',
      fatherName: 'হাফেজ মোশাররফ হোসেন',
      motherName: 'মাহবুবা খাতুন',
      classId: 'class_four',
      section: 'ক',
      roll: 1,
      admissionDate: '2025-01-09',
      guardianPhone: '01879112233',
      address: 'রূপনগর আ/এ, মিরপুর, ঢাকা',
      monthlyFee: 1500,
      status: 'active',
      createdAt: now - 18 * 86400000,
      updatedAt: now,
    },
    {
      id: 'TAL-2025-011',
      name: 'হাবিবুর রহমান',
      fatherName: 'মো. আকরাম হোসেন',
      motherName: 'বিলকিস আক্তার',
      classId: 'class_five',
      section: 'ক',
      roll: 1,
      admissionDate: '2025-01-10',
      guardianPhone: '01980223344',
      address: 'কাজীপাড়া, মিরপুর, ঢাকা',
      monthlyFee: 1600,
      status: 'active',
      notes: 'বৃত্তি পরীক্ষার প্রস্তুতি নিচ্ছে',
      createdAt: now - 15 * 86400000,
      updatedAt: now,
    },
    {
      id: 'TAL-2025-012',
      name: 'মুয়াজ বিন জাবাল',
      fatherName: 'মো. শফিকুল আলম',
      motherName: 'ফারহানা ইসলাম',
      classId: 'nurani_shishu',
      section: 'ক',
      roll: 1,
      admissionDate: '2025-01-12',
      guardianPhone: '01551334455',
      address: 'মিরপুর-১০ গোলচত্বর',
      monthlyFee: 1000,
      status: 'active',
      notes: 'বিলম্বিত উপস্থিতির প্রবণতা রয়েছে',
      createdAt: now - 10 * 86400000,
      updatedAt: now,
    },
  ];
}

export function getDemoTeachers(): Teacher[] {
  const now = Date.now();
  return [
    {
      id: 'TCH-001',
      name: 'মুফতি মাওলানা আব্দুর রহমান',
      designation: 'মুহতামিম ও প্রধান শিক্ষক',
      phone: '01711998877',
      email: 'mufti.rahman@darulihsan.edu.bd',
      assignedClasses: ['class_five'],
      assignedSubjects: ['হাদিস ও ফিকহ', 'ইসলামিয়াত'],
      joiningDate: '2020-01-01',
      monthlySalary: 35000,
      status: 'active',
      notes: 'প্রতিষ্ঠান প্রধান',
      account: {
        username: '01711998877',
        password: 'password123',
        isActive: true,
        permissions: {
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
        },
      },
      createdAt: now - 500 * 86400000,
      updatedAt: now,
    },
    {
      id: 'TCH-002',
      name: 'ক্বারী মাহমুদ হাসান',
      designation: 'প্রধান ক্বারী ও নূরানী বিভাগীয় প্রধান',
      phone: '01812887766',
      email: 'qari.mahmud@darulihsan.edu.bd',
      assignedClasses: ['nurani_shishu'],
      assignedSubjects: ['কুরআন তিলাওয়াত', 'তাজবীদ ও মাসনূন দোয়া'],
      joiningDate: '2021-03-01',
      monthlySalary: 22000,
      status: 'active',
      account: {
        username: '01812887766',
        password: 'password123',
        isActive: true,
        permissions: {
          view_dashboard: true,
          view_students: true,
          create_students: true,
          edit_students: true,
          delete_students: false,
          edit_student_photos: true,
          manage_classes: false,
          manage_subjects: false,
          manage_syllabus: true,
          morning_attendance: true,
          afternoon_attendance: true,
          edit_attendance: true,
          view_fees: true,
          collect_fees: false,
          edit_delete_fees: false,
          manage_exams: false,
          entry_results: true,
          publish_results: false,
          manage_teachers: false,
          view_reports: false,
          manage_settings: false,
        },
      },
      createdAt: now - 400 * 86400000,
      updatedAt: now,
    },
    {
      id: 'TCH-003',
      name: 'হাফেজ জুবায়ের আহমেদ',
      designation: 'সহকারী শিক্ষক ও বোর্ডিং সুপার',
      phone: '01913776655',
      assignedClasses: ['class_four', 'class_five'],
      assignedSubjects: ['হিফজুল কুরআন', 'হুসনুল খত (হস্তলিপি)'],
      joiningDate: '2022-07-01',
      monthlySalary: 20000,
      status: 'active',
      account: {
        username: '01913776655',
        password: 'password123',
        isActive: true,
        permissions: {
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
        },
      },
      createdAt: now - 300 * 86400000,
      updatedAt: now,
    },
    {
      id: 'TCH-004',
      name: 'মো. রফিকুল ইসলাম বিএসসি',
      designation: 'সহকারী শিক্ষক (গণিত ও বিজ্ঞান)',
      phone: '01714665544',
      email: 'rafiqul.math@darulihsan.edu.bd',
      assignedClasses: ['class_three', 'class_four', 'class_five'],
      assignedSubjects: ['গণিত', 'সাধারণ বিজ্ঞান'],
      joiningDate: '2023-01-15',
      monthlySalary: 18000,
      status: 'active',
      account: {
        username: '01714665544',
        password: 'password123',
        isActive: true,
        permissions: {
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
        },
      },
      createdAt: now - 200 * 86400000,
      updatedAt: now,
    },
    {
      id: 'TCH-005',
      name: 'মাওলানা কামরুল হাসান',
      designation: 'সহকারী শিক্ষক ও সহকারী হিসাবরক্ষক',
      phone: '01815554433',
      assignedClasses: ['class_one', 'class_two'],
      assignedSubjects: ['বাংলা', 'ইংরেজি', 'আখলাক'],
      joiningDate: '2023-08-01',
      monthlySalary: 16000,
      status: 'active',
      account: {
        username: '01815554433',
        password: 'password123',
        isActive: true,
        permissions: {
          view_dashboard: true,
          view_students: true,
          create_students: true,
          edit_students: true,
          delete_students: false,
          edit_student_photos: false,
          manage_classes: false,
          manage_subjects: false,
          manage_syllabus: true,
          morning_attendance: true,
          afternoon_attendance: true,
          edit_attendance: false,
          view_fees: true,
          collect_fees: true,
          edit_delete_fees: false,
          manage_exams: false,
          entry_results: true,
          publish_results: false,
          manage_teachers: false,
          view_reports: true,
          manage_settings: false,
        },
      },
      createdAt: now - 150 * 86400000,
      updatedAt: now,
    },
  ];
}

export function getDemoAttendance(): AttendanceRecord[] {
  const now = Date.now();
  const students = getDemoStudents();
  const records: AttendanceRecord[] = [];

  const baseDate = new Date();
  const dates: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(baseDate);
    d.setDate(baseDate.getDate() - i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    dates.push(`${y}-${m}-${day}`);
  }

  dates.forEach((dateStr, dayIndex) => {
    students.forEach((std) => {
      let morningStatus: 'present' | 'absent' | 'late' | 'leave' = 'present';
      let afternoonStatus: 'present' | 'absent' | 'late' | 'leave' = 'present';
      let morningRemark = '';
      let afternoonRemark = '';

      if (std.id === 'TAL-2025-003') {
        // ফাতেমা আক্তার: ~43% attendance rate (<75%)
        if (dayIndex % 2 === 1) {
          morningStatus = 'absent';
          afternoonStatus = 'absent';
          morningRemark = 'অসুস্থতার কারণে অনুপস্থিত';
        }
      } else if (std.id === 'TAL-2025-005') {
        // আবু বকর সিদ্দিক: ~57% attendance rate (<75%)
        if (dayIndex === 1 || dayIndex === 3 || dayIndex === 5) {
          morningStatus = 'absent';
          afternoonStatus = 'absent';
          morningRemark = 'অননুমোদিত অনুপস্থিতি';
        }
      } else if (std.id === 'TAL-2025-009') {
        // জুনায়েদ জামশেদ: ~64% attendance rate (<75%)
        if (dayIndex === 2 || dayIndex === 4) {
          morningStatus = 'leave';
          afternoonStatus = 'absent';
          morningRemark = 'পারিবারিক কাজে ছুটি';
        }
      } else if (std.id === 'TAL-2025-012') {
        // মুয়াজ বিন জাবাল: ~71% attendance (<75%)
        if (dayIndex === 2) {
          morningStatus = 'absent';
          afternoonStatus = 'absent';
        }
      } else {
        if (dayIndex === 3 && std.roll === 2) {
          morningStatus = 'late';
          morningRemark = '১৫ মিনিট দেরিতে আগমন';
        }
      }

      records.push({
        id: `${dateStr}_morning_${std.id}`,
        date: dateStr,
        session: 'morning',
        studentId: std.id,
        classId: std.classId,
        section: std.section,
        roll: std.roll,
        status: morningStatus,
        remarks: morningRemark,
        markedBy: 'ক্বারী মাহমুদ হাসান',
        timestamp: now - (6 - dayIndex) * 86400000 - 3 * 3600000,
      });

      records.push({
        id: `${dateStr}_afternoon_${std.id}`,
        date: dateStr,
        session: 'afternoon',
        studentId: std.id,
        classId: std.classId,
        section: std.section,
        roll: std.roll,
        status: afternoonStatus,
        remarks: afternoonRemark,
        markedBy: 'মাওলানা কামরুল হাসান',
        timestamp: now - (6 - dayIndex) * 86400000 - 1 * 3600000,
      });
    });
  });

  return records;
}

export function getDemoTeacherAttendance(monthYear?: string, madrasaId = 'madrasa_2'): TeacherAttendanceRecord[] {
  const targetMY = monthYear || getCurrentMonthYear();
  const parts = targetMY.split('-');
  const year = parseInt(parts[0], 10) || 2026;
  const month = parseInt(parts[1], 10) || 10;
  const daysInMonth = new Date(year, month, 0).getDate();
  const teachers = getDemoTeachers();
  const records: TeacherAttendanceRecord[] = [];
  const now = Date.now();

  for (let d = 1; d <= daysInMonth; d++) {
    const isFri = isFridayFromParts(year, month, d);
    const dayStr = String(d).padStart(2, '0');
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${dayStr}`;

    teachers.forEach((t, tIdx) => {
      let status: 'present' | 'absent' | 'late' | 'leave' = 'present';
      let inTime = '08:00';
      let outTime = '16:30';
      let totalHours = 8.5;
      let remarks = '';

      if (isFri) {
        status = 'leave';
        inTime = '';
        outTime = '';
        totalHours = 0;
        remarks = 'পবিত্র শুক্রবার - সাপ্তাহিক সাধারণ ছুটি';
      } else {
        if (tIdx === 0) {
          inTime = '07:50';
          outTime = '17:00';
          totalHours = 9.1;
        } else if (tIdx === 1) {
          inTime = '08:05';
          outTime = '16:30';
          totalHours = 8.4;
        } else if (tIdx === 2) {
          if (d === 8 || d === 22) {
            status = 'late';
            inTime = '08:35';
            outTime = '16:30';
            totalHours = 7.9;
            remarks = 'যানজটের কারণে দেরিতে আগমন';
          } else {
            inTime = '08:10';
            outTime = '16:30';
            totalHours = 8.3;
          }
        } else if (tIdx === 3) {
          if (d === 12) {
            status = 'leave';
            inTime = '';
            outTime = '';
            totalHours = 0;
            remarks = 'অসুস্থতাজনিত অনুমোদিত ছুটি';
          } else if (d === 19) {
            status = 'absent';
            inTime = '';
            outTime = '';
            totalHours = 0;
            remarks = 'অননুমোদিত অনুপস্থিত';
          } else {
            inTime = '08:15';
            outTime = '16:15';
            totalHours = 8.0;
          }
        } else {
          inTime = '08:10';
          outTime = '16:30';
          totalHours = 8.3;
        }
      }

      records.push({
        id: `${dateStr}_${t.id}`,
        madrasaId,
        date: dateStr,
        teacherId: t.id,
        status,
        inTime,
        outTime,
        totalHours,
        remarks,
        timestamp: now,
      });
    });
  }

  return records;
}

export function getDemoFeeTransactions(): FeeTransaction[] {
  const today = getTodayDateString();
  const currentMonthYear = getCurrentMonthYear();
  const now = Date.now();

  return [
    {
      id: 'fee-trans-001',
      receiptNo: 'REC-250109-1001',
      studentId: 'TAL-2025-001',
      studentName: 'মোহাম্মদ আব্দুল্লাহ',
      classId: 'nurani_shishu',
      roll: 1,
      feeMonthYear: currentMonthYear,
      feeType: 'tuition',
      feeTypeName: 'মাসিক বেতন (হাদিয়া)',
      amountDue: 1000,
      amountPaid: 1000,
      discount: 0,
      balanceRemaining: 0,
      paymentMethod: 'cash',
      paymentDate: today,
      collectorName: 'হিসাবরক্ষক মাওলানা সাঈদ',
      notes: 'নগদে সম্পূর্ণ পরিশোধ',
      timestamp: now - 5 * 3600000,
    },
    {
      id: 'fee-trans-002',
      receiptNo: 'REC-250109-1002',
      studentId: 'TAL-2025-002',
      studentName: 'উমর ফারুক',
      classId: 'nurani_shishu',
      roll: 2,
      feeMonthYear: currentMonthYear,
      feeType: 'tuition',
      feeTypeName: 'মাসিক বেতন (হাদিয়া)',
      amountDue: 1000,
      amountPaid: 800,
      discount: 200,
      balanceRemaining: 0,
      paymentMethod: 'bkash',
      paymentDate: today,
      collectorName: 'হিসাবরক্ষক মাওলানা সাঈদ',
      notes: 'বিকাশ TrxID: 9JK83L2P, বাকি ২০০ টাকা ছাড়',
      timestamp: now - 4 * 3600000,
    },
    {
      id: 'fee-trans-003',
      receiptNo: 'REC-250109-1003',
      studentId: 'TAL-2025-004',
      studentName: 'মুহাম্মদ তানভীর আহমেদ',
      classId: 'class_five',
      roll: 1,
      feeMonthYear: currentMonthYear,
      feeType: 'tuition',
      feeTypeName: 'হিফজ ও বোর্ডিং ফি',
      amountDue: 2000,
      amountPaid: 2000,
      discount: 0,
      balanceRemaining: 0,
      paymentMethod: 'nagad',
      paymentDate: today,
      collectorName: 'মুহতামিম মাওলানা আব্দুর রহমান',
      notes: 'নগদ অ্যাপ পেমেন্ট',
      timestamp: now - 3 * 3600000,
    },
    {
      id: 'fee-trans-004',
      receiptNo: 'REC-250109-1004',
      studentId: 'TAL-2025-006',
      studentName: 'মাহমুদুল হাসান',
      classId: 'class_one',
      roll: 1,
      feeMonthYear: currentMonthYear,
      feeType: 'tuition',
      feeTypeName: 'মাসিক বেতন',
      amountDue: 1200,
      amountPaid: 1000,
      discount: 200,
      balanceRemaining: 0,
      paymentMethod: 'cash',
      paymentDate: today,
      collectorName: 'হিসাবরক্ষক মাওলানা সাঈদ',
      notes: 'এতিম কোটায় ২০০ টাকা বিশেষ ছাড়',
      timestamp: now - 2 * 3600000,
    },
  ];
}

export function getDemoAuditLogs(): AuditLog[] {
  const now = Date.now();
  return [
    {
      id: 'log-001',
      action: 'প্রাথমিক ডাটাবেজ স্থাপন',
      module: 'settings',
      details: 'দারুল ইহসান মাদরাসা ও কিন্ডারগার্টেন শিক্ষা ব্যবস্থাপনা সিস্টেম সচল করা হয়েছে',
      performedBy: 'সুপার অ্যাডমিন',
      role: 'admin',
      timestamp: now - 86400000,
    },
    {
      id: 'log-002',
      action: 'শিক্ষার্থী ভর্তি',
      module: 'students',
      details: 'মোহাম্মদ আব্দুল্লাহ (রোল: ১) নূরানী ১ম জামাতে ভর্তি করা হয়েছে',
      performedBy: 'ক্বারী মাহমুদ হাসান',
      role: 'staff',
      timestamp: now - 36000000,
    },
    {
      id: 'log-003',
      action: 'ফি আদায়',
      module: 'fees',
      details: 'রশিদ REC-250109-1001 মারফত ৳ ১,২০০ আদায় করা হয়েছে',
      performedBy: 'হিসাবরক্ষক মাওলানা সাঈদ',
      role: 'admin',
      timestamp: now - 5 * 3600000,
    },
  ];
}

export function getDefaultSubjects(): Subject[] {
  return [
    // নূরানী শিশু জামাত
    { id: 'sub_ns_quran', code: 'NR-101', name: 'কুরআন ও নূরানী কায়দা', classId: 'nurani_shishu', fullMarks: 100, passMarks: 40, isActive: true, order: 1 },
    { id: 'sub_ns_bangla', code: 'BAN-101', name: 'বাংলা বর্ণমালা ও ছড়া', classId: 'nurani_shishu', fullMarks: 100, passMarks: 40, isActive: true, order: 2 },
    { id: 'sub_ns_english', code: 'ENG-101', name: 'ইংরেজি বর্ণমালা ও মৌখিক', classId: 'nurani_shishu', fullMarks: 100, passMarks: 40, isActive: true, order: 3 },
    { id: 'sub_ns_math', code: 'MTH-101', name: 'গণিত ও সংখ্যা পরিচয়', classId: 'nurani_shishu', fullMarks: 100, passMarks: 40, isActive: true, order: 4 },

    // ১ম শ্রেণি
    { id: 'sub_c1_quran', code: 'QUR-201', name: 'কুরআন মাজিদ ও তাজবিদ', classId: 'class_one', fullMarks: 100, passMarks: 33, isActive: true, order: 1 },
    { id: 'sub_c1_bangla', code: 'BAN-201', name: 'বাংলা', classId: 'class_one', fullMarks: 100, passMarks: 33, isActive: true, order: 2 },
    { id: 'sub_c1_english', code: 'ENG-201', name: 'ইংরেজি (English)', classId: 'class_one', fullMarks: 100, passMarks: 33, isActive: true, order: 3 },
    { id: 'sub_c1_math', code: 'MTH-201', name: 'গণিত', classId: 'class_one', fullMarks: 100, passMarks: 33, isActive: true, order: 4 },
    { id: 'sub_c1_islam', code: 'ISL-201', name: 'আকাইদ ও ফিকহ্', classId: 'class_one', fullMarks: 100, passMarks: 33, isActive: true, order: 5 },
    { id: 'sub_c1_env', code: 'ENV-201', name: 'পরিবেশ ও সাধারণ জ্ঞান', classId: 'class_one', fullMarks: 100, passMarks: 33, isActive: true, order: 6 },

    // ২য় শ্রেণি
    { id: 'sub_c2_quran', code: 'QUR-202', name: 'কুরআন মাজিদ ও তাজবিদ', classId: 'class_two', fullMarks: 100, passMarks: 33, isActive: true, order: 1 },
    { id: 'sub_c2_bangla', code: 'BAN-202', name: 'বাংলা', classId: 'class_two', fullMarks: 100, passMarks: 33, isActive: true, order: 2 },
    { id: 'sub_c2_english', code: 'ENG-202', name: 'ইংরেজি (English)', classId: 'class_two', fullMarks: 100, passMarks: 33, isActive: true, order: 3 },
    { id: 'sub_c2_math', code: 'MTH-202', name: 'গণিত', classId: 'class_two', fullMarks: 100, passMarks: 33, isActive: true, order: 4 },
    { id: 'sub_c2_islam', code: 'ISL-202', name: 'আকাইদ ও ফিকহ্', classId: 'class_two', fullMarks: 100, passMarks: 33, isActive: true, order: 5 },
    { id: 'sub_c2_env', code: 'ENV-202', name: 'পরিবেশ ও সাধারণ জ্ঞান', classId: 'class_two', fullMarks: 100, passMarks: 33, isActive: true, order: 6 },

    // ৩য় শ্রেণি
    { id: 'sub_c3_quran', code: 'QUR-301', name: 'কুরআন মাজিদ ও তাজবিদ', classId: 'class_three', fullMarks: 100, passMarks: 33, isActive: true, order: 1 },
    { id: 'sub_c3_hadith', code: 'HDT-301', name: 'হাদিস শরিফ ও দোয়া', classId: 'class_three', fullMarks: 100, passMarks: 33, isActive: true, order: 2 },
    { id: 'sub_c3_arabic', code: 'ARB-301', name: 'আরবি ব্যাকরণ (কাওয়ায়েদ)', classId: 'class_three', fullMarks: 100, passMarks: 33, isActive: true, order: 3 },
    { id: 'sub_c3_bangla', code: 'BAN-301', name: 'বাংলা', classId: 'class_three', fullMarks: 100, passMarks: 33, isActive: true, order: 4 },
    { id: 'sub_c3_english', code: 'ENG-301', name: 'ইংরেজি (English)', classId: 'class_three', fullMarks: 100, passMarks: 33, isActive: true, order: 5 },
    { id: 'sub_c3_math', code: 'MTH-301', name: 'গণিত', classId: 'class_three', fullMarks: 100, passMarks: 33, isActive: true, order: 6 },
    { id: 'sub_c3_science', code: 'SCI-301', name: 'প্রাথমিক বিজ্ঞান', classId: 'class_three', fullMarks: 100, passMarks: 33, isActive: true, order: 7 },
    { id: 'sub_c3_bgs', code: 'BGS-301', name: 'বাংলাদেশ ও বিশ্বপরিচয়', classId: 'class_three', fullMarks: 100, passMarks: 33, isActive: true, order: 8 },
    { id: 'sub_c3_islam', code: 'ISL-301', name: 'ইসলাম ও নৈতিক শিক্ষা', classId: 'class_three', fullMarks: 100, passMarks: 33, isActive: true, order: 9 },

    // ৪র্থ শ্রেণি
    { id: 'sub_c4_quran', code: 'QUR-401', name: 'কুরআন মাজিদ ও তাজবিদ', classId: 'class_four', fullMarks: 100, passMarks: 33, isActive: true, order: 1 },
    { id: 'sub_c4_hadith', code: 'HDT-401', name: 'হাদিস শরিফ ও দোয়া', classId: 'class_four', fullMarks: 100, passMarks: 33, isActive: true, order: 2 },
    { id: 'sub_c4_arabic', code: 'ARB-401', name: 'আরবি ব্যাকরণ', classId: 'class_four', fullMarks: 100, passMarks: 33, isActive: true, order: 3 },
    { id: 'sub_c4_bangla', code: 'BAN-401', name: 'বাংলা', classId: 'class_four', fullMarks: 100, passMarks: 33, isActive: true, order: 4 },
    { id: 'sub_c4_english', code: 'ENG-401', name: 'ইংরেজি (English)', classId: 'class_four', fullMarks: 100, passMarks: 33, isActive: true, order: 5 },
    { id: 'sub_c4_math', code: 'MTH-401', name: 'গণিত', classId: 'class_four', fullMarks: 100, passMarks: 33, isActive: true, order: 6 },
    { id: 'sub_c4_science', code: 'SCI-401', name: 'প্রাথমিক বিজ্ঞান', classId: 'class_four', fullMarks: 100, passMarks: 33, isActive: true, order: 7 },
    { id: 'sub_c4_bgs', code: 'BGS-401', name: 'বাংলাদেশ ও বিশ্বপরিচয়', classId: 'class_four', fullMarks: 100, passMarks: 33, isActive: true, order: 8 },
    { id: 'sub_c4_islam', code: 'ISL-401', name: 'ইসলাম ও নৈতিক শিক্ষা', classId: 'class_four', fullMarks: 100, passMarks: 33, isActive: true, order: 9 },

    // ৫ম শ্রেণি
    { id: 'sub_c5_quran', code: 'QUR-501', name: 'কুরআন মাজিদ ও তাজবিদ', classId: 'class_five', fullMarks: 100, passMarks: 33, isActive: true, order: 1 },
    { id: 'sub_c5_hadith', code: 'HDT-501', name: 'হাদিস শরিফ ও দোয়া', classId: 'class_five', fullMarks: 100, passMarks: 33, isActive: true, order: 2 },
    { id: 'sub_c5_arabic', code: 'ARB-501', name: 'আরবি ব্যাকরণ', classId: 'class_five', fullMarks: 100, passMarks: 33, isActive: true, order: 3 },
    { id: 'sub_c5_bangla', code: 'BAN-501', name: 'বাংলা', classId: 'class_five', fullMarks: 100, passMarks: 33, isActive: true, order: 4 },
    { id: 'sub_c5_english', code: 'ENG-501', name: 'ইংরেজি (English)', classId: 'class_five', fullMarks: 100, passMarks: 33, isActive: true, order: 5 },
    { id: 'sub_c5_math', code: 'MTH-501', name: 'গণিত', classId: 'class_five', fullMarks: 100, passMarks: 33, isActive: true, order: 6 },
    { id: 'sub_c5_science', code: 'SCI-501', name: 'প্রাথমিক বিজ্ঞান', classId: 'class_five', fullMarks: 100, passMarks: 33, isActive: true, order: 7 },
    { id: 'sub_c5_bgs', code: 'BGS-501', name: 'বাংলাদেশ ও বিশ্বপরিচয়', classId: 'class_five', fullMarks: 100, passMarks: 33, isActive: true, order: 8 },
    { id: 'sub_c5_islam', code: 'ISL-501', name: 'ইসলাম ও নৈতিক শিক্ষা', classId: 'class_five', fullMarks: 100, passMarks: 33, isActive: true, order: 9 },
  ];
}

export function getDefaultExams(): Exam[] {
  return [
    {
      id: 'exam_term_1',
      name: '১ম সাময়িক পরীক্ষা',
      academicYear: '২০২৬',
      startDate: '2026-04-10',
      endDate: '2026-04-20',
      isPublished: true, // Approved & published exam
      publishedAt: Date.now() - 30 * 86400000,
      approvedBy: 'মুহতামিম মুফতি মাওলানা আব্দুর রহমান',
      description: '২০২৬ শিক্ষাবর্ষের ১ম প্রান্তিক মূল্যায়ন পরীক্ষা',
    },
    {
      id: 'exam_term_2',
      name: '২য় সাময়িক / অর্ধবার্ষিক পরীক্ষা',
      academicYear: '২০২৬',
      startDate: '2026-08-15',
      endDate: '2026-08-25',
      isPublished: true, // Approved & published exam
      publishedAt: Date.now() - 10 * 86400000,
      approvedBy: 'মুহতামিম মুফতি মাওলানা আব্দুর রহমান',
      description: 'অর্ধবার্ষিক মূল্যায়ন পরীক্ষা',
    },
    {
      id: 'exam_annual',
      name: 'বার্ষিক পরীক্ষা',
      academicYear: '২০২৬',
      startDate: '2026-11-20',
      endDate: '2026-11-30',
      isPublished: true, // Approved & published exam
      publishedAt: Date.now() - 2 * 86400000,
      approvedBy: 'মুহতামিম মুফতি মাওলানা আব্দুর রহমান',
      description: 'চূড়ান্ত বার্ষিক সমাপনী পরীক্ষা',
    },
  ];
}

export function getDemoGuardianRequests(): GuardianCorrectionRequest[] {
  return [
    {
      id: 'req_demo_001',
      guardianPhone: '০১৭১১-২২৩৩৪৪',
      studentId: 'TAL-2025-001',
      studentName: 'মোহাম্মদ আব্দুল্লাহ',
      requestType: 'address_update',
      requestedData: {
        address: 'বাড়ি নং ১২, রোড নং ০৬, সেকশন ১১, মিরপুর, ঢাকা-১২১৬',
        reason: 'বাসা পরিবর্তন করা হয়েছে',
      },
      status: 'pending',
      submittedAt: Date.now() - 86400000,
    },
  ];
}
