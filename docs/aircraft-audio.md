# APU and engine audio

APU/engine audio is **synthesized locally**, not authentic 737 recordings or a
calibrated CFM56/APU acoustic model. Existing user-provided control-click recordings
are unchanged. No microphone permission, network sound assets or paid APIs are used.

## Use

- Choose a crew seat. Click **Enable sound**, or operate a cockpit control to unlock
  browser audio through a user gesture.
- Bottom-right: sound mute/unmute and **APU / engines** volume (default 35%).
  These affect turbine audio, not the existing switch-click samples.
- Cold/dark is silent. APU START produces starter noise and rising whine; RUNNING
  sustains it. OFF/fire removes combustion sound and allows a short turbine tail.
- Each engine has its own slightly stereo-separated voice. Starter sound requires
  the modeled starter air/DC/control prerequisites. Dry cranking has no combustion
  rumble. Actual N2 drives turbine pitch/air level, so throttle changes affect the
  corresponding engine independently.
- Fuel cutoff, starvation or fire stops that engine's combustion layer; turbine
  sound follows its remaining N2 to zero. Operating engines are not muted merely
  by switching the aircraft battery off.
- Hidden pages mute automatically. Unmount stops every oscillator/loop,
  disconnects the graph and closes the audio context. An unavailable/blocked audio
  device does not prevent cockpit controls from working; the UI permits retry.

## Implementation and evidence

`src/cockpit/audio/aircraftSoundProfile.ts` derives bounded sound targets from
canonical aircraft state. `aircraftAudio.ts` owns one reusable Web Audio graph:
filtered noise, turbine/harmonic oscillators, short gain/pitch ramps, gentle stereo
separation, master volume and a dynamics compressor. APU coast-down is audio-only
because the existing APU system has no measured coast-down RPM; it does not delay
electrical/bleed source removal. `AircraftSound.tsx` handles gesture unlock, UI,
visibility and lifecycle. No additional aircraft simulation clock is introduced.

Eleven new profile/graph regression tests cover cold/dark, APU phases, dry crank,
independent engine RPM, combustion cutoff, bounds, graph reuse, mute/volume,
visibility, cleanup and failure/retry. Full normal suite: **343 tests**.

Run `npm run test:browser-audio` with the local server on port 3000. This extends
the existing cockpit sequence audit with an actual analyser inserted in the audio
output path **by the test only**. It measures output RMS and oscillator frequency,
not a separate predicted sound state. Checks cover:

- Cold silence and audible running APU.
- Independent engine voices and throttle-driven left-engine pitch increase.
- Physical mute/unmute and keyboard-operated volume slider, including zero volume.
- APU coast-down with engines audible and aircraft battery OFF.
- Stopped engines/APU returning to silence.

Evidence is `assets/blender/inspection/sequence-browser-audit.json`: **68 checks
pass**, including **10 actual audio-output checks**, with zero runtime exceptions.
This verifies signal generation/routing, not subjective
sound quality, speaker output or authentic aircraft fidelity. Long aircraft waits
still use explicit simulated time; audio settling/output measurement uses real time.

The first live-audio run exposed a gesture race: automatic pointer-down unlock
could turn the explicit Enable button into Mute before pointer-up. Auto-unlock now
excludes the sound-controls region; its button owns the complete enable gesture.
