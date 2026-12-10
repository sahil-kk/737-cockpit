import type { AircraftState } from '@/simulation/AircraftState';
import { aircraftSoundProfile, type TurbineSound } from './aircraftSoundProfile';
import { fireDetection } from '@/simulation/systems/fireProtection';
import { callLights, flightDeckDoorLights } from '@/simulation/systems/cabinSystems';

interface Voice {
  turbine: OscillatorNode;
  harmonic: OscillatorNode;
  whine: GainNode;
  rumble: GainNode;
  air: GainNode;
  starter: GainNode;
  airFilter: BiquadFilterNode;
}

/** One reusable Web Audio graph. No sample requests, microphone access or paid
 * services. All ongoing sound is synthesized locally and explicitly labelled. */
export class AircraftAudio {
  private context?: AudioContext;
  private master?: GainNode;
  private voices: Voice[] = [];
  private sources: AudioScheduledSourceNode[] = [];
  private nodes: AudioNode[] = [];
  private apuSpool = 0;
  private bell?: GainNode;
  private chimeArmed = { cabin: false, ground: false, door: false };
  private chimeRepeat = 0;
  private volume = .35;
  private muted = false;
  private visible = true;

  get running() { return this.context?.state === 'running'; }

  async enable(): Promise<boolean> {
    try {
      if (!this.context || this.context.state === 'closed') this.create();
      if (this.context!.state !== 'running') await this.context!.resume();
      return this.running;
    } catch (error) {
      this.dispose();
      console.warn('Aircraft audio unavailable', error);
      return false;
    }
  }

  setOptions(volume: number, muted: boolean) {
    if (Number.isFinite(volume)) this.volume = Math.max(0, Math.min(1, volume));
    this.muted = muted;
    this.updateMaster();
  }

  setVisible(visible: boolean) { this.visible = visible; this.updateMaster(); }

  private updateMaster() {
    if (!this.context || !this.master) return;
    this.master.gain.setTargetAtTime(this.muted || !this.visible ? 0 : this.volume, this.context.currentTime, .04);
  }

  update(aircraft: AircraftState, delta: number) {
    if (!this.context || this.context.state === 'closed' || !this.voices.length) return;
    const profile = aircraftSoundProfile(aircraft, this.apuSpool, delta);
    this.apuSpool = profile.apu.spool;
    [profile.apu, ...profile.engines].forEach((sound, i) => this.updateVoice(this.voices[i], sound));
    this.updateAlerts(aircraft, delta);
  }

  /** Synthesized fire bell and interphone/door chimes (not recordings). */
  private updateAlerts(aircraft: AircraftState, delta: number) {
    const ctx = this.context!;
    this.bell?.gain.setTargetAtTime(fireDetection(aircraft).bell ? .22 : 0, ctx.currentTime, .02);
    const calls = callLights(aircraft), door = flightDeckDoorLights(aircraft);
    const rising = (key: 'cabin' | 'ground' | 'door', active: boolean) => {
      const start = active && !this.chimeArmed[key];
      this.chimeArmed[key] = active;
      return start;
    };
    if (rising('cabin', calls.cabin) || rising('ground', calls.ground) || rising('door', door.chime)) this.chime();
    // Emergency access repeats its chime every two seconds until answered.
    this.chimeRepeat = door.autoUnlock ? this.chimeRepeat + delta : 0;
    if (this.chimeRepeat >= 2) { this.chimeRepeat = 0; this.chime(); }
  }

