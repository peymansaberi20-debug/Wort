import { AppState, Word, HistItem } from '../types';
import { WordDupIndex } from './duplicates';

/**
 * Lossless merge of two AppState copies (local device ↔ cloud mirror).
 *
 * Why: AutoCloudSync used to replace the whole cloud with the local snapshot,
 * so a device with 18 words wiped a cloud library of 500 words. Merging keeps
 * every word from both sides — the union is always >= the bigger side.
 *
 * Rules:
 * - A word is identified by its id OR by the app-wide duplicate rule (art + de).
 * - Same word on both sides: the copy with the newer review date (`last`) wins;
 *   ties go to more learning progress (`ok`), then to the richer content, then
 *   to local. Empty content fields of the winner are filled from the loser.
 * - `deletedIds` (words present on this device at session start but deleted
 *   since) propagate to the merge; everything else from the cloud survives.
 * - History: union deduped by item id, newest first. Daily goal: newer date
 *   wins, same date takes the maxima. Settings: newest change wins.
 */

const PROTECTED_FIELDS = new Set(['id', 'acc', 'added', 'last', 'due', 'ivl', 'ease', 'stage', 'ok', 'bad', 'res']);

export interface MergeOptions {
  /** Word ids deliberately deleted on this device during the session. */
  deletedIds?: Set<string>;
}

const richness = (w: Word): number => JSON.stringify(w || {}).length;

/** Newer review beats more reviews beats richer content. `richness` (a JSON.stringify of the
 *  whole word, images included) is computed only on a real tie — it used to run for every pair. */
function betterOf(a: Word, b: Word): [Word, Word] {
  const la = Number(a.last) || 0, lb = Number(b.last) || 0;
  if (la !== lb) return la > lb ? [a, b] : [b, a];
  const oa = Number(a.ok) || 0, ob = Number(b.ok) || 0;
  if (oa !== ob) return oa > ob ? [a, b] : [b, a];
  const ra = richness(a), rb = richness(b);
  if (ra !== rb) return ra > rb ? [a, b] : [b, a];
  return [a, b];
}

/** Bidirectional content fill: winner keeps its values, its gaps come from the loser. */
function mergeWordPair(a: Word, b: Word): Word {
  const [winner, loser] = betterOf(a, b);
  const out: any = { ...winner };
  (Object.keys(loser) as (keyof Word)[]).forEach(k => {
    if (PROTECTED_FIELDS.has(k)) return;
    const wv = (winner as any)[k];
    const lv = (loser as any)[k];
    const wEmpty = wv === null || wv === undefined || wv === '' || (Array.isArray(wv) && !wv.length);
    const lOk = lv !== null && lv !== undefined && lv !== '';
    if (wEmpty && lOk) out[k] = lv;
  });
  out.acc = Array.from(new Set([...(a.acc || []), ...(b.acc || [])]));
  const hidden = Array.from(new Set([...(a.famHidden || []), ...(b.famHidden || [])]));
  if (hidden.length) out.famHidden = hidden;
  // جابه‌جایی دستی بین خانواده‌ها: تازه‌ترین انتخاب برنده است
  const pinned = (Number(a.famPinAt) || 0) >= (Number(b.famPinAt) || 0) ? a : b;
  if (pinned.famPin) {
    out.famPin = pinned.famPin;
    out.famPinAt = pinned.famPinAt;
  }
  return out as Word;
}

/**
 * Pure: merges the cloud state into the local state. Nothing on either side is
 * lost (except ids listed in `deletedIds`); the local copy keeps its identity.
 */
export function mergeStates(local: AppState, cloud: AppState, opts: MergeOptions = {}): AppState {
  const deleted = opts.deletedIds || new Set<string>();
  const byId = new Map<string, Word>();
  const dupIdx = new WordDupIndex();
  const posOf = new Map<Word, number>();
  const outWords: Word[] = [];

  const absorb = (cand: Word) => {
    if (!cand || !cand.de || deleted.has(cand.id)) return;
    const dup = byId.get(cand.id) || dupIdx.find(cand.de, cand.art);
    if (!dup) {
      byId.set(cand.id, cand);
      posOf.set(cand, outWords.length);
      dupIdx.add(cand);
      outWords.push(cand);
      return;
    }
    const merged = mergeWordPair(dup, cand);
    const idx = posOf.get(dup);
    if (idx !== undefined) outWords[idx] = merged;
    else outWords.push(merged);
    posOf.delete(dup);
    posOf.set(merged, idx !== undefined ? idx : outWords.length - 1);
    dupIdx.replace(dup, merged);
    if (byId.get(dup.id) === dup) byId.delete(dup.id);
    byId.set(merged.id, merged);
  };

  local.words.forEach(absorb);
  (cloud.words || []).forEach(absorb);

  // history: union of both sides. NOTE: `id` is the WORD id (many entries share it), so the
  // dedupe key must be id + time + type — deduping by id alone collapsed the history to one
  // entry per word and wiped the 7-day statistics. Order is always oldest → newest, because
  // the app appends new entries at the end and trims (slice/splice) from the front.
  const histByKey = new Map<string, HistItem>();
  for (const h of local.hist || []) if (h && h.id) histByKey.set(`${h.id}|${h.t}|${h.type}`, h);
  for (const h of cloud.hist || []) {
    if (!h || !h.id) continue;
    const k = `${h.id}|${h.t}|${h.type}`;
    if (!histByKey.has(k)) histByKey.set(k, h);
  }
  const hist = Array.from(histByKey.values()).sort((x, y) => (x.t || 0) - (y.t || 0));

  // daily goal: newer date wins; on the same date keep the maxima
  const ld = local.daily || { d: '', n: 0, r: 0 };
  const cd = cloud.daily || { d: '', n: 0, r: 0 };
  const daily = ld.d > cd.d ? ld
    : cd.d > ld.d ? cd
    : {
        d: ld.d || cd.d,
        n: Math.max(ld.n || 0, cd.n || 0),
        r: Math.max(ld.r || 0, cd.r || 0),
        sn: Math.max(ld.sn || 0, cd.sn || 0),
        sr: Math.max(ld.sr || 0, cd.sr || 0)
      };

  // settings: the copy changed most recently wins (ties → local); the other one fills missing keys.
  // fontScale and voice belong to the device and never travel.
  const ls: any = local.set || {}, cs: any = cloud.set || {};
  const cloudNewer = (cs.setAt || 0) > (ls.setAt || 0);
  const set = (cloudNewer ? { ...ls, ...cs } : { ...cs, ...ls }) as any;
  for (const k of ['fontScale', 'voice']) if (ls[k] !== undefined) set[k] = ls[k];

  return {
    v: Math.max(local.v || 1, cloud.v || 1),
    sv: Math.max(local.sv || 1, cloud.sv || 1),
    words: outWords,
    hist,
    set,
    daily,
  } as AppState;
}

/** True when the two states hold the same word/history ids, daily goal and settings. */
export function sameWordSets(a: AppState, b: AppState): boolean {
  const ids = (s: AppState) => s.words.map(w => w.id).sort().join(',');
  const hids = (s: AppState) => s.hist.map(h => `${h.id}|${h.t}|${h.type}`).sort().join(',');
  return ids(a) === ids(b) && hids(a) === hids(b)
    && JSON.stringify(a.daily) === JSON.stringify(b.daily)
    && JSON.stringify(a.set) === JSON.stringify(b.set);
}
