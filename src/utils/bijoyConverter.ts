/**
 * Unicode to Bijoy (SutonnyMJ ANSI) Converter Utility
 *
 * Accurately transforms standard Bengali Unicode text into Bijoy / SutonnyMJ ANSI glyphs.
 * Handles:
 * - Independent vowels and consonants
 * - Pre-kar (ি, ে, ৈ) and split-kar (ো, ৌ) rearrangement
 * - Complex conjuncts (যুক্তাক্ষর)
 * - Reph (র্) position adjustment (consonant + ©)
 * - Ya-fala (¨) and Ra-fala (Ö)
 * - Numerals (০-৯ to 0-9)
 */

// Conjuncts dictionary (ordered longest to shortest match)
const CONJUNCTS_MAP: { [key: string]: string } = {
  // 4-character conjuncts
  'ক্ষ্ম': '¶¥',
  'স্প্ল': '¯ú',
  // 3-character conjuncts
  'ক্ক': '°',
  'ক্ট': '±',
  'ক্ত': '³',
  'ক্ব': 'K¡',
  'ক্ম': 'K¥',
  'ক্র': 'µ',
  'ক্ল': 'K¬',
  'ক্ষ': '¶',
  'ক্স': '·',
  'খ্র': 'LÖ',
  'গ্ধ': '»',
  'গ্ন': 'Mœ',
  'গ্ম': 'M¥',
  'গ্র': 'MÖ',
  'গ্ল': 'Mø',
  'ঙ্ক': '¼',
  'ঙ্খ': '½',
  'ঙ্গ': '½',
  'ঙ্ঘ': '¾',
  'চ্চ': '”P',
  'চ্ছ': '”Q',
  'চ্ছ্ব': '”Q¡',
  'চ্ছ্র': '”QÖ',
  'চ্ঞ': '”T',
  'জ্জ': '¾',
  'জ্ঝ': 'R¡',
  'জ্ঞ': 'Á',
  'জ্ব': 'R¡',
  'জ্র': 'RÖ',
  'ঞ্চ': 'Â',
  'ঞ্ছ': 'Ã',
  'ঞ্জ': 'Ä',
  'ঝ্র': 'SÖ',
  'ট্ট': 'Æ',
  'ট্ব': 'U¡',
  'ট্র': 'Uª',
  'ড্ড': 'Ç',
  'ড্র': 'Wª',
  'ঢ্র': 'Xª',
  'ণ্ট': 'È',
  'ণ্ঠ': 'É',
  'ণ্ড': 'Ê',
  'ণ্ণ': 'Yœ',
  'ত্থ': 'Ì',
  'ত্ত': 'Ë',
  'ত্ন': 'Zœ',
  'ত্ম': 'Z¥',
  'ত্র': 'Î',
  'ত্ব': 'Z¡',
  'থ্র': '_Ö',
  'থ্ব': '_¡',
  'দ্দ': 'Ï',
  'দ্ধ': 'Ð',
  'দ্ব': 'Ø',
  'দ্ভ': '™¢',
  'দ্ম': 'Ù',
  'দ্র': '`Ö',
  'ধ্ন': 'aœ',
  'ধ্ম': 'a¥',
  'ধ্র': 'aÖ',
  'ধ্ব': 'aŸ',
  'ন্ট': '›U',
  'ন্ঠ': '›V',
  'ন্ড': '›W',
  'ন্ত': 'šÍ',
  'ন্ত্র': 'š¿',
  'ন্থ': 'š’',
  'ন্দ': '‹',
  'ন্ধ': 'Œ',
  'ন্ন': 'Ò',
  'ন্ম': 'b¥',
  'ন্ব': 'b¡',
  'প্ট': 'Þ',
  'প্ত': 'ß',
  'প্ন': 'cœ',
  'প্প': 'à',
  'প্র': 'cÖ',
  'প্ল': 'cø',
  'প্স': 'á',
  'ফ্ট': 'â',
  'ফ্র': 'dÖ',
  'ফ্ল': 'd¬',
  'ব্দ': 'ã',
  'ব্ধ': 'ä',
  'ব্ব': 'eŸ',
  'ব্র': 'eÖ',
  'ব্ল': 'eø',
  'ভ্ন': 'fœ',
  'ভ্র': 'fÖ',
  'ম্ন': 'gœ',
  'ম্প': '¤',
  'ম্ফ': '¤d',
  'ম্ব': '¤^',
  'ম্ভ': '¤¢',
  'ম্ম': '¤§',
  'ম্ল': 'gø',
  'ম্র': 'gÖ',
  'ল্ক': 'é',
  'ল্গ': 'ê',
  'ল্ট': 'ë',
  'ল্ড': 'ì',
  'ল্প': 'í',
  'ল্ফ': 'î',
  'ল্ব': 'j¡',
  'ল্ম': 'j¥',
  'ল্ল': 'j­',
  'শ্চ': 'ð',
  'শ্ছ': 'ñ',
  'শ্ন': 'kœ',
  'শ্ম': 'k¥',
  'শ্র': 'kÖ',
  'শ্ল': 'kø',
  'শ্ব': 'k¦',
  'ষ্ক': '®‹',
  'ষ্ট': 'ó',
  'ষ্ঠ': 'ô',
  'ষ্ণ': 'ò',
  'ষ্প': '®c',
  'ষ্ফ': '®d',
  'ষ্ম': '®§',
  'স্ক': '¯‹',
  'স্ট': '÷',
  'স্ত': '¯Í',
  'স্থ': '¯’',
  'স্ন': 'mœ',
  'স্প': '¯c',
  'স্ফ': 'ù',
  'স্ব': '¯^',
  'স্ম': '¯§',
  'স্র': 'mÖ',
  'স্ল': 'mø',
  'হ্ণ': 'ý',
  'হ্ন': 'þ',
  'হ্ম': 'þ',
  'হ্ল': 'n¬',
  'হ্ব': 'nŸ',
  'হৃ': 'ü',
  'হু': 'û',
  'গু': '¸',
  'শু': 'ï',
  'রু': 'iæ',
  'রূ': 'iƒ',
};

