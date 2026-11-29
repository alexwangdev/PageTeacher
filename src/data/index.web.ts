// Web data layer: Firebase Web SDK only.
import { getAuth } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getFirestore,
  increment,
  onSnapshot,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { getStorage, ref, uploadString } from 'firebase/storage';

import { getWebApp, initFirebase } from '../firebase/index.web';
import { attemptDoc, chapterOrder, mistakeId, normalizeChapter, normalizeLesson, normalizeMistake, normalizeTopic, normalizePage, pagePatchToUpdate, shelfOrder, stripUndefined } from './shared';
import type { AttemptInput, ChapterPatch, ChapterRecord, LessonRecord, MistakeInput, MistakeRecord, PagePatch, PageRecord, TopicPatch, TopicRecord, Unsubscribe } from './types';

const db = () => getFirestore(getWebApp());

function uid(): string {
  const u = getAuth(getWebApp()).currentUser;
  if (!u) throw new Error('Not signed in.');
  return u.uid;
}

const logWriteError = (what: string) => (e: unknown) => console.warn(`[data] ${what} failed`, e);

export function newPageId(): string {
  return doc(collection(db(), 'pages')).id;
}

export async function savePage(page: Omit<PageRecord, 'owner' | 'bookId' | 'createdAt'>): Promise<PageRecord> {
  await initFirebase();
  const owner = uid();
  const bookId = `${owner}_loose`;
  const record: PageRecord = { ...page, owner, bookId, createdAt: Date.now() };
  // Not awaited: with the persistent cache the write is visible locally at once and syncs later.
  setDoc(doc(db(), 'pages', page.id), stripUndefined(record)).catch(logWriteError('save page'));
  setDoc(
    doc(db(), 'books', bookId),
    { owner, title: 'My pages', createdAt: record.createdAt, pageCount: increment(1) },
    { merge: true },
  ).catch(logWriteError('update book'));
  return record;
}

export function updatePage(id: string, patch: PagePatch): void {
  setDoc(doc(db(), 'pages', id), pagePatchToUpdate(patch), { merge: true }).catch(logWriteError('update page'));
}

export function deletePage(id: string): void {
  deleteDoc(doc(db(), 'pages', id)).catch(logWriteError('delete page'));
}

function afterInit(start: () => Unsubscribe): Unsubscribe {
  let unsub: Unsubscribe | null = null;
  let cancelled = false;
  initFirebase().then(() => {
    if (!cancelled) unsub = start();
  });
  return () => {
    cancelled = true;
    unsub?.();
  };
}

export function watchPage(id: string, cb: (page: PageRecord | null) => void): Unsubscribe {
  return afterInit(() =>
    onSnapshot(
      doc(db(), 'pages', id),
      (s) => cb(s.exists() ? normalizePage(s.id, s.data()) : null),
      (e) => {
        console.warn('[data] watch page', e);
        cb(null);
      },
    ),
  );
}

export function watchShelf(cb: (pages: PageRecord[]) => void): Unsubscribe {
  return afterInit(() =>
    onSnapshot(
      // Equality filter only (no orderBy) so no composite index is needed; sorted client-side.
      query(collection(db(), 'pages'), where('owner', '==', uid())),
      (s) => cb(shelfOrder(s.docs.map((d) => normalizePage(d.id, d.data())))),
      (e) => console.warn('[data] watch shelf', e),
    ),
  );
}

export async function uploadPageImage(pageId: string, base64: string, mimeType: string): Promise<string> {
  await initFirebase();
  const path = `users/${uid()}/pages/${pageId}.jpg`;
  await uploadString(ref(getStorage(getWebApp()), path), base64, 'base64', { contentType: mimeType });
  return path;
}

export function recordAttempt(a: AttemptInput): void {
  setDoc(doc(collection(db(), 'attempts')), attemptDoc(a, uid())).catch(logWriteError('record attempt'));
}

export async function saveLesson(lesson: Omit<LessonRecord, 'owner' | 'createdAt'>): Promise<LessonRecord> {
  await initFirebase();
  const record: LessonRecord = { ...lesson, owner: uid(), createdAt: Date.now() };
  setDoc(doc(db(), 'lessons', lesson.id), stripUndefined(record)).catch(logWriteError('save lesson'));
  return record;
}

export function watchLesson(id: string, cb: (lesson: LessonRecord | null) => void): Unsubscribe {
  return afterInit(() =>
    onSnapshot(
      doc(db(), 'lessons', id),
      (s) => {
        const data = s.data();
        cb(data ? normalizeLesson(s.id, data) : null);
      },
      (e) => {
        console.warn('[data] watch lesson', e);
        cb(null);
      },
    ),
  );
}

