import type { Borough } from "../../economy/metropolis";
import { createRng } from "../../rng";

// A 32-bar swing standard in F. Each row gives the bass, then a close voicing
// for the keys. The bridge moves to the relative minor and back via a ii–V.
const chords = {
  F6: [41, 57, 60, 62, 67],
  D9: [38, 54, 60, 64, 69],
  Gm9: [43, 58, 62, 65, 69],
  C13: [36, 58, 62, 64, 69],
  Am7: [45, 55, 60, 64, 67],
  D7b9: [38, 54, 60, 63, 69],
  Bb: [34, 57, 60, 62, 65],
  Em7b5: [40, 55, 58, 62, 65],
  A7: [33, 55, 61, 64, 67],
  Dm9: [38, 53, 60, 64, 69],
  G13: [43, 53, 59, 64, 69],
};
const head = ["F6", "D9", "Gm9", "C13", "Am7", "D7b9", "Gm9", "C13"] as const;
const form: (keyof typeof chords)[] = [
  ...head,
  ...head.slice(0, 4),
  "F6",
  "Bb",
  "Am7",
  "D9",
  "Em7b5",
  "A7",
  "Dm9",
  "Dm9",
  "G13",
  "G13",
  "Gm9",
  "C13",
  ...head.slice(0, 6),
  "Gm9",
  "C13",
];
// Melodic cells address chord tones, including rests. Rotate the soloist's
// phrasing on each chorus while keeping the opening figure recognizable.
const phrases = [
  [0, 2, 4, 3],
  [2, 0, 1, 0],
  [1, 3, 0, 2],
  [0, 1, 2, 0],
  [4, 3, 2, 1],
  [0, 0, 3, 1],
  [2, 0, 0, 0],
  [0, 0, 0, 3],
];
const arrangements = {
  riverside: { bpm: 94, transpose: 0 },
  foundry: { bpm: 108, transpose: -2 },
  uptown: { bpm: 101, transpose: 2 },
  heights: { bpm: 90, transpose: -5 },
};

const cues = {
  lot: [67, 74],
  tap: [69],
  build: [48, 55, 60],
  salvage: [60, 53],
  sale: [76, 81],
  purchase: [76, 69],
  order: [67, 71, 74, 79],
  award: [65, 69, 72, 76, 81],
  project: [53, 60, 65, 69, 72, 77],
  research: [69, 76, 74, 81],
  hire: [65, 72, 74],
  travel: [60, 67],
  exchange: [77, 77, 84],
  caution: [57, 52],
};
type Cue = keyof typeof cues;