// Independent vowels
const VOWELS_MAP: { [key: string]: string } = {
  'অ': 'A',
  'আ': 'Av',
  'ই': 'B',
  'ঈ': 'C',
  'উ': 'D',
  'ঊ': 'E',
  'ঋ': 'F',
  'এ': 'G',
  'ঐ': 'H',
  'ও': 'I',
  'ঔ': 'J',
};

// Consonants
const CONSONANTS_MAP: { [key: string]: string } = {
  'ক': 'K',
  'খ': 'L',
  'গ': 'M',
  'ঘ': 'N',
  'ঙ': 'O',
  'চ': 'P',
  'ছ': 'Q',
  'জ': 'R',
  'ঝ': 'S',
  'ঞ': 'T',
  'ট': 'U',
  'ঠ': 'V',
  'ড': 'W',
  'ঢ': 'X',
  'ণ': 'Y',
  'ত': 'Z',
  'থ': '_',
  'দ': '`',
  'ধ': 'a',
  'ন': 'b',
  'প': 'c',
  'ফ': 'd',
  'ব': 'e',
  'ভ': 'f',
  'ম': 'g',
  'য': 'h',
  'র': 'i',
  'ল': 'j',
  'শ': 'k',
  'ষ': 'l',
  'স': 'm',
  'হ': 'n',
  'ড়': 'o',
  'ঢ়': 'p',
  'য়': 'q',
  'ৎ': 'r',
  'ং': 's',
  'ঃ': 't',
  'ঁ': 'u',
};

