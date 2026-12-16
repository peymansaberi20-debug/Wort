/**
 * برند برنامه — لوگو و بنر هدر.
 *
 * هر وقت لوگو یا بنر را عوض کردی (فایل‌های public با همان اسم)، فقط این عدد را بالا ببر
 * (مثلاً '3' → '4') تا مرورگرها فایل جدید را بگیرند و کش قدیمی نمایش داده نشود.
 * همان عدد را در index.html و public/manifest.webmanifest هم (v=...) عوض کن.
 */
export const BRAND_VERSION = '3';

const BASE: string = ((import.meta as any).env?.BASE_URL as string) || './';

export const BANNER_WEBP = `${BASE}peyman-banner.webp?v=${BRAND_VERSION}`;
export const BANNER_PNG = `${BASE}peyman-banner.png?v=${BRAND_VERSION}`;
export const LOGO_192 = `${BASE}IMG_9115.png?v=${BRAND_VERSION}`;
