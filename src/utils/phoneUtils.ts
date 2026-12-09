/**
 * Phone number normalization and matching utility for Bangladesh mobile numbers.
 * Handles Bengali digits (০-৯) & English digits (0-9), spaces, dashes,
 * and international prefixes (+880, 880, 0).
 */

export function normalizePhoneNumberForMatching(phone?: string | null): string {
  if (!phone) return '';
  // Convert Bangla digits to English digits
  let clean = phone
    .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .replace(/\D/g, ''); // strip non-digits

  // Strip international prefix +880 or 880
  if (clean.startsWith('880')) {
    clean = clean.slice(2); // keep leading 0 e.g. 88017... -> 017...
  }

  // Ensure standard leading zero for local 10/11-digit numbers
  if (clean.length === 10 && !clean.startsWith('0')) {
    clean = '0' + clean;
  }

  return clean;
}

export function isMatchingPhoneNumber(
  phone1?: string | null,
  phone2?: string | null
): boolean {
  if (!phone1 || !phone2) return false;
  const p1 = normalizePhoneNumberForMatching(phone1);
  const p2 = normalizePhoneNumberForMatching(phone2);

  if (!p1 || !p2) return false;
  if (p1 === p2) return true;

  // If one ends with the other and has at least 8 matching digits
  if (p1.length >= 8 && p2.length >= 8) {
    if (p1.endsWith(p2) || p2.endsWith(p1)) return true;
  }

  return false;
}