  private chime() {
    const ctx = this.context, master = this.master;
    if (!ctx || !master) return;
    [[880, 0], [660, .45]].forEach(([frequency, offset]) => {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.frequency.value = frequency; osc.type = 'sine';
      const t = ctx.currentTime + offset;
      gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(.18, t + .01);
      gain.gain.exponentialRampToValueAtTime(.0005, t + .9);
      osc.connect(gain); gain.connect(master);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); };
      osc.start(t); osc.stop(t + 1);
    });
  }

  private updateVoice(voice: Voice, sound: TurbineSound) {
    const time = this.context!.currentTime;
    voice.turbine.frequency.setTargetAtTime(sound.frequency, time, .08);
    voice.harmonic.frequency.setTargetAtTime(sound.frequency * 2.003, time, .08);
    voice.whine.gain.setTargetAtTime(sound.whine, time, .06);
    voice.rumble.gain.setTargetAtTime(sound.rumble, time, .08);
    voice.air.gain.setTargetAtTime(sound.air, time, .08);
    voice.starter.gain.setTargetAtTime(sound.starter, time, .06);
    voice.airFilter.frequency.setTargetAtTime(700 + sound.spool * 2200, time, .08);
  }

  private create() {
    // Clean up a failed/closed graph before a retry, never accumulate loop layers.
    this.dispose();
    const ctx = new AudioContext();
    this.context = ctx;
    const master = ctx.createGain(); master.gain.value = 0;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -12; limiter.knee.value = 12; limiter.ratio.value = 8;
    limiter.attack.value = .003; limiter.release.value = .2;
    master.connect(limiter); limiter.connect(ctx.destination);
    this.master = master; this.nodes.push(master, limiter);
    // Smoothed deterministic noise avoids a harsh white-noise wall and makes
    // generated loop content reproducible. Each voice starts at a different offset.
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const samples = noise.getChannelData(0);
    let seed = 737, smooth = 0;
    for (let i = 0; i < samples.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      smooth = smooth * .85 + (seed / 0xffffffff * 2 - 1) * .15;
      samples[i] = smooth * 2;
    }
    this.voices = [-.03, -.22, .22].map((pan, index) => {
      const panner = ctx.createStereoPanner(); panner.pan.value = pan; panner.connect(master);
      const turbine = ctx.createOscillator(), harmonic = ctx.createOscillator();
      turbine.type = 'sine'; harmonic.type = 'sine';
      const whine = ctx.createGain(); whine.gain.value = 0;
      const overtone = ctx.createGain(); overtone.gain.value = .16;
      turbine.connect(whine); harmonic.connect(overtone); overtone.connect(whine); whine.connect(panner);
      const rumble = ctx.createGain(), air = ctx.createGain(), starter = ctx.createGain();
      rumble.gain.value = air.gain.value = starter.gain.value = 0;
      const low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 240; low.Q.value = .5;
      const airFilter = ctx.createBiquadFilter(); airFilter.type = 'bandpass'; airFilter.Q.value = .6;
      const starterFilter = ctx.createBiquadFilter(); starterFilter.type = 'bandpass'; starterFilter.frequency.value = 750; starterFilter.Q.value = 1.4;
      const source = ctx.createBufferSource(); source.buffer = noise; source.loop = true;
      source.connect(low); low.connect(rumble); rumble.connect(panner);
      source.connect(airFilter); airFilter.connect(air); air.connect(panner);
      source.connect(starterFilter); starterFilter.connect(starter); starter.connect(panner);
      this.sources.push(turbine, harmonic, source);
      this.nodes.push(panner, turbine, harmonic, whine, overtone, rumble, air, starter, low, airFilter, starterFilter, source);
      turbine.start(); harmonic.start(); source.start(0, index * .41);
      return {turbine, harmonic, whine, rumble, air, starter, airFilter};
    });
    // Fire bell: two bright partials gated by a ~12 Hz hammer.
    const bell = ctx.createGain(); bell.gain.value = 0; bell.connect(master);
    const hammer = ctx.createGain(); hammer.gain.value = 0; hammer.connect(bell);
    const lfo = ctx.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 12;
    const depth = ctx.createGain(); depth.gain.value = .5; lfo.connect(depth); depth.connect(hammer.gain);
    hammer.gain.value = .5;
    for (const frequency of [1150, 2630]) {
      const osc = ctx.createOscillator(); osc.type = 'triangle'; osc.frequency.value = frequency;
      osc.connect(hammer); osc.start(); this.sources.push(osc); this.nodes.push(osc);
    }
    lfo.start(); this.sources.push(lfo); this.nodes.push(bell, hammer, lfo, depth);
    this.bell = bell;
    this.updateMaster();
  }

  dispose() {
    for (const source of this.sources) { try { source.stop(); } catch { /* Already stopped. */ } }
    for (const node of this.nodes) node.disconnect();
    const ctx = this.context;
    this.context = undefined; this.master = undefined;
    this.sources = []; this.nodes = []; this.voices = []; this.apuSpool = 0; this.bell = undefined;
    this.chimeArmed = { cabin: false, ground: false, door: false }; this.chimeRepeat = 0;
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => {});
  }
}
