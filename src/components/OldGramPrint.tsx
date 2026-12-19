import React from 'react';
import { PrintPreview, prFa, prG, toFa } from './trainerUI';

/** یک سؤال از تمرین‌های گرامرِ مبتنی بر واژه (Artikel، جمع، صرف، زمان‌ها، صفت، حالت) برای برگهٔ A4 */
export interface OldGramRow { q: string; a: string; fa?: string }

/**
 * برگهٔ چاپ تمرین‌های قدیمی گرامر: صفحهٔ سؤال‌ها (با خط برای نوشتن) + صفحهٔ پاسخنامه.
 * سؤال‌ها همان صفِ جلسهٔ جاری هستند؛ ردیف‌ها را ExercisesView می‌سازد.
 */
export const OldGramPrint: React.FC<{ title: string; hint?: string; rows: OldGramRow[]; onClose: () => void }> = ({ title, hint, rows, onClose }) => (
  <PrintPreview
    open onClose={onClose}
    title={<span>{title}</span>}
    docTitle={title}
    meta={<>{toFa(rows.length)} سؤال • نام و تاریخ: ...........................</>}
    questions={
      <>
        {hint && <p style={prFa({ fontSize: 11, color: '#333', marginBottom: 10 })}>{hint}</p>}
        <ol dir="ltr" style={{ margin: 0, paddingInlineStart: 24, listStyle: 'decimal', textAlign: 'left' }}>
          {rows.map((r, i) => (
            <li key={i} style={{ fontSize: 12.5, marginBottom: 14, lineHeight: 1.9, breakInside: 'avoid' }}>
              <div style={prG({ fontWeight: 700 })}>{r.q}</div>
              {r.fa && <div style={prFa({ fontSize: 10, color: '#555' })}>{r.fa}</div>}
              <div style={{ borderBottom: '1px solid #777', height: 20 }} />
            </li>
          ))}
        </ol>
      </>
    }
    solutions={
      <ol dir="ltr" style={{ margin: 0, paddingInlineStart: 24, listStyle: 'decimal', textAlign: 'left' }}>
        {rows.map((r, i) => (
          <li key={i} style={{ fontSize: 12, marginBottom: 7, lineHeight: 1.8, breakInside: 'avoid' }}>
            <span style={prG({ fontWeight: 700 })}>{r.a}</span>
            {r.fa && <span style={prFa({ fontSize: 10, color: '#444', marginInlineStart: 8 })}> — {r.fa}</span>}
          </li>
        ))}
      </ol>
    }
  />
);
