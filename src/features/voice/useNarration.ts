// Plays narrated slides line by line with the system voice. Slides are read from a ref at the
// moment each line starts, so edits made during playback (teacher rehearsal) are what gets spoken.
import { useCallback, useEffect, useRef, useState } from 'react';

import type { Slide } from '../../ai/prompts';
import type { Lang } from '../../lib/lang';
import { speakLine, stopSpeaking } from './speech';

export type NarrationStatus = 'idle' | 'playing' | 'paused';

export interface NarrationPos {
  slide: number;
  line: number;
}

export interface PlayOptions {
  /** Stop after this slide instead of continuing (single-slide re-teach). */
  only?: boolean;
  /** Start at this line of the slide. */
  line?: number;
}

/** 'done' = reached the end (of the deck, or of the slide with `only`); 'stopped' = interrupted. */
export type PlayOutcome = 'done' | 'stopped';

export const RATES = [0.85, 1, 1.25, 1.5] as const;

/** `onEnd` fires whenever playback reaches its end, including after pause -> resume. */
export function useNarration(slides: Slide[], lang: Lang, onEnd?: (info: { only: boolean; slide: number }) => void) {
  const slidesRef = useRef(slides);
  const onEndRef = useRef(onEnd);
  const run = useRef(0);
  const only = useRef(false);
  const [status, setStatus] = useState<NarrationStatus>('idle');
  const [pos, setPos] = useState<NarrationPos>({ slide: 0, line: -1 });
  const posRef = useRef(pos);
  const [rate, setRate] = useState<number>(1);
  const rateRef = useRef(rate);

  // Playback reads these when each line starts, so edits and speed changes apply to the next line.
  useEffect(() => {
    slidesRef.current = slides;
    onEndRef.current = onEnd;
    rateRef.current = rate;
  });

  const move = (p: NarrationPos) => {
    posRef.current = p;
    setPos(p);
  };

  useEffect(
    () => () => {
      run.current++;
      stopSpeaking();
    },
    [],
  );

  const play = useCallback(
    async (slide: number, opts: PlayOptions = {}): Promise<PlayOutcome> => {
      const my = ++run.current;
      only.current = !!opts.only;
      await stopSpeaking();
      if (my !== run.current) return 'stopped';
      setStatus('playing');
      let line = opts.line ?? 0;
      for (let s = slide; s < slidesRef.current.length; s++) {
        const lines = slidesRef.current[s]?.lines ?? [];
        for (let l = s === slide ? line : 0; l < lines.length; l++) {
          if (my !== run.current) return 'stopped';
          move({ slide: s, line: l });
          // Read the line now, so the latest edit is spoken.
          const ln = slidesRef.current[s]?.lines[l];
          const text = ln?.say ?? '';
          // Bilingual versions mark each line's language so it is read with the matching voice.
          if (text.trim() && !(await speakLine(text, ln?.lang ?? lang, rateRef.current))) return 'stopped';
        }
        line = 0;
        if (only.current) break;
      }
      if (my !== run.current) return 'stopped';
      setStatus('idle');
      move({ slide: posRef.current.slide, line: -1 });
      onEndRef.current?.({ only: only.current, slide: posRef.current.slide });
      return 'done';
    },
    [lang],
  );

  const pause = useCallback(async () => {
    run.current++;
    await stopSpeaking();
    setStatus('paused');
  }, []);

  /** Continue from the line that was interrupted. */
  const resume = useCallback(
    () => play(posRef.current.slide, { line: Math.max(0, posRef.current.line), only: only.current }),
    [play],
  );

  const stop = useCallback(async () => {
    run.current++;
    await stopSpeaking();
    setStatus('idle');
    move({ slide: posRef.current.slide, line: -1 });
  }, []);

  /** Show a slide without speaking. */
  const show = useCallback(async (slide: number) => {
    run.current++;
    await stopSpeaking();
    setStatus('idle');
    move({ slide, line: -1 });
  }, []);

  return { status, pos, rate, setRate, play, pause, resume, stop, show };
}

export type Narration = ReturnType<typeof useNarration>;
