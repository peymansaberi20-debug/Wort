/** کتابخانهٔ عمومی Shadowing — Firestore: shadowLibrary/{clipId} */
import { getAuth } from 'firebase/auth';
import { collection, doc, getDocs, getFirestore, limit, orderBy, query, setDoc } from 'firebase/firestore';
import { ensureFirebase } from './cloud';
import { newClipId, type ShadowClip } from './shadowStore';

const COL = 'shadowLibrary';
export type LibraryItem = Pick<ShadowClip, 'id' | 'title' | 'lvl' | 'genre' | 'kind' | 'duration' | 'source' | 'segs' | 'createdAt'>;

/** فقط کلیپ لینک‌دارِ خود کاربر؛ پیشرفت، امتیاز و فایل منتشر نمی‌شود */
export async function publishClip(c: ShadowClip): Promise<'ok' | 'skip' | 'login' | 'error'> {
  if (!c.source || c.libId) return 'skip';
  try {
    ensureFirebase();
    const user = getAuth().currentUser;
    if (!user) return 'login';
    const source = c.source.type === 'url' ? { ...c.source, stream: true } : c.source;
    const data = { id: c.id, owner: user.uid, title: c.title, lvl: c.lvl, genre: c.genre || '', kind: c.kind, duration: c.duration, source, segs: c.segs, createdAt: c.createdAt };
    await setDoc(doc(getFirestore(), COL, c.id), JSON.parse(JSON.stringify(data)));
    return 'ok';
  } catch { return 'error'; }
}

export async function listLibrary(max: number): Promise<LibraryItem[]> {
  ensureFirebase();
  const snap = await getDocs(query(collection(getFirestore(), COL), orderBy('createdAt', 'desc'), limit(max)));
  return snap.docs.map(d => d.data() as LibraryItem).filter(i => i.source && Array.isArray(i.segs));
}

export const fromLibrary = (i: LibraryItem): ShadowClip => ({
  id: newClipId(), libId: i.id, title: i.title, lvl: i.lvl, genre: i.genre || '', kind: i.kind, mime: '', size: 0,
  duration: i.duration, source: i.source, segs: i.segs, prog: {}, createdAt: Date.now(),
});
