import { ClassDefinition } from '../types';

/**
 * Returns a numerical rank for a class based on standard Bangladeshi madrasa & school hierarchy:
 * 1. Play / প্লে
 * 2. Nursery / Shishu / নার্সারী / শিশু শ্রেণি (Priority 20)
 * 3. Class 1 / নূরানী ১ম জামাত / ১ম শ্রেণি (Priority 30-35)
 * 4. Class 2 / নূরানী ২য় জামাত / ২য় শ্রেণি (Priority 40-45)
 * 5. Class 3 / নূরানী ৩য় জামাত / ৩য় শ্রেণি (Priority 50-55)
 * 6. Class 4 / ৪র্থ শ্রেণি (Priority 60)
 * 7. Class 5 / ৫ম শ্রেণি (Priority 70)
 * 8. Class 6 / ৬ষ্ঠ শ্রেণি (Priority 80)
 * 9. Class 7 / ৭ম শ্রেণি (Priority 90)
 * 10. Class 8 / ৮ম শ্রেণি (Priority 100)
 * 11. Class 9 / ৯ম শ্রেণি (Priority 110)
 * 12. Class 10 / ১০ম শ্রেণি / দাখিল (Priority 120)
 * 13. Alim 1st / একাদশ (Priority 130)
 * 14. Alim 2nd / দ্বাদশ (Priority 140)
 * 15. Hifz / হিফজুল কুরআন বিভাগ (Priority 150)
 * 16. Najera / নাজেরা (Priority 160)
 * 17. Kitab / কিতাব বিভাগ (Priority 170)
 * Others (Priority 200)
 */
