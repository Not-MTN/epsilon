/** Pure helpers for /speed: FSRS interval labels and keyboard mapping. */

export function formatFsrsInterval(ms: number, toFa: (n: number) => string): string {
  const mins = Math.max(0, Math.round(ms / 60000));
  if (mins < 60) return mins < 1 ? 'کمتر از یک دقیقه' : `${toFa(mins)} دقیقه`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${toFa(hours)} ساعت`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${toFa(days)} روز`;
  const weeks = Math.round(days / 7);
  if (weeks < 5) return `${toFa(weeks)} هفته`;
  return `${toFa(Math.max(1, Math.round(days / 30)))} ماه`;
}

/** Keys 1–4 map to the four ratings (دوباره، سخت، خوب، عالی). Returns the rating index or null. */
export function ratingIndexForKey(key: string): number | null {
  if (key === '1') return 0;
  if (key === '2') return 1;
  if (key === '3') return 2;
  if (key === '4') return 3;
  return null;
}

export const RATING_LABELS = ['دوباره', 'سخت', 'خوب', 'عالی'] as const;
