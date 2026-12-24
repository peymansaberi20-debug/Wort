import React, { useState } from 'react';

/** فهرست کامل، تکه‌تکه؛ ته آن «مشاهده بیشتر» */
export function MoreList<T>({ items, render, step = 30 }: { items: T[]; render: (x: T) => React.ReactNode; step?: number }) {
  const [n, setN] = useState(step);
  return (
    <>
      {items.slice(0, n).map(render)}
      {items.length > n && <button data-no-ico type="button" onClick={() => setN(n + step)} className="w-full min-h-11 rounded-full bg-primary-soft text-primary text-xs font-bold">مشاهده بیشتر</button>}
    </>
  );
}
