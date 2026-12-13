import { Word } from '../types';

const PLURAL_ONLY = ['Eltern', 'Leute', 'Ferien', 'Kosten', 'Unkosten', 'Möbel', 'Geschwister', 'Lebensmittel', 'Einkünfte', 'Personalien'];

/** آیا خودِ واژهٔ ثبت‌شده اسمِ جمع است؟ (مثل Umstände) */
export const isPluralWord = (w?: Word | null): boolean => {
  if (!w || w.art !== 'die') return false;
  const de = (w.de || '').trim().toLowerCase();
  const pl = (w.pl || '').trim().replace(/^die\s+/i, '').toLowerCase();
  // اسم مؤنث مفرد هیچ‌وقت جمعِ هم‌شکل ندارد
  return pl === de || /^(nur )?(plural|pl\.)$/.test(pl) || PLURAL_ONLY.some(x => x.toLowerCase() === de);
};
