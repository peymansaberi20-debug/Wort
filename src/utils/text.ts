/** یکسان‌سازی متن برای جستجو: حروف فارسی/عربی، اعراب، نیم‌فاصله، umlaut/ß و بزرگی حروف. */
export const norm = (s: string | null | undefined): string =>
  String(s ?? '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u')
    .replace(/[\u200c\u200e\u200f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** آیا یکی از فیلدها عبارت جستجو را دارد؟ (عبارت خالی = همه) */
export const matches = (query: string, ...fields: (string | null | undefined)[]): boolean => {
  const q = norm(query);
  return !q || fields.some(f => norm(f).includes(q));
};