export function newLessonId(): string {
  return doc(collection(db(), 'lessons')).id;
}

export async function saveChapter(ch: Omit<ChapterRecord, 'owner' | 'createdAt' | 'updatedAt'>): Promise<ChapterRecord> {
  await initFirebase();
  const t = Date.now();
  const record: ChapterRecord = { ...ch, owner: uid(), createdAt: t, updatedAt: t };
  setDoc(doc(db(), 'lessons', ch.id), stripUndefined(record)).catch(logWriteError('save chapter'));
  return record;
}

export function updateChapter(id: string, patch: ChapterPatch): void {
  setDoc(doc(db(), 'lessons', id), stripUndefined({ ...patch, updatedAt: Date.now() }), { merge: true }).catch(
    logWriteError('update chapter'),
  );
}

export function deleteChapter(id: string): void {
  deleteDoc(doc(db(), 'lessons', id)).catch(logWriteError('delete chapter'));
}

export function watchChapter(id: string, cb: (ch: ChapterRecord | null) => void): Unsubscribe {
  return afterInit(() =>
    onSnapshot(
      doc(db(), 'lessons', id),
      (s) => {
        const data = s.data();
        cb(data ? normalizeChapter(s.id, data) : null);
      },
      (e) => {
        console.warn('[data] watch chapter', e);
        cb(null);
      },
    ),
  );
}

export function watchChapters(cb: (chs: ChapterRecord[]) => void): Unsubscribe {
  return afterInit(() =>
    onSnapshot(
      // Owner filter only (no composite index); kind is filtered client-side.
      query(collection(db(), 'lessons'), where('owner', '==', uid())),
      (s) =>
        cb(chapterOrder(s.docs.map((d) => normalizeChapter(d.id, d.data())).filter((c): c is ChapterRecord => c !== null))),
      (e) => console.warn('[data] watch chapters', e),
    ),
  );
}

export async function saveTopic(t: Omit<TopicRecord, 'owner' | 'createdAt' | 'quiz' | 'quizSource'>): Promise<TopicRecord> {
  await initFirebase();
  const record: TopicRecord = { ...t, quiz: null, quizSource: null, owner: uid(), createdAt: Date.now() };
  setDoc(doc(db(), 'lessons', t.id), stripUndefined(record)).catch(logWriteError('save topic'));
  return record;
}

export function updateTopic(id: string, patch: TopicPatch): void {
  setDoc(doc(db(), 'lessons', id), stripUndefined(patch), { merge: true }).catch(logWriteError('update topic'));
}

export function deleteTopic(id: string): void {
  deleteDoc(doc(db(), 'lessons', id)).catch(logWriteError('delete topic'));
}

export function watchTopic(id: string, cb: (t: TopicRecord | null) => void): Unsubscribe {
  return afterInit(() =>
    onSnapshot(
      doc(db(), 'lessons', id),
      (s) => {
        const data = s.data();
        cb(data ? normalizeTopic(s.id, data) : null);
      },
      (e) => {
        console.warn('[data] watch topic', e);
        cb(null);
      },
    ),
  );
}

export function watchTopics(cb: (ts: TopicRecord[]) => void): Unsubscribe {
  return afterInit(() =>
    onSnapshot(
      query(collection(db(), 'lessons'), where('owner', '==', uid())),
      (s) =>
        cb(
          s.docs
            .map((d) => normalizeTopic(d.id, d.data()))
            .filter((t): t is TopicRecord => t !== null)
            .sort((a, b) => b.createdAt - a.createdAt),
        ),
      (e) => console.warn('[data] watch topics', e),
    ),
  );
}

export function addMistake(m: MistakeInput): void {
  const owner = uid();
  setDoc(
    doc(db(), 'mistakes', mistakeId(owner, m)),
    stripUndefined({ ...m, owner, wrongCount: increment(1), lastWrongAt: Date.now() }),
    { merge: true },
  ).catch(logWriteError('add mistake'));
}

export function removeMistake(id: string): void {
  deleteDoc(doc(db(), 'mistakes', id)).catch(logWriteError('remove mistake'));
}

export function watchMistakes(cb: (ms: MistakeRecord[]) => void): Unsubscribe {
  return afterInit(() =>
    onSnapshot(
      query(collection(db(), 'mistakes'), where('owner', '==', uid())),
      (s) =>
        cb(
          s.docs
            .map((d) => normalizeMistake(d.id, d.data()))
            .filter((m): m is MistakeRecord => m !== null)
            .sort((a, b) => b.lastWrongAt - a.lastWrongAt),
        ),
      (e) => {
        // e.g. rules not deployed yet: show an empty book instead of loading forever.
        console.warn('[data] watch mistakes', e);
        cb([]);
      },
    ),
  );
}
