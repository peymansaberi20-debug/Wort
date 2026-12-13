import React from 'react';
import { Eye, EyeOff } from 'lucide-react';

/** جایگزین ایموجی‌های 👁 / 🙈 — همان چشم باز و چشم بسته (خط‌خورده) ایکون‌های برنامه */
export const EyeOn: React.FC<{ size?: number; className?: string }> = ({ size = 15, className = '' }) => (
  <Eye size={size} aria-hidden="true" className={`inline-block align-[-2px] ${className}`} />
);
export const EyeOffG: React.FC<{ size?: number; className?: string }> = ({ size = 15, className = '' }) => (
  <EyeOff size={size} aria-hidden="true" className={`inline-block align-[-2px] ${className}`} />
);
