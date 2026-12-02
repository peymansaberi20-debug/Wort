/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * phraseStore.ts — ویرایش، حذف و افزودنِ کاربر روی بانک عبارت‌های تب Redemittel
 * (Redemittel / Nomen-Verb / Kollokationen / Redewendungen)
 *
 * بانک پایه (data/phrasebank.ts) هرگز دست نمی‌خورد؛ هر تغییر کاربر یک «رکورد» جدا در
 * localStorage (کلید PHRASE_USER) است و روی بانک پایه سوار می‌شود:
 *   add  : عبارت تازهٔ کاربر (id با پیشوند u:)
 *   edit : بازنویسی فیلدهای یک عبارت پایه
 *   del  : حذف یک عبارت پایه (قابل بازگردانی)
 * این کلید در EXTRA_KEYS (trainerKit) است، پس همراه پشتیبان و همگام‌سازی ابری می‌رود.
 */
import { PHRASES, type Phrase, type PhraseKind } from '../data/phrasebank';
import { loadList, saveList, PHRASE_USER } from './trainerKit';

export interface UserRec { id: string; op: 'add' | 'edit' | 'del'; data?: Partial<Phrase>; t: number }

export const isCustom = (id: string): boolean => id.startsWith('u:');

export const loadUserRecs = (): UserRec[] =>
  loadList<UserRec>(PHRASE_USER).filter(r => r && r.id && (r.op === 'add' || r.op === 'edit' || r.op === 'del'));

const save = (recs: UserRec[]): UserRec[] => { saveList(PHRASE_USER, recs); return recs; };

/** بانک پایه + تغییرات کاربر */
export const mergePhrases = (recs: UserRec[]): Phrase[] => {
  const edits = new Map<string, Partial<Phrase>>();
  const dels = new Set<string>();
  const adds: Phrase[] = [];
  for (const r of recs) {
    if (r.op === 'edit' && r.data) edits.set(r.id, r.data);
    else if (r.op === 'del') dels.add(r.id);
    else if (r.op === 'add' && r.data && r.data.de && r.data.fa && r.data.kind) adds.push({ ...(r.data as Phrase), id: r.id });
  }
  const base = PHRASES
    .filter(p => !dels.has(p.id))
    .map(p => (edits.has(p.id) ? ({ ...p, ...edits.get(p.id), id: p.id, kind: p.kind } as Phrase) : p));
  return [...base, ...adds];
};

export const newId = (kind: PhraseKind): string => `u:${kind}:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const addUserPhrase = (data: Omit<Phrase, 'id'>): { recs: UserRec[]; id: string } => {
  const id = newId(data.kind);
  const recs = loadUserRecs();
  recs.push({ id, op: 'add', data: { ...data }, t: Date.now() });
  return { recs: save(recs), id };
};

/** ویرایش (عبارت پایه یا عبارت خودِ کاربر) */
export const updatePhrase = (id: string, data: Partial<Phrase>): UserRec[] => {
  const recs = loadUserRecs();
  const i = recs.findIndex(r => r.id === id);
  const clean: Partial<Phrase> = { ...data };
  delete (clean as any).id; delete (clean as any).kind;
  if (isCustom(id)) {
    if (i >= 0 && recs[i].op === 'add') recs[i] = { ...recs[i], data: { ...recs[i].data, ...clean }, t: Date.now() };
  } else if (i >= 0) {
    recs[i] = { id, op: 'edit', data: { ...recs[i].data, ...clean }, t: Date.now() };
  } else {
    recs.push({ id, op: 'edit', data: clean, t: Date.now() });
  }
  return save(recs);
};

/** حذف: عبارت خودِ کاربر برای همیشه؛ عبارت پایه با رکورد del (قابل بازگردانی) */
export const deletePhrase = (id: string): UserRec[] => {
  let recs = loadUserRecs().filter(r => r.id !== id);
  if (!isCustom(id)) recs = [...recs, { id, op: 'del', t: Date.now() }];
  return save(recs);
};

/** بازگردانی یک عبارت پایه به حالت اصلی (برمی‌دارد edit یا del را) */
export const restorePhrase = (id: string): UserRec[] => save(loadUserRecs().filter(r => r.id !== id || r.op === 'add'));

/** بازگردانی همهٔ حذف‌شده‌های پایه (اختیاراً فقط یک نوع) */
export const restoreAllDeleted = (kind?: PhraseKind): UserRec[] => {
  const baseKind = new Map(PHRASES.map(p => [p.id, p.kind]));
  return save(loadUserRecs().filter(r => !(r.op === 'del' && (!kind || baseKind.get(r.id) === kind))));
};

export const deletedCount = (recs: UserRec[], kind: PhraseKind): number => {
  const baseKind = new Map(PHRASES.map(p => [p.id, p.kind]));
  return recs.filter(r => r.op === 'del' && baseKind.get(r.id) === kind).length;
};

export const isEditedBase = (recs: UserRec[], id: string): boolean => recs.some(r => r.id === id && r.op === 'edit');
