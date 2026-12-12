/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * kasusData.ts — دستهٔ «Kasus — حالت‌های دستوری» در تب گرامر: ۴ تب (Nominativ، Akkusativ، Dativ، Genitiv).
 * فعلاً خالی است؛ آموزش و تمرین‌ها بعداً به‌صورت جداگانه به هر تب اضافه می‌شوند.
 */

export type KasusTopicId = 'nom' | 'akk' | 'dat' | 'gen';
export type KasusMode = 'kasus_nom' | 'kasus_akk' | 'kasus_dat' | 'kasus_gen';

export interface KasusTopic { id: KasusTopicId; mode: KasusMode; label: string; icon: string; desc: string; fa: string }

/** برچسب دسته در GRAMMATIK_CATS — کلید WW_CAT_TOPICS (بازی و گرامر) باید دقیقاً همین باشد */
export const KASUS_CAT_LABEL = 'Kasus — حالت‌های دستوری';

export const KASUS_TOPICS: KasusTopic[] = [
  { id: 'nom', mode: 'kasus_nom', label: 'Nominativ', fa: 'نومیناتیو', icon: '1️⃣', desc: 'حالت فاعلی (Wer? Was?) — به‌زودی' },
  { id: 'akk', mode: 'kasus_akk', label: 'Akkusativ', fa: 'اکوزاتیو', icon: '2️⃣', desc: 'حالت مفعولی مستقیم (Wen? Was?) — به‌زودی' },
  { id: 'dat', mode: 'kasus_dat', label: 'Dativ', fa: 'داتیو', icon: '3️⃣', desc: 'حالت مفعولی غیرمستقیم (Wem?) — به‌زودی' },
  { id: 'gen', mode: 'kasus_gen', label: 'Genitiv', fa: 'گنتیو', icon: '4️⃣', desc: 'حالت اضافه / مالکیت (Wessen?) — به‌زودی' },
];

export const KASUS_BY_MODE: Record<string, KasusTopic> = Object.fromEntries(KASUS_TOPICS.map(t => [t.mode, t]));
export const KASUS_MODES: KasusMode[] = KASUS_TOPICS.map(t => t.mode);
export const isKasusMode = (m: string | null | undefined): m is KasusMode => !!m && m in KASUS_BY_MODE;
