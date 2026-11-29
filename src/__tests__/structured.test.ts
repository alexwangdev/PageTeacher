import { AiParseError } from '../ai/errors';
import { isAnswer } from '../ai/prompts';
import { generateJson } from '../ai/structured';

// jest.mock calls are hoisted above the imports by babel-jest.
const mockGenerate = jest.fn();
jest.mock('../ai/router', () => ({ generate: (...a: unknown[]) => mockGenerate(...a) }));

const req = { mode: 'PREFER_ON_DEVICE' as const, prompt: 'p', schema: {} };

beforeEach(() => mockGenerate.mockReset());

describe('generateJson', () => {
  it('parses fenced JSON and keeps the router source', async () => {
    mockGenerate.mockResolvedValueOnce({ text: '```json\n{"answer":"Yes."}\n```', source: 'ON_DEVICE', mode: 'PREFER_ON_DEVICE' });
    await expect(generateJson(req, isAnswer)).resolves.toEqual({ data: { answer: 'Yes.' }, source: 'ON_DEVICE', mode: 'PREFER_ON_DEVICE' });
  });

  it('retries once on invalid output', async () => {
    mockGenerate
      .mockResolvedValueOnce({ text: 'Sure! Here is the answer', source: 'IN_CLOUD', mode: 'PREFER_ON_DEVICE' })
      .mockResolvedValueOnce({ text: '{"answer":"Ok"}', source: 'IN_CLOUD', mode: 'PREFER_ON_DEVICE' });
    await expect(generateJson(req, isAnswer)).resolves.toMatchObject({ data: { answer: 'Ok' }, source: 'IN_CLOUD' });
    expect(mockGenerate).toHaveBeenCalledTimes(2);
  });

  it('throws AiParseError after two bad outputs and never returns raw text', async () => {
    mockGenerate.mockResolvedValue({ text: '{"answer": ""}', source: 'IN_CLOUD', mode: 'PREFER_ON_DEVICE' });
    await expect(generateJson(req, isAnswer)).rejects.toBeInstanceOf(AiParseError);
    expect(mockGenerate).toHaveBeenCalledTimes(2);
  });
});
