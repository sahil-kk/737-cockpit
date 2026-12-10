// User-supplied recordings, swapped between buttons and toggles. Rotary detents share the toggle control sound.
let context: AudioContext | undefined;
const buffers = new Map<string, Promise<AudioBuffer>>();

function loadSample(ctx: AudioContext, url: string): Promise<AudioBuffer> {
  let pending = buffers.get(url);
  if (!pending) {
    pending = fetch(url).then(async (response) => {
      if (!response.ok) throw new Error(`Unable to load ${url}: ${response.status}`);
      return ctx.decodeAudioData(await response.arrayBuffer());
    }).catch((error) => {
      buffers.delete(url); // Allow retry after a temporary network failure.
      throw error;
    });
    buffers.set(url, pending);
  }
  return pending;
}

export async function playControlSound(kind = 'toggle'): Promise<void> {
  try {
    if (!context || context.state === 'closed') {
      context = new AudioContext();
      buffers.clear();
    }
    const ctx = context;
    // Called directly from the pointer gesture to satisfy autoplay policy.
    const resumed = ctx.state !== 'running' ? ctx.resume() : Promise.resolve();
    const url = kind === 'push' || kind === 'button' || kind === 'momentary'
      ? '/audio/controls/toggle.mp3' : '/audio/controls/button.mp3';
    const [buffer] = await Promise.all([loadSample(ctx, url), resumed]);
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    gain.gain.value = 1;
    source.connect(gain);
    gain.connect(ctx.destination);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
    source.start();
  } catch (error) {
    console.warn('Control sound playback failed', error);
  }
}