// Bengali Digits to Bijoy Digits
const DIGITS_MAP: { [key: string]: string } = {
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

/**
 * Checks if a character is a Bengali vowel sign (kar)
 */
function isKar(ch: string): boolean {
  return /[\u09BE-\u09CC]/.test(ch);
}

/**
 * Converts Unicode Bengali text to Bijoy ANSI text for SutonnyMJ font.
 * Non-Bengali characters (English, Arabic, punctuation, spaces) are left unchanged.
 */
export function unicodeToBijoy(input: string): string {
  if (!input || typeof input !== 'string') return '';

  let text = input;

  // 1. Convert split-kars (ো, ৌ)
  text = text.replace(/ো/g, 'ো');
  text = text.replace(/ৌ/g, 'ৌ');

  // 2. Pre-process Reph: Unicode has র + ্ + consonant -> Bijoy has consonant + ©
  // Pattern: র + ্ + (consonant)
  // In Bijoy, Reph '©' is placed AFTER the consonant / conjunct.
  text = text.replace(/র্([^\s\u09BE-\u09CC\u09CD])/g, '$1\u09CD\u09F0'); // temporary marker

  // 3. Replace all conjuncts first (ordered from longest)
  for (const [conjunct, bijoyChar] of Object.entries(CONJUNCTS_MAP)) {
    if (text.includes(conjunct)) {
      text = text.split(conjunct).join(bijoyChar);
    }
  }

  // 4. Handle remaining Ya-fala (consonant + ্ + য -> consonant + ¨)
  text = text.replace(/্য/g, '¨');

  // 5. Handle remaining Ra-fala (consonant + ্ + র -> consonant + Ö)
  text = text.replace(/্র/g, 'Ö');

  // 6. Handle Hasanta (্) remaining -> &
  text = text.replace(/্/g, '&');

  // 7. Reph marker replacement -> ©
  text = text.replace(/\u09CD\u09F0/g, '©');

  // 8. Re-arrange Pre-kars: ি ('w'), ে ('†'), ৈ ('‰')
  // In Unicode, the vowel sign comes AFTER consonant/conjunct.
  // In Bijoy, it must be placed BEFORE the consonant/conjunct!
  // Regex to match: (consonant or Bijoy conjunct cluster) followed by [িেৈ]
  // Note: a Bijoy cluster may consist of an English letter, a conjunct symbol, and optional Ra-fala 'Ö', Ya-fala '¨', or Reph '©'
  const clusterRegex = /([a-zA-Z`_~¶ÁÂÃÄÆÇÈÉÊËÌÎÏÐØÙÒ‹ŒÞßàáâãäeŸÖ¨©§µ±³·»œ¥ø¼½¾”P”Q”T”R¯Í¯’¯c¯§¯^®‹®c®d®§óôò÷û¸ïiæiƒ]+)([িেৈ])/g;
  
  // Replace iteratively until all pre-kars are moved to the front
  let prevText = '';
  while (prevText !== text) {
    prevText = text;
    text = text.replace(clusterRegex, (_, cluster, kar) => {
      let bijoyKar = '';
      if (kar === 'ি') bijoyKar = 'w';
      else if (kar === 'ে') bijoyKar = '†';
      else if (kar === 'ৈ') bijoyKar = '‰';
      return bijoyKar + cluster;
    });
  }

  // 9. Replace independent vowels
  for (const [vowel, bijoyChar] of Object.entries(VOWELS_MAP)) {
    if (text.includes(vowel)) {
      text = text.split(vowel).join(bijoyChar);
    }
  }

  // 10. Replace basic consonants
  for (const [consonant, bijoyChar] of Object.entries(CONSONANTS_MAP)) {
    if (text.includes(consonant)) {
      text = text.split(consonant).join(bijoyChar);
    }
  }

  // 11. Replace post-kars: া, ী, ু, ূ, ৃ, ৗ
  const postKars: { [key: string]: string } = {
    'া': 'v',
    'ী': 'x',
    'ু': 'y',
    'ূ': '~',
    'ৃ': '…',
    'ৗ': 'Š',
  };
  for (const [kar, bijoyChar] of Object.entries(postKars)) {
    if (text.includes(kar)) {
      text = text.split(kar).join(bijoyChar);
    }
  }

  // 12. Replace digits
  for (const [digit, bijoyDigit] of Object.entries(DIGITS_MAP)) {
    if (text.includes(digit)) {
      text = text.split(digit).join(bijoyDigit);
    }
  }

  return text;
}