export function createCityAudio(ctx: BaseAudioContext) {
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -10;
  compressor.knee.value = 8;
  compressor.ratio.value = 8;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.16;
  compressor.connect(master);

  const music = ctx.createGain();
  const effects = ctx.createGain();
  music.connect(compressor);
  effects.connect(compressor);
  const pan = (bus: AudioNode, position: number) => {
    const node = ctx.createStereoPanner();
    node.pan.value = position;
    node.connect(bus);
    return node;
  };
  const keys = pan(music, -0.22);
  const lead = pan(music, 0.26);
  const drums = pan(music, 0.1);
  const street = pan(effects, -0.35);
  const bells = pan(effects, 0.37);

  // A single, damped room reflection gives the soloist a little space.
  const reflection = ctx.createDelay();
  reflection.delayTime.value = 0.125;
  const wall = ctx.createBiquadFilter();
  wall.frequency.value = 1850;
  const send = ctx.createGain();
  send.gain.value = 0.09;
  lead.connect(reflection).connect(wall).connect(send).connect(keys);

  const wave = (...harmonics: number[]) =>
    ctx.createPeriodicWave(new Float32Array(harmonics.length + 1), new Float32Array([0, ...harmonics]));
  const piano = wave(1, 0.39, 0.12, 0.1, 0.07, 0.04, 0, 0.02);
  const bass = wave(1, 0.62, 0.31, 0.12, 0.08, 0.02);
  const reed = wave(1, 0.12, 0.4, 0.09, 0.15, 0.03, 0.045);
  const vibes = wave(1, 0, 0, 0.23, 0, 0, 0, 0.025);
  const bell = wave(1, 0.31, 0, 0.08, 0, 0.09, 0.02, 0.025);
  const whistle = wave(1, 0.05);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noise.getChannelData(0);
  const { sample } = createRng(1932);
  for (let i = 0; i < data.length; i++) data[i] = sample() * 2 - 1;

  const envelope = (bus: AudioNode, at: number, attack: number, length: number, volume: number) => {
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, at);
    amp.gain.linearRampToValueAtTime(volume, at + attack);
    amp.gain.exponentialRampToValueAtTime(volume * 0.35, at + (attack + length) / 2);
    amp.gain.exponentialRampToValueAtTime(0.00001, at + length);
    amp.connect(bus);
    return amp;
  };

  function tone(
    bus: AudioNode,
    patch: PeriodicWave,
    pitch: number,
    at: number,
    length: number,
    volume: number,
    attack = 0.008,
    bend = 0,
  ) {
    const voice = ctx.createOscillator();
    voice.setPeriodicWave(patch);
    const hz = 440 * 2 ** ((pitch - 69) / 12);
    voice.frequency.setValueAtTime(hz * 2 ** (bend / 12), at);
    if (bend) voice.frequency.exponentialRampToValueAtTime(hz, at + Math.min(length / 3, 0.12));
    voice.connect(envelope(bus, at, attack, length, volume));
    voice.start(at);
    voice.stop(at + length);
  }

  function brush(bus: AudioNode, hz: number, at: number, length: number, volume: number, attack = 0.004) {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = hz;
    filter.Q.value = 0.8;
    source.connect(filter).connect(envelope(bus, at, attack, length, volume));
    source.start(at, sample());
    source.stop(at + length);
  }

  let scoreVolume = 0,
    effectsVolume = 0;
  function levels(all: number, score: number, sounds: number) {
    scoreVolume = all * score;
    effectsVolume = all * sounds;
    for (const [bus, volume] of [
      [master, all],
      [music, score],
      [effects, sounds],
    ] as const) {
      bus.gain.setTargetAtTime(volume, ctx.currentTime, 0.013);
    }
  }

  function scenery(area: Borough, beat: number, at: number, night: boolean) {
    // Loop lengths deliberately drift against the 32-bar score.
    if (beat % 12 === 0) {
      const wind = area === "riverside";
      brush(street, wind ? 720 : 290, at, wind ? 5.6 : 4.1, wind ? 0.044 : 0.028, 1.6);
    }
    if (beat % 28 !== 4) return;
    const second = beat % 56 > 28;
    if (area === "riverside") {
      if (second) {
        tone(bells, bell, 77, at, 1.7, 0.017);
        tone(bells, bell, 77.14, at + 0.33, 1.6, 0.013);
      } else {
        for (const pitch of [41, 48]) tone(street, reed, pitch, at, 2.8, 0.023, 0.39, -0.5);
      }
    } else if (area === "foundry") {
      brush(street, 2400, at, 1.3, 0.047, 0.17);
      for (let i = 0; i < 4; i++) {
        const when = at + 0.15 + i * (second ? 0.38 : 0.27);
        brush(bells, 650, when, 0.19, 0.082);
        tone(bells, bell, i % 2 ? 63 : 58, when, 0.35, 0.017);
      }
    } else if (area === "uptown") {
      if (!night && !second) {
        for (const offset of [0, 0.21, 0.83]) {
          tone(street, whistle, 91 + sample() * 5, at + offset, 0.17, 0.009, 0.02, -6);
        }
      } else {
        // Elevated train, brakes and a two-stroke conductor's bell.
        brush(street, 480, at, 3.2, 0.055, 0.6);
        for (const offset of [1.3, 1.55]) tone(bells, bell, 79, at + offset, 1.3, 0.015);
      }
    } else {
      for (const [i, pitch] of (second ? [60, 55, 52] : [52, 55, 60]).entries()) {
        tone(bells, bell, pitch, at + i * 0.68, 2.5, 0.025, 0.035);
      }
    }
  }

  function playBeat(beat: number, at: number, area: Borough, night: boolean, staffed: boolean, delivered: number) {
    const { bpm, transpose } = arrangements[area];
    const duration = 60 / (bpm - (night ? 7 : 0));
    if (effectsVolume) scenery(area, beat, at, night);
    if (!scoreVolume) return duration;
    const bar = Math.floor(beat / 4) % form.length;
    const chorus = Math.floor(beat / (form.length * 4));
    const chord = chords[form[bar]];
    const tick = beat % 4;
    const swing = duration * 0.65;
    const bridge = bar >= 16 && bar < 24;
    const quiet = bar % 8 === 6 || (night && bar % 4 === 3);
    const energy = night ? 0.76 : 1;

    const down = tick === 0 && (bar % 4 !== 3 || night);
    const accent = (tick === 2 && !quiet) || (tick === 3 && bar % 4 === 2);
    if (down || accent || (tick === 1 && bar % 4 === 3)) {
      const when = at + (accent ? swing : 0);
      for (let i = 1; i < chord.length; i++) {
        tone(
          keys,
          piano,
          chord[i] + transpose,
          when + (i - 1) * 0.012,
          down ? 1.82 : 0.69,
          (down ? 0.055 : 0.044) * energy,
        );
      }
    }
    if (staffed || tick === 0) {
      const target = chords[form[(bar + 1) % form.length]][0];
      const walk = [chord[0], chord[1] - 12, chord[0] + 7, target + (chord[0] > target ? 1 : -1)];
      if (!quiet || tick % 2 === 0) {
        tone(
          music,
          bass,
          walk[tick] + transpose,
          at,
          staffed ? duration * 1.27 : 2.2,
          (staffed ? 0.146 : 0.102) * energy,
          0.009,
          0.35,
        );
      }
    }
    if (delivered >= 2 && !quiet) {
      if (tick % 2) {
        brush(drums, 2700, at, 0.25, 0.058 * energy);
        brush(drums, 6600, at + swing, 0.09, 0.037 * energy);
      } else {
        tone(drums, whistle, 34, at, 0.23, 0.065 * energy, 0.005, 8);
        brush(drums, 5900, at, 0.16, 0.03 * energy);
      }
    }

    const line = phrases[(bar + (bridge ? 4 : 0) + chorus * 3) % phrases.length];
    const note = line[tick];
    const solo = bridge || (chorus + Math.floor(bar / 8)) % 2 === 1;
    if (note && (!quiet || tick === 0) && (solo || bar % 8 < 6)) {
      const late = (tick + bar) % 3 === 1;
      const when = at + (late ? swing : 0.014);
      const voice = night || area === "heights" ? vibes : solo ? reed : piano;
      const length = late ? duration * 0.52 : duration * (line[tick + 1] ? 1.17 : 1.9);
      tone(
        lead,
        voice,
        chord[note] + transpose + 12,
        when,
        length,
        0.056 * energy,
        voice === reed ? 0.035 : 0.009,
        voice === reed ? -0.35 : 0,
      );
    }
    return duration;
  }

  let previousCue: Cue | undefined;
  let previousTime = -1;
  function cue(kind: Cue, area: Borough, at: number) {
    if (!effectsVolume || (previousCue === kind && at - previousTime < 0.08)) return;
    previousCue = kind;
    previousTime = at;
    const key = arrangements[area].transpose;
    if (kind === "lot" || kind === "tap") {
      const lot = kind === "lot";
      brush(effects, lot ? 900 : 1650, at, 0.055, 0.105);
      tone(effects, piano, cues[kind][0] + key, at, 0.095, 0.063, 0.003, 2);
      if (lot) tone(effects, vibes, cues.lot[1] + key, at + 0.042, 0.17, 0.043);
      return;
    }
    const toolbox = kind === "build" || kind === "salvage";
    const fanfare = kind === "project" || kind === "award";
    const phrase = cues[kind];
    for (const [i, pitch] of phrase.entries()) {
      const when = at + i * (fanfare ? 0.106 : toolbox ? 0.092 : 0.068);
      if (toolbox) brush(effects, 470 + i * 320, when, 0.125, 0.19);
      const last = i === phrase.length - 1;
      tone(effects, toolbox ? piano : bell, pitch + key, when, last ? 0.69 : 0.32, last ? 0.103 : 0.082);
      if (fanfare && last) {
        for (const interval of [-12, -19, -24]) tone(effects, reed, pitch + key + interval, when, 1.3, 0.054, 0.065);
      }
    }
  }
  return { levels, cue, playBeat };
}
