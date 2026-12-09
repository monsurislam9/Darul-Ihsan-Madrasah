const banglaDigits: { [key: string]: string } = {
  '0': '০',
  '1': '১',
  '2': '২',
  '3': '৩',
  '4': '৪',
  '5': '৫',
  '6': '৬',
  '7': '৭',
  '8': '৮',
  '9': '৯',
};

const englishDigits: { [key: string]: string } = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function toBanglaNumber(value: number | string | undefined | null): string {
  if (value === undefined || value === null) return '০';
  const str = String(value);
  return str.replace(/[0-9]/g, (digit) => banglaDigits[digit] || digit);
}

export function toEnglishNumber(value: string | number | undefined | null): string {
  if (value === undefined || value === null) return '';
  return String(value).replace(/[০-৯]/g, (digit) => englishDigits[digit] || digit);
}

export function parseBanglaNumberInput(value: string | number | undefined | null): number {
  if (value === undefined || value === null || value === '') return 0;
  if (typeof value === 'number') return isNaN(value) ? 0 : value;
  const str = String(value).trim();
  const englishStr = toEnglishNumber(str);
  const cleaned = englishStr.replace(/[^0-9.-]/g, '');
  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? 0 : parsed;
}

export function cleanBanglaPhoneNumber(phone: string | undefined | null): string {
  if (!phone) return '';
  const eng = toEnglishNumber(phone.trim());
  return eng.replace(/[^0-9+]/g, '');
}

/**
 * Normalizes phone numbers (Bangla/English digits, spaces, dashes, country code 88/+88)
 * for strict identity matching.
 */
export function normalizePhoneNumberForMatching(phone: string | undefined | null): string {
  if (!phone) return '';
  const eng = toEnglishNumber(String(phone).trim());
  let digits = eng.replace(/\D/g, '');
  // Strip Bangladesh country code '880' if provided
  if (digits.startsWith('880')) {
    digits = digits.slice(2);
  }
  return digits;
}

/**
 * Compares two phone numbers strictly:
 * Requires both numbers to be at least 10 digits and match their last 10 digits (e.g. 1711223344),
 * or exact match if shorter. Never allows partial substring collision.
 */
export function isMatchingPhoneNumber(
  phoneA: string | undefined | null,
  phoneB: string | undefined | null
): boolean {
  if (!phoneA || !phoneB) return false;
  const normA = normalizePhoneNumberForMatching(phoneA);
  const normB = normalizePhoneNumberForMatching(phoneB);
  if (!normA || !normB) return false;
  if (normA.length >= 10 && normB.length >= 10) {
    return normA.slice(-10) === normB.slice(-10);
  }
  return normA === normB;
}

export function formatCurrency(amount: number | undefined | null, bangla: boolean = true): string {
  const val = Math.round(Number(amount) || 0);
  const formatted = val.toLocaleString('en-IN');
  if (bangla) {
    return `৳\u00A0${toBanglaNumber(formatted)}`;
  }
  return `৳\u00A0${formatted}`;
}

export const BANGLA_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

export const BANGLA_MONTHS_SHORT = [
  'জানু',
  'ফেব',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টে',
  'অক্টো',
  'নভে',
  'ডিসে',
];

