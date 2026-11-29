import { clearActivity, summarize, withActivity } from '../ai/activity';
import { onDeviceSupportsLang } from '../lib/constants';

describe('withActivity', () => {
  beforeEach(() => clearActivity());

  it('records where a call ran and passes the result through', async () => {
    const r = await withActivity({ mode: 'PREFER_ON_DEVICE', prompt: 'p', task: 'Key points' }, async () => ({
      text: 't',
      source: 'ON_DEVICE',
      mode: 'PREFER_ON_DEVICE',
    }));
    expect(r.source).toBe('ON_DEVICE');
  });

  it('records failures and rethrows them unchanged', async () => {
    const err = new Error('boom');
    await expect(withActivity({ mode: 'ONLY_ON_DEVICE', prompt: 'p' }, () => Promise.reject(err))).rejects.toBe(err);
  });

  it('summarize counts on-device, cloud and failed calls', () => {
    const base = { at: 0, task: 't', mode: 'PREFER_ON_DEVICE' as const, ms: 1, offline: false };
    const seen = summarize([
      { ...base, id: 1, ok: true, source: 'ON_DEVICE' },
      { ...base, id: 2, ok: true, source: 'IN_CLOUD', note: 'zh-CN is not supported by the on-device model; sent to the cloud' },
      { ...base, id: 3, ok: false, error: 'offline' },
    ]);
    expect(seen).toEqual({ onDevice: 1, cloud: 1, failed: 1 });
  });
});

describe('language-aware routing', () => {
  it('knows which languages the on-device model accepts', () => {
    expect(onDeviceSupportsLang('en-US')).toBe(true);
    expect(onDeviceSupportsLang('ja')).toBe(true);
    expect(onDeviceSupportsLang('zh-CN')).toBe(false);
    expect(onDeviceSupportsLang(undefined)).toBe(true);
  });
});
