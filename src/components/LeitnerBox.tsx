import React from 'react';

const CARDS = ['#ef4444', '#f59e0b', '#eab308', '#22c55e', '#3b82f6'];

/** جعبهٔ لایتنر صفحهٔ اول: پنج خانه با کارت‌هایی که از جعبه بیرون زده‌اند */
export const LeitnerBox: React.FC<{ onOpen: () => void }> = ({ onOpen }) => (
  <button type="button" data-no-ico onClick={onOpen} aria-label="جعبه لایتنر"
    className="relative flex-none w-full h-[7.5rem] !bg-transparent !border-0 !shadow-none p-0 active:scale-[.98] transition-transform">
    <span className="absolute top-0 right-1 text-xs font-extrabold text-muted">جعبه لایتنر</span>
    <svg viewBox="0 0 320 112" width="100%" height="100%" aria-hidden="true">
      <ellipse cx="160" cy="105" rx="140" ry="6" fill="#000" opacity=".15" />
      {/* دیوارهٔ پشتی */}
      <path d="M34 38 H286 L300 62 H20 Z" fill="#7a4a21" />
      {CARDS.map((c, i) => {
        const x = 42 + i * 49;
        const y = 30 - i * 5;
        return (
          <g key={c} transform={`rotate(${(i - 2) * 3} ${x + 20} 70)`}>
            <rect x={x} y={y} width="40" height="56" rx="5" fill="#fff" stroke={c} strokeWidth="2" />
            <rect x={x} y={y} width="40" height="11" rx="5" fill={c} />
            <path d={`M${x + 7} ${y + 20}h26M${x + 7} ${y + 27}h18`} stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" />
          </g>
        );
      })}
      {/* بدنهٔ چوبی جلو */}
      <path d="M20 62 H300 L292 100 Q291 104 286 104 H34 Q29 104 28 100 Z" fill="#b7773b" />
      <rect x="18" y="58" width="284" height="8" rx="4" fill="#d69a5b" />
      {CARDS.map((c, i) => (
        <g key={c}>
          <circle cx={62 + i * 49} cy="84" r="10" fill="#fdf3e1" stroke={c} strokeWidth="2.5" />
          <text x={62 + i * 49} y="88" textAnchor="middle" fontSize="12" fontWeight="800" fill="#5b3716">{i + 1}</text>
        </g>
      ))}
    </svg>
  </button>
);