export function getTodayDateString(): string {
  const now = new Date();
  const dhakaTime = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Dhaka' }));
  const year = dhakaTime.getFullYear();
  const month = String(dhakaTime.getMonth() + 1).padStart(2, '0');
  const day = String(dhakaTime.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns the active running academic year in Bengali numerals.
 * Operates on a standard January-December calendar year cycle:
 * - If a range like "2025-2026" or "২০২৫-২০২৬" is given, extracts the active running year ("২০২৬").
 * - When a new year begins (e.g. 2027), automatically rolls over to "২০২৭".
 * - Always formats the result cleanly in Bengali numerals.
 */
export function getRunningAcademicYear(yearValue?: string | number | null): string {
  const currentCalendarYear = new Date().getFullYear(); // e.g. 2026, 2027
  if (!yearValue) {
    return toBanglaNumber(currentCalendarYear);
  }

  const str = String(yearValue).trim();

  // If session range like "2025-2026", "২০২৫-২০২৬", "2025 - 2026", "2025/2026"
  if (str.includes('-') || str.includes('–') || str.includes('/')) {
    const parts = str.split(/[-–/]/).map((p) => p.trim());
    const lastPart = parts[parts.length - 1];
    const engLast = toEnglishNumber(lastPart).replace(/[^0-9]/g, '');
    if (engLast.length === 4) {
      return toBanglaNumber(engLast);
    }
    if (engLast.length === 2) {
      return toBanglaNumber(`20${engLast}`);
    }
  }

  // If already a 4-digit single year
  const engDigits = toEnglishNumber(str).replace(/[^0-9]/g, '');
  if (engDigits.length === 4) {
    return toBanglaNumber(engDigits);
  }

  // Fallback to active calendar year
  return toBanglaNumber(currentCalendarYear);
}


export function getCurrentMonthYear(): string {
  const today = getTodayDateString();
  return today.slice(0, 7); // "YYYY-MM"
}

export function getPreviousMonthYear(): string {
  const today = getTodayDateString();
  const parts = today.split('-');
  let year = parseInt(parts[0], 10);
  let month = parseInt(parts[1], 10) - 1;
  if (month === 0) {
    month = 12;
    year -= 1;
  }
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function formatBanglaDate(dateString: string): string {
  if (!dateString) return '';
  const parts = dateString.split('-');
  if (parts.length !== 3) return dateString;
  const year = parts[0];
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);

  const monthName = BANGLA_MONTHS[monthIdx] || parts[1];
  return `${toBanglaNumber(day)} ${monthName}, ${toBanglaNumber(year)}`;
}

export function formatMonthYearLabel(monthYear: string): string {
  if (!monthYear) return '';
  const parts = monthYear.split('-');
  if (parts.length !== 2) return monthYear;
  const year = parts[0];
  const monthIdx = parseInt(parts[1], 10) - 1;
  const monthName = BANGLA_MONTHS[monthIdx] || parts[1];
  return `${monthName} ${toBanglaNumber(year)}`;
}

export const BANGLA_DAYS = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
export const BANGLA_DAYS_SHORT = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'];

export function isFriday(dateString: string): boolean {
  if (!dateString) return false;
  const parts = dateString.split('-');
  if (parts.length !== 3) return false;
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const d = parseInt(parts[2], 10);
  if (isNaN(y) || isNaN(m) || isNaN(d)) return false;
  const date = new Date(y, m - 1, d, 12, 0, 0);
  return date.getDay() === 5;
}

export function isFridayFromParts(year: number, month: number, day: number): boolean {
  const date = new Date(year, month - 1, day, 12, 0, 0);
  return date.getDay() === 5;
}

// Bangladesh National and Government Public Holidays
export function getBangladeshHolidayName(dateString: string): string | null {
  if (!dateString) return null;
  const parts = dateString.split('-');
  if (parts.length !== 3) return null;
  const y = parts[0];
  const mm = parts[1].padStart(2, '0');
  const dd = parts[2].padStart(2, '0');
  const mmdd = `${mm}-${dd}`;
  const yyyymmdd = `${y}-${mm}-${dd}`;

  // Fixed Annual National Holidays
  const fixedHolidays: { [key: string]: string } = {
    '02-21': 'শহীদ দিবস ও আন্তর্জাতিক মাতৃভাষা দিবস',
    '03-17': 'জাতির পিতা জন্মবার্ষিকী ও শিশু দিবস',
    '03-26': 'স্বাধীনতা ও জাতীয় দিবস',
    '04-14': 'পহেলা বৈশাখ (বাংলা নববর্ষ)',
    '05-01': 'মে দিবস (আন্তর্জাতিক শ্রমিক দিবস)',
    '08-15': 'জাতীয় শোক দিবস',
    '12-16': 'মহান বিজয় দিবস',
    '12-25': 'যিশু খ্রিস্টের জন্মদিন (বড়দিন)',
  };

  if (fixedHolidays[mmdd]) {
    return fixedHolidays[mmdd];
  }

  // Floating Islamic & National Holidays (2025 - 2027)
  const floatingHolidays: { [key: string]: string } = {
    // 2025
    '2025-02-15': 'পবিত্র শবে বরাত',
    '2025-03-27': 'পবিত্র শবে কদর',
    '2025-03-28': 'জুমাতুল বিদা',
    '2025-03-30': 'ঈদুল ফিতর (ছুটি)',
    '2025-03-31': 'পবিত্র ঈদুল ফিতর',
    '2025-04-01': 'ঈদুল ফিতর (ছুটি)',
    '2025-04-02': 'ঈদুল ফিতর (ছুটি)',
    '2025-05-11': 'বুদ্ধ পূর্ণিমা',
    '2025-06-06': 'ঈদুল আযহা (ছুটি)',
    '2025-06-07': 'পবিত্র ঈদুল আযহা',
    '2025-06-08': 'ঈদুল আযহা (ছুটি)',
    '2025-07-06': 'পবিত্র আশুরা',
    '2025-08-16': 'শুভ জন্মাষ্টমী',
    '2025-09-05': 'পবিত্র ঈদে মিলাদুন্নবী (সা.)',
    '2025-10-02': 'দুর্গাপূজা (বিজয়া দশমী)',

    // 2026
    '2026-02-04': 'পবিত্র শবে বরাত',
    '2026-03-17': 'পবিত্র শবে কদর',
    '2026-03-19': 'ঈদুল ফিতর (ছুটি)',
    '2026-03-20': 'জুমাতুল বিদা ও ঈদুল ফিতর',
    '2026-03-21': 'পবিত্র ঈদুল ফিতর',
    '2026-03-22': 'ঈদুল ফিতর (ছুটি)',
    '2026-05-26': 'ঈদুল আযহা (ছুটি)',
    '2026-05-27': 'পবিত্র ঈদুল আযহা',
    '2026-05-28': 'ঈদুল আযহা (ছুটি)',
    '2026-05-29': 'ঈদুল আযহা (ছুটি)',
    '2026-05-31': 'বুদ্ধ পূর্ণিমা',
    '2026-06-26': 'পবিত্র আশুরা',
    '2026-08-05': 'শুভ জন্মাষ্টমী',
    '2026-08-26': 'পবিত্র ঈদে মিলাদুন্নবী (সা.)',
    '2026-10-20': 'দুর্গাপূজা (মহা নবমী)',
    '2026-10-21': 'দুর্গাপূজা (বিজয়া দশমী)',

    // 2027
    '2027-01-24': 'পবিত্র শবে বরাত',
    '2027-03-08': 'পবিত্র শবে কদর',
    '2027-03-10': 'পবিত্র ঈদুল ফিতর',
    '2027-03-11': 'ঈদুল ফিতর (ছুটি)',
    '2027-03-12': 'ঈদুল ফিতর (ছুটি)',
    '2027-05-16': 'পবিত্র ঈদুল আযহা',
    '2027-05-17': 'ঈদুল আযহা (ছুটি)',
    '2027-05-18': 'ঈদুল আযহা (ছুটি)',
    '2027-05-20': 'বুদ্ধ পূর্ণিমা',
    '2027-06-16': 'পবিত্র আশুরা',
    '2027-08-16': 'পবিত্র ঈদে মিলাদুন্নবী (সা.)',
    '2027-08-25': 'শুভ জন্মাষ্টমী',
    '2027-10-10': 'দুর্গাপূজা (বিজয়া দশমী)',
  };

  return floatingHolidays[yyyymmdd] || null;
}

export function isHolidayOrFriday(dateString: string): { isOffDay: boolean; isFriday: boolean; holidayName: string; label: string } {
  const isFri = isFriday(dateString);
  const holiday = getBangladeshHolidayName(dateString);

  if (isFri && holiday) {
    return { isOffDay: true, isFriday: true, holidayName: holiday, label: `শুক্রবার ও ${holiday}` };
  }
  if (isFri) {
    return { isOffDay: true, isFriday: true, holidayName: '', label: 'শুক্রবার (সাপ্তাহিক ছুটি)' };
  }
  if (holiday) {
    return { isOffDay: true, isFriday: false, holidayName: holiday, label: `সরকারি ছুটি: ${holiday}` };
  }
  return { isOffDay: false, isFriday: false, holidayName: '', label: '' };
}

export function getDayOfWeekBangla(dateString: string, short: boolean = false): string {
  if (!dateString) return '';
  const parts = dateString.split('-');
  if (parts.length !== 3) return '';
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const d = parseInt(parts[2], 10);
  if (isNaN(y) || isNaN(m) || isNaN(d)) return '';
  const date = new Date(y, m - 1, d, 12, 0, 0);
  const dayIdx = date.getDay();
  return short ? BANGLA_DAYS_SHORT[dayIdx] : BANGLA_DAYS[dayIdx];
}

export function getDayOfWeekFromParts(year: number, month: number, day: number, short: boolean = true): string {
  const date = new Date(year, month - 1, day, 12, 0, 0);
  const dayIdx = date.getDay();
  return short ? BANGLA_DAYS_SHORT[dayIdx] : BANGLA_DAYS[dayIdx];
}

export function getFridaysInMonth(monthYear: string): number[] {
  if (!monthYear) return [];
  const parts = monthYear.split('-');
  if (parts.length !== 2) return [];
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  if (isNaN(y) || isNaN(m)) return [];
  const daysInMonth = new Date(y, m, 0).getDate();
  const fridays: number[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    if (isFridayFromParts(y, m, d)) {
      fridays.push(d);
    }
  }
  return fridays;
}

const ones = ['', 'এক', 'দুই', 'তিন', 'চার', 'পাঁচ', 'ছয়', 'সাত', 'আট', 'নয়'];
const teens = ['দশ', 'এগারো', 'বারো', 'তেরো', 'চৌদ্দ', 'পনেরো', 'ষোল', 'সতেরো', 'আঠারো', 'উনিশ'];
const tens = ['', '', 'বিশ', 'ত্রিশ', 'চল্লিশ', 'পঞ্চাশ', 'ষাট', 'সত্তর', 'আশি', 'নব্বই'];

function twoDigitsToBangla(n: number): string {
  if (n === 0) return '';
  if (n < 10) return ones[n];
  if (n >= 10 && n < 20) return teens[n - 10];
  const ten = Math.floor(n / 10);
  const one = n % 10;
  if (one === 0) return tens[ten];
  return `${tens[ten]} ${ones[one]}`;
}

export function numberToBanglaWords(num: number): string {
  const n = Math.floor(num);
  if (n === 0) return 'শূন্য টাকা মাত্র';
  if (n < 0) return 'ঋণাত্মক টাকা';

  let result = '';

  const crore = Math.floor(n / 10000000);
  let remainder = n % 10000000;

  const lakh = Math.floor(remainder / 100000);
  remainder = remainder % 100000;

  const thousand = Math.floor(remainder / 1000);
  remainder = remainder % 1000;

  const hundred = Math.floor(remainder / 100);
  const rest = remainder % 100;

  if (crore > 0) {
    result += `${twoDigitsToBangla(crore)} কোটি `;
  }
  if (lakh > 0) {
    result += `${twoDigitsToBangla(lakh)} লাখ `;
  }
  if (thousand > 0) {
    result += `${twoDigitsToBangla(thousand)} হাজার `;
  }
  if (hundred > 0) {
    result += `${ones[hundred]} শত `;
  }
  if (rest > 0) {
    result += `${twoDigitsToBangla(rest)} `;
  }

  return `${result.trim()} টাকা মাত্র`;
}

export function generateReceiptNumber(): string {
  const dateStr = getTodayDateString().replace(/-/g, '').slice(2);
  const random = Math.floor(1000 + Math.random() * 9000);
  return `REC-${dateStr}-${random}`;
}

export function generateStudentId(classPrefix: string, roll: number): string {
  const year = new Date().getFullYear().toString().slice(2);
  const classCodeMap: Record<string, string> = {
    nurani_shishu: 'NSH',
    class_1791796309137: 'NSH',
    class_one: 'CL1',
    class_two: 'CL2',
    class_three: 'CL3',
    class_four: 'CL4',
    class_five: 'CL5',
  };
  const cleanPrefix =
    classCodeMap[classPrefix] ||
    classPrefix.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase() ||
    'STD';
  const rollStr = String(roll).padStart(3, '0');
  return `DAR-${year}-${cleanPrefix}-${rollStr}`;
}

export function exportToCSV(filename: string, headers: string[], rows: (string | number)[][]) {
  const processCell = (cell: string | number) => {
    let str = cell === null || cell === undefined ? '' : String(cell);
    str = str.replace(/"/g, '""');
    if (str.search(/("|,|\n)/g) >= 0) {
      str = `"${str}"`;
    }
    return str;
  };

  const csvContent =
    '\uFEFF' +
    headers.map(processCell).join(',') +
    '\n' +
    rows.map((row) => row.map(processCell).join(',')).join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function compressAndResizeImage(file: File, maxWidth = 400, maxHeight = 400, quality = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(event.target?.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
}

export function formatBanglaTime(timestamp: number | null | undefined): string {
  if (!timestamp) return 'কখনো নয়';
  const date = new Date(timestamp);
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const ampm = hours >= 12 ? 'অপরাহ্ন' : 'পূর্বাহ্ন';
  const displayHours = hours % 12 || 12;
  return `${toBanglaNumber(displayHours)}:${toBanglaNumber(String(minutes).padStart(2, '0'))} ${ampm}`;
}

export function formatTimeBangla(timeStr: string | undefined | null): string {
  if (!timeStr) return '—';
  const clean = timeStr.trim();
  const match = clean.match(/^(\d{1,2}):(\d{2})(\s*(AM|PM|am|pm|পূর্বাহ্ন|অপরাহ্ন))?$/i);
  if (match) {
    let hour = parseInt(match[1], 10);
    const minute = match[2];
    const ampmSpec = match[4]?.toUpperCase();
    let period = 'পূর্বাহ্ন';
    if (ampmSpec === 'PM' || ampmSpec === 'অপরাহ্ন' || (!ampmSpec && hour >= 12)) {
      period = 'অপরাহ্ন';
    }
    if (hour > 12) hour -= 12;
    if (hour === 0) hour = 12;
    return `${toBanglaNumber(hour)}:${toBanglaNumber(minute)} ${period}`;
  }
  return toBanglaNumber(clean);
}

export function calculateWorkingHours(inTime?: string | null, outTime?: string | null): number {
  if (!inTime || !outTime) return 0;
  const parseToMinutes = (str: string): number => {
    const m = str.trim().match(/^(\d{1,2}):(\d{2})(\s*(AM|PM|am|pm))?$/i);
    if (!m) return 0;
    let h = parseInt(m[1], 10);
    const min = parseInt(m[2], 10);
    const ampm = m[4]?.toUpperCase();
    if (ampm === 'PM' && h < 12) h += 12;
    if (ampm === 'AM' && h === 12) h = 0;
    return h * 60 + min;
  };
  const inMin = parseToMinutes(inTime);
  const outMin = parseToMinutes(outTime);
  if (outMin > inMin) {
    return Math.round(((outMin - inMin) / 60) * 10) / 10;
  }
  return 0;
}

export function formatRelativeBanglaTime(timestamp: number | null | undefined): string {
  if (!timestamp) return 'এখনও সিঙ্ক হয়নি';
  const diffSec = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSec < 30) return 'এইমাত্র';
  if (diffSec < 60) return `${toBanglaNumber(diffSec)} সেকেন্ড আগে`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${toBanglaNumber(diffMin)} মিনিট আগে`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${toBanglaNumber(diffHours)} ঘণ্টা আগে`;
  const diffDays = Math.floor(diffHours / 24);
  return `${toBanglaNumber(diffDays)} দিন আগে`;
}

export { getClassSortRank, sortClassesByPedagogicalOrder } from './classOrder';

/**
 * Sorts exams in the canonical institutional order:
 * 1. ১ম সাময়িক পরীক্ষা (1st Term) - Top
 * 2. ২য় সাময়িক / অর্ধবার্ষিক পরীক্ষা (2nd Term / Half-Yearly) - Middle
 * 3. বার্ষিক পরীক্ষা (Annual Exam) - Bottom
 */
export function sortExamsCanonicalOrder<T extends { id?: string; name?: string }>(exams: T[]): T[] {
  const getExamWeight = (exam: T): number => {
    const id = (exam.id || '').toLowerCase();
    const name = (exam.name || '').toLowerCase();

    // 1st Term / ১ম সাময়িক
    if (
      id.includes('term_1') ||
      id.includes('first') ||
      id.includes('1st') ||
      name.includes('১ম') ||
      name.includes('প্রথম')
    ) {
      return 1;
    }
    // 2nd Term / ২য় সাময়িক / অর্ধবার্ষিক
    if (
      id.includes('term_2') ||
      id.includes('second') ||
      id.includes('2nd') ||
      id.includes('half') ||
      name.includes('২য়') ||
      name.includes('২য়') ||
      name.includes('দ্বিতীয়') ||
      name.includes('দ্বিতীয়') ||
      name.includes('অর্ধবার্ষিক')
    ) {
      return 2;
    }
    // Annual / বার্ষিক
    if (
      id.includes('annual') ||
      id.includes('final') ||
      id.includes('year') ||
      name.includes('বার্ষিক') ||
      name.includes('চূড়ান্ত') ||
      name.includes('চূড়ান্ত')
    ) {
      return 3;
    }
    return 4;
  };

  return [...exams].sort((a, b) => getExamWeight(a) - getExamWeight(b));
}
