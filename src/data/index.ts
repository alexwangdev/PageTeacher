// Data contract. Implementations: index.web.ts (Firebase Web SDK) and index.native.ts
// (React Native Firebase). Firestore's local cache provides the offline bookshelf (§6).
import type { AttemptInput, ChapterPatch, ChapterRecord, LessonRecord, PagePatch, PageRecord, MistakeInput, MistakeRecord, TopicPatch, TopicRecord, Unsubscribe } from './types';

export type { AttemptInput, ChapterPatch, ChapterRecord, LessonRecord, MistakeInput, MistakeRecord, TopicPatch, TopicRecord, PagePatch, PageRecord, TextPath, Unsubscribe } from './types';

export declare function newPageId(): string;
/** Writes locally at once (queued offline); never blocks on the network. Also files it on the user's default book. */
export declare function savePage(page: Omit<PageRecord, 'owner' | 'bookId' | 'createdAt'>): Promise<PageRecord>;
export declare function updatePage(id: string, patch: PagePatch): void;
export declare function deletePage(id: string): void;
export declare function watchPage(id: string, cb: (page: PageRecord | null) => void): Unsubscribe;
export declare function watchShelf(cb: (pages: PageRecord[]) => void): Unsubscribe;
/** Standard path only. Uploads to `users/{uid}/pages/{pageId}.jpg` and returns that path. Callers must not block on it. */
export declare function uploadPageImage(pageId: string, base64: string, mimeType: string): Promise<string>;
export declare function recordAttempt(a: AttemptInput): void;
/** Lecture for one page; id is `lecture_<pageId>`. */
export declare function saveLesson(lesson: Omit<LessonRecord, 'owner' | 'createdAt'>): Promise<LessonRecord>;
export declare function watchLesson(id: string, cb: (lesson: LessonRecord | null) => void): Unsubscribe;
export declare function newLessonId(): string;
/** Teacher chapter lesson, stored in `lessons` with kind 'chapter'. Local write first, syncs later. */
export declare function saveChapter(ch: Omit<ChapterRecord, 'owner' | 'createdAt' | 'updatedAt'>): Promise<ChapterRecord>;
export declare function updateChapter(id: string, patch: ChapterPatch): void;
export declare function deleteChapter(id: string): void;
export declare function watchChapter(id: string, cb: (ch: ChapterRecord | null) => void): Unsubscribe;
export declare function watchChapters(cb: (chs: ChapterRecord[]) => void): Unsubscribe;
/** Topic explainer, stored in `lessons` with kind 'topic'. Local write first, syncs later. */
export declare function saveTopic(t: Omit<TopicRecord, 'owner' | 'createdAt' | 'quiz' | 'quizSource'>): Promise<TopicRecord>;
export declare function updateTopic(id: string, patch: TopicPatch): void;
export declare function deleteTopic(id: string): void;
export declare function watchTopic(id: string, cb: (t: TopicRecord | null) => void): Unsubscribe;
export declare function watchTopics(cb: (ts: TopicRecord[]) => void): Unsubscribe;
/** Wrong quiz answer -> mistake book. Same question again only bumps wrongCount. */
export declare function addMistake(m: MistakeInput): void;
/** Answered correctly in review: leaves the mistake book. */
export declare function removeMistake(id: string): void;
export declare function watchMistakes(cb: (ms: MistakeRecord[]) => void): Unsubscribe;
