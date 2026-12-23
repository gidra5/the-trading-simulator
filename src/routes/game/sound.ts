import { createEffect, onCleanup, onMount } from "solid-js";
import { district, settings } from "./state";

// A small swing combo. The arrangement grows from electric piano to bass and
// brushed percussion as the city hires its first crews.
const changes = [
  [41, 57, 60, 64, 67],
  [38, 54, 60, 64, 69],
  [43, 58, 62, 65, 69],
  [36, 58, 62, 64, 69],
  [41, 57, 60, 64, 67],
  [45, 55, 60, 64, 71],
  [43, 58, 62, 65, 69],
  [36, 58, 61, 64, 67],
];
export function useCitySound() {
  let context: AudioContext | undefined;
  let music: GainNode;
  let effects: GainNode;
  let next = 0,
    beat = 0;
  const levels = () => {
    const volume = settings.masterVolume() / 100;
    const score = (volume * settings.musicVolume()) / 100;
    const sounds = (volume * settings.effectsVolume()) / 100;
    if (!context) return;
    music.gain.setTargetAtTime(score, context.currentTime, 0.03);
    effects.gain.setTargetAtTime(sounds, context.currentTime, 0.03);
  };
  createEffect(levels);
  const note = (bus: GainNode, pitch: number, when: number, length: number, volume: number, type: OscillatorType) => {
    const ctx = context!;
    const voice = ctx.createOscillator(),
      envelope = ctx.createGain();
    voice.type = type;
    voice.frequency.value = 440 * 2 ** ((pitch - 69) / 12);
    envelope.gain.setValueAtTime(0, when);
    envelope.gain.linearRampToValueAtTime(volume, when + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, when + length);
    voice.connect(envelope).connect(bus);
    voice.start(when);
    voice.stop(when + length + 0.01);
  };
  const play = () => {
    if (!context || context.state !== "running" || document.hidden || settings.isSimulationPaused()) return;
    const now = context.currentTime;
    next = Math.max(now, next);
    while (next < now + 0.2) {
      const bar = Math.floor(beat / 4);
      const chord = changes[bar % changes.length];
      const position = beat % 4;
      if (position === 0 || position === 2) {
        const at = next + (position === 2 ? 0.41 : 0);
        chord
          .slice(1)
          .forEach((pitch, i) => note(music, pitch, at + i * 0.017, position === 0 ? 1.9 : 0.65, 0.032, "sine"));
      }
      if (district.state().contracts.length) {
        note(music, chord[0] + [0, 12, 7, 10][position], next, 0.63, 0.079, "triangle");
      }
      if (district.state().deliveries >= 2) {
        note(music, 99, next, 0.055, 0.006, "triangle");
        if (position % 2) note(music, 94, next + 0.41, 0.06, 0.008, "triangle");
      }
      if ((bar % 4 === 1 || bar % 4 === 3) && position !== 0) {
        note(music, chord[1 + ((bar + position) % 4)] + 12, next + (position === 2 ? 0.41 : 0), 0.64, 0.024, "sine");
      }
      beat++;
      next += 0.625;
    }
  };
  const gesture = () => {
    if (!window.AudioContext) return;
    if (!context) {
      context = new AudioContext();
      music = context.createGain();
      music.connect(context.destination);
      effects = context.createGain();
      effects.connect(context.destination);
      levels();
    }
    if (context.state === "suspended") void context.resume();
  };
  const feedback = (event: MouseEvent) => {
    if (!context || !(event.target as Element).closest("button,.lot")) return;
    note(effects, 74, context.currentTime, 0.075, 0.045, "triangle");
  };
  let previous = district.state().ledger[0];
  createEffect(() => {
    const current = district.state().ledger[0];
    if (context && current && previous !== current && !document.hidden) {
      const cues: Partial<Record<typeof current.kind, number[]>> = {
        build: [48, 55],
        sale: [79, 83],
        order: [67, 71, 74, 79],
        award: [65, 69, 72, 76, 81],
        project: [53, 60, 65, 69, 72, 77],
      };
      const phrase = cues[current.kind];
      phrase?.forEach((pitch, i) => note(effects, pitch, context!.currentTime + i * 0.09, 0.5, 0.09, "sine"));
    }
    previous = current;
  });
  onMount(() => {
    window.addEventListener("pointerdown", gesture);
    window.addEventListener("keydown", gesture);
    window.addEventListener("click", feedback, true);
    const interval = setInterval(play, 100);
    onCleanup(() => {
      window.removeEventListener("pointerdown", gesture);
      window.removeEventListener("keydown", gesture);
      window.removeEventListener("click", feedback, true);
      clearInterval(interval);
      void context?.close();
    });
  });
}