export function getClassSortRank(cls: { id?: string; name?: string } | null | undefined): number {
  if (!cls) return 999;
  const name = (cls.name || '').toLowerCase().trim();
  const id = (cls.id || '').toLowerCase().trim();
  const text = `${id} ${name}`;

  // 1. Play
  if (text.includes('প্লে') || text.includes('play')) return 10;

  // 2. Nursery / Shishu (নার্সারী / শিশু শ্রেণি / নূরানী শিশু)
  if (
    text.includes('নার্সার') ||
    text.includes('নুরসার') ||
    text.includes('nursery') ||
    text.includes('শিশু') ||
    text.includes('shishu') ||
    text.includes('কেজি') ||
    text.includes('kg') ||
    text.includes('প্রাক-প্রাথমিক') ||
    text.includes('nurani_shishu') ||
    text.includes('1791796309137')
  ) {
    return 20;
  }

  // 3. Class 1 / নূরানী ১ম জামাত / ১ম শ্রেণি
  // Exclude 10, 11, etc.
  if (
    (text.includes('১ম') ||
      text.includes('প্রথম') ||
      text.includes('class_one') ||
      text.includes('class_1') ||
      text.includes('nurani_one')) &&
    !text.includes('১০ম') &&
    !text.includes('১১শ') &&
    !text.includes('আলিম') &&
    !text.includes('বর্ষ')
  ) {
    if (text.includes('নূরানী') || text.includes('nurani')) return 30;
    return 35;
  }

  // 4. Class 2 / নূরানী ২য় জামাত / ২য় শ্রেণি
  if (
    (text.includes('২য়') ||
      text.includes('২য়') ||
      text.includes('দ্বিতীয়') ||
      text.includes('দ্বিতীয়') ||
      text.includes('class_two') ||
      text.includes('class_2') ||
      text.includes('nurani_two')) &&
    !text.includes('১২শ') &&
    !text.includes('আলিম') &&
    !text.includes('বর্ষ')
  ) {
    if (text.includes('নূরানী') || text.includes('nurani')) return 40;
    return 45;
  }

  // 5. Class 3 / নূরানী ৩য় জামাত / ৩য় শ্রেণি
  if (
    (text.includes('৩য়') ||
      text.includes('৩য়') ||
      text.includes('তৃতীয়') ||
      text.includes('তৃতীয়') ||
      text.includes('class_three') ||
      text.includes('class_3') ||
      text.includes('nurani_three')) &&
    !text.includes('১৩শ')
  ) {
    if (text.includes('নূরানী') || text.includes('nurani')) return 50;
    return 55;
  }

  // 6. Class 4 / ৪র্থ শ্রেণি
  if (
    (text.includes('৪র্থ') ||
      text.includes('চতুর্থ') ||
      text.includes('class_four') ||
      text.includes('class_4')) &&
    !text.includes('১৪শ')
  ) {
    return 60;
  }

  // 7. Class 5 / ৫ম শ্রেণি
  if (
    (text.includes('৫ম') ||
      text.includes('পঞ্চম') ||
      text.includes('class_five') ||
      text.includes('class_5')) &&
    !text.includes('১৫শ')
  ) {
    return 70;
  }

  // 8. Class 6 / ৬ষ্ঠ শ্রেণি
  if (
    (text.includes('৬ষ্ঠ') ||
      text.includes('ষষ্ঠ') ||
      text.includes('class_six') ||
      text.includes('class_6')) &&
    !text.includes('১৬শ')
  ) {
    return 80;
  }

  // 9. Class 7 / ৭ম শ্রেণি
  if (
    (text.includes('৭ম') ||
      text.includes('সপ্তম') ||
      text.includes('class_seven') ||
      text.includes('class_7')) &&
    !text.includes('১৭শ')
  ) {
    return 90;
  }

  // 10. Class 8 / ৮ম শ্রেণি
  if (
    (text.includes('৮ম') ||
      text.includes('অষ্টম') ||
      text.includes('class_eight') ||
      text.includes('class_8') ||
      text.includes('jdc') ||
      text.includes('জেডিসি')) &&
    !text.includes('১৮শ')
  ) {
    return 100;
  }

  // 11. Class 9 / ৯ম শ্রেণি
  if (
    (text.includes('৯ম') ||
      text.includes('নবম') ||
      text.includes('class_nine') ||
      text.includes('class_9')) &&
    !text.includes('১৯শ')
  ) {
    return 110;
  }

  // 12. Class 10 / ১০ম শ্রেণি / দাখিল
  if (
    text.includes('১০ম') ||
    text.includes('দশম') ||
    text.includes('দাখিল') ||
    text.includes('dakhil') ||
    text.includes('class_ten') ||
    text.includes('class_10') ||
    text.includes('ssc')
  ) {
    return 120;
  }

  // 13. Alim 1st / একাদশ
  if (text.includes('১১শ') || text.includes('একাদশ') || (text.includes('আলিম') && text.includes('১ম'))) {
    return 130;
  }

  // 14. Alim 2nd / দ্বাদশ
  if (text.includes('১২শ') || text.includes('দ্বাদশ') || (text.includes('আলিম') && text.includes('২য়'))) {
    return 140;
  }

  // 15. Hifz / হিফজুল কুরআন
  if (
    text.includes('হিফজ') ||
    text.includes('হিফয') ||
    text.includes('hifz') ||
    text.includes('তাহফিজ') ||
    text.includes('তাহফীজ')
  ) {
    return 150;
  }

  // 16. Najera / নাজেরা
  if (text.includes('নাজেরা') || text.includes('নাযেরা') || text.includes('কায়দা') || text.includes('কায়েদা')) {
    return 160;
  }

  // 17. Kitab / কিতাব বিভাগ
  if (
    text.includes('কিতাব') ||
    text.includes('মিজান') ||
    text.includes('নাহবেমির') ||
    text.includes('শরহে') ||
    text.includes('জালালাইন') ||
    text.includes('মেশকাত') ||
    text.includes('দাওরা') ||
    text.includes('তাকমিল') ||
    text.includes('ইফতা')
  ) {
    return 170;
  }

  return 200;
}

/**
 * Sorts any array of classes into standard pedagogical order:
 * Nursery / Shishu first, then 1st, 2nd, 3rd, 4th, 5th, etc.
 */
export function sortClassesByPedagogicalOrder<T extends { id?: string; name?: string }>(classes: T[]): T[] {
  if (!classes || !Array.isArray(classes)) return [];
  return [...classes].sort((a, b) => {
    const rankA = getClassSortRank(a);
    const rankB = getClassSortRank(b);
    if (rankA !== rankB) {
      return rankA - rankB;
    }
    return (a.name || '').localeCompare(b.name || '', 'bn');
  });
}
