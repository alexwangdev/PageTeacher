// Regression: firebase/ai sends ONLY_ON_DEVICE requests to the cloud when the browser has no Prompt API
// (no on-device adapter is created). The web router must refuse before any request is made.
import { OnDeviceUnavailable } from '../ai/errors';
import { generate } from '../ai/router.web';

const mockGenerateContent = jest.fn();
jest.mock('firebase/ai', () => ({
  AIError: class AIError extends Error {},
  AIErrorCode: { UNSUPPORTED: 'unsupported', API_NOT_ENABLED: 'api-not-enabled' },
  GoogleAIBackend: class {},
  InferenceMode: { PREFER_ON_DEVICE: 'prefer_on_device', ONLY_ON_DEVICE: 'only_on_device', PREFER_IN_CLOUD: 'prefer_in_cloud', ONLY_IN_CLOUD: 'only_in_cloud' },
  InferenceSource: { ON_DEVICE: 'on_device', IN_CLOUD: 'in_cloud' },
  getAI: () => ({}),
  getGenerativeModel: () => ({ generateContent: (...a: unknown[]) => mockGenerateContent(...a) }),
}));
jest.mock('../firebase/index.web', () => ({ initFirebase: () => Promise.resolve(), getWebApp: () => ({}) }));
jest.mock('../lib/config', () => ({ getExtra: () => ({ geminiModel: 'm' }) }));
jest.mock('../lib/online', () => ({ isOnline: () => true }));

const cloudAnswer = { response: { text: () => '{"answer":"x"}', inferenceSource: 'in_cloud', candidates: [] } };

beforeEach(() => {
  mockGenerateContent.mockReset().mockResolvedValue(cloudAnswer);
  delete (globalThis as { LanguageModel?: unknown }).LanguageModel;
});

describe('web router, ONLY_ON_DEVICE', () => {
  it('refuses without the Prompt API and sends nothing', async () => {
    await expect(generate({ mode: 'ONLY_ON_DEVICE', prompt: 'p', lang: 'en-US' })).rejects.toBeInstanceOf(OnDeviceUnavailable);
    expect(mockGenerateContent).not.toHaveBeenCalled();
  });

  it('discards a cloud answer even if the SDK returns one', async () => {
    (globalThis as { LanguageModel?: unknown }).LanguageModel = {};
    await expect(generate({ mode: 'ONLY_ON_DEVICE', prompt: 'p', lang: 'en-US' })).rejects.toThrow(/discarded/);
  });

  it('still lets PREFER_ON_DEVICE fall back to the cloud', async () => {
    await expect(generate({ mode: 'PREFER_ON_DEVICE', prompt: 'p', lang: 'en-US' })).resolves.toMatchObject({ source: 'IN_CLOUD' });
  });
});
