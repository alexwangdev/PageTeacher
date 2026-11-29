import type { QuizQuestion, Slide } from '../ai/prompts';
import { findQuote, mapQuizToSlides } from '../features/lecture';

// jest.mock calls are hoisted above the imports by babel-jest.
jest.mock('../firebase', () => ({ getConfigValue: () => 'friendly' }));
jest.mock('../ai/router', () => ({ generate: jest.fn() }));

const text = 'Water on Earth moves continuously.\n\nThis movement is called the  water cycle, and it is powered by energy from the Sun.';

describe('findQuote', () => {
  it('finds a quote despite whitespace and case differences', () => {
    const r = findQuote(text, 'this movement is called the water cycle, and it is powered by energy from the sun.');
    expect(r).not.toBeNull();
    const [a, b] = r!;
    expect(text.slice(a, b)).toBe('This movement is called the  water cycle, and it is powered by energy from the Sun');
  });

  it('falls back to a long matching prefix', () => {
    const r = findQuote(text, 'This movement is called the water cycle, and it is driven by heat.');
    expect(r).not.toBeNull();
    expect(text.slice(r![0], r![1]).startsWith('This movement is called the  water cycle')).toBe(true);
  });

  it('returns null for short or missing quotes', () => {
    expect(findQuote(text, 'Sun')).toBeNull();
    expect(findQuote(text, 'Photosynthesis happens in chloroplasts of every leaf cell.')).toBeNull();
  });
});

describe('mapQuizToSlides', () => {
  const seg = (title: string, say: string): Slide => ({ title, bullets: [], lines: [{ say, focus: -1 }] });
  const q = (question: string, answer: string): QuizQuestion => ({
    question,
    options: [answer, 'x', 'y', 'z'],
    answerIndex: 0,
    explanation: '',
  });

  it('maps each question to the slide that teaches it', () => {
    const segments = [
      seg('Evaporation', 'Heat from the Sun turns liquid water into vapour, which rises.'),
      seg('Condensation', 'Vapour cools high up and condenses into droplets that form clouds.'),
      seg('Precipitation', 'Droplets join and fall as rain, snow or hail.'),
    ];
    expect(
      mapQuizToSlides(
        [
          q('What forms clouds?', 'It condenses into droplets'),
          q('What makes liquid water rise?', 'Heat from the Sun'),
          q('Which is precipitation?', 'Snow or hail falling'),
        ],
        segments,
      ),
    ).toEqual([1, 0, 2]);
  });

  it('works for Chinese text', () => {
    const slides = [seg('蒸发', '太阳加热水面，液态水变成水蒸气上升。'), seg('凝结', '水蒸气在高空遇冷凝结成小水滴，形成云。')];
    expect(mapQuizToSlides([q('云是怎么形成的？', '水蒸气遇冷凝结'), q('水为什么会变成水蒸气？', '太阳加热')], slides)).toEqual([1, 0]);
  });
});
