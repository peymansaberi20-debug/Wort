/**
 * برند برنامه — لوگوی کوچک هدر.
 *
 * هر وقت لوگو را عوض کردی (فایل‌های public با همان اسم)، این عدد را بالا ببر
 * (مثلاً '3' → '4') تا مرورگرها فایل جدید را بگیرند و کش قدیمی نمایش داده نشود.
 * همان عدد را در index.html و public/manifest.webmanifest هم (v=...) عوض کن.
 */
export const BRAND_VERSION = '4';

const BASE: string = ((import.meta as any).env?.BASE_URL as string) || './';

export const LOGO_192 = `${BASE}IMG_9115.png?v=${BRAND_VERSION}`;
