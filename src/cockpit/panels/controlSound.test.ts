import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.resetModules(); });

it('resumes suspended audio before playing and releases ended nodes', async () => {
  let resume!: () => void;
  const source = { buffer: null, connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), onended: null as null | (() => void) };
  const gain = { gain: { value: 0 }, connect: vi.fn(), disconnect: vi.fn() };
  const buffer = {};
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }));
  const ctx = {
    state: 'suspended', sampleRate: 48000, destination: {},
    resume: vi.fn(() => new Promise<void>((resolve) => { resume = resolve; })),
    decodeAudioData: vi.fn().mockResolvedValue(buffer),
    createBufferSource: () => source, createGain: () => gain,
  };
  vi.stubGlobal('AudioContext', class { constructor() { return ctx; } });
  const { playControlSound } = await import('./controlSound');
  const playback = playControlSound();
  expect(ctx.resume).toHaveBeenCalledOnce();
  expect(source.start).not.toHaveBeenCalled();
  resume();
  await playback;
  expect(source.start).toHaveBeenCalledOnce();
  expect(source.buffer).toBe(buffer);
  expect(fetch).toHaveBeenCalledWith('/audio/controls/button.mp3');
  source.onended?.();
  expect(source.disconnect).toHaveBeenCalledOnce();
  expect(gain.disconnect).toHaveBeenCalledOnce();
});

it('uses the toggle recording for push controls and caches decoded samples', async () => {
  const start = vi.fn();
  const ctx = {
    state: 'running', destination: {},
    decodeAudioData: vi.fn().mockResolvedValue({}),
    createBufferSource: () => ({ connect: vi.fn(), start }),
    createGain: () => ({ gain: { value: 0 }, connect: vi.fn() }),
  };
  vi.stubGlobal('AudioContext', class { constructor() { return ctx; } });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }));
  const { playControlSound } = await import('./controlSound');
  await Promise.all([playControlSound('push'), playControlSound('momentary')]);
  expect(fetch).toHaveBeenCalledExactlyOnceWith('/audio/controls/toggle.mp3');
  expect(ctx.decodeAudioData).toHaveBeenCalledOnce();
  expect(start).toHaveBeenCalledTimes(2);
});

it('reports unavailable audio without rejecting the control interaction', async () => {
  vi.stubGlobal('AudioContext', class { constructor() { throw new Error('Unavailable'); } });
  const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { playControlSound } = await import('./controlSound');
  await expect(playControlSound()).resolves.toBeUndefined();
  expect(warning).toHaveBeenCalledOnce();
});
