import { createEffect, on, onCleanup, onMount, untrack } from "solid-js";
import type { DistrictSnapshot } from "../../economy/district";
import { createCityAudio } from "./cityAudio";
import { gameSaves } from "./saves";
import { actor, district, settings } from "./state";

type Audio = ReturnType<typeof createCityAudio>;
type Cue = Parameters<Audio["cue"]>[0];
const ledgerCues: Partial<Record<DistrictSnapshot["ledger"][number]["kind"], Cue>> = {
  build: "build",
  salvage: "salvage",
  sale: "sale",
  purchase: "purchase",
  order: "order",
  award: "award",
  project: "project",
  annex: "project",
  tuition: "research",
  listing: "exchange",
  auction: "award",
  bid: "purchase",
  equity: "exchange",
  loan: "sale",
  bond: "purchase",
};

export function useCitySound() {
  let context: AudioContext | undefined;
  let audio: Audio | undefined;
  let suspendTimer: number | undefined;
  let next = 0,
    beat = 0;
  const enabled = () =>
    !settings.isSimulationPaused() &&
    !document.hidden &&
    settings.masterVolume() > 0 &&
    (settings.musicVolume() > 0 || settings.effectsVolume() > 0);

  const play = () => {
    if (!context || context.state !== "running" || !enabled()) return;
    const now = context.currentTime;
    next = Math.max(now + 0.006, next);
    const city = district.state();
    const hour = city.cycle % 96;
    // Keep the band on the audio clock even at the highest simulation speed.
    while (next < now + 0.22) {
      next += audio!.playBeat(
        beat++,
        next,
        city.metro.current,
        hour >= 56 && hour < 81,
        city.contracts.length > 0,
        city.deliveries,
      );
    }
  };

  const update = () => {
    const master = settings.masterVolume(),
      music = settings.musicVolume(),
      effects = settings.effectsVolume();
    const paused = settings.isSimulationPaused();
    if (!context) return;
    window.clearTimeout(suspendTimer);
    audio!.levels(paused || document.hidden ? 0 : master / 100, music / 100, effects / 100);
    if (enabled()) {
      if (context.state === "suspended") void context.resume();
      untrack(play);
    } else {
      // Let the gain fade finish before suspending to avoid a click.
      suspendTimer = window.setTimeout(() => void context?.suspend(), 110);
    }
  };
  createEffect(update);

  const unlock = () => {
    if (!window.AudioContext) return;
    if (!context) {
      context = new AudioContext();
      audio = createCityAudio(context);
      update();
    } else if (context.state === "suspended" && enabled()) void context.resume();
  };

  const cue = (kind: Cue | undefined) => {
    if (kind && context && enabled() && !gameSaves.busy()) {
      audio!.cue(kind, district.state().metro.current, context.currentTime);
    }
  };
  const feedback = (event: MouseEvent) => {
    if (!(event.target instanceof Element)) return;
    const target = event.target.closest("button,.lot");
    if (target) {
      unlock();
      cue(target.matches(".lot") ? "lot" : "tap");
    }
  };

  createEffect(
    on(district.state, (city, previous) => {
      if (!previous) return;
      if (
        city.league.round > previous.league.round ||
        city.legacy > previous.legacy ||
        city.work.honors.length > previous.work.honors.length
      )
        cue("award");
      else if (city.metro.open.length > previous.metro.open.length) cue("project");
      else if (city.metro.current !== previous.metro.current) cue("travel");
      else if (
        city.academy.tech.length > previous.academy.tech.length ||
        city.academy.theories.length > previous.academy.theories.length ||
        city.academy.papers.length > previous.academy.papers.length ||
        city.academy.manuals.length > previous.academy.manuals.length ||
        city.academy.books.length > previous.academy.books.length ||
        city.academy.perks.length > previous.academy.perks.length
      )
        cue("research");
      else if (city.company.staff.length > previous.company.staff.length) cue("hire");
      else {
        // Tax and repayment can land on top of the original sale in the same tick.
        for (const entry of city.ledger) {
          if (entry === previous.ledger[0]) break;
          const sound = ledgerCues[entry.kind];
          if (sound) {
            cue(entry.kind === "auction" && entry.amount < 0 ? "purchase" : sound);
            break;
          }
        }
      }
    }),
  );
  createEffect(
    on(
      () => actor.account.orderHistory()[0],
      (entry) => {
        if (entry?.kind === "filled" || entry?.kind === "target") cue("exchange");
        if (entry?.kind === "liquidation" || entry?.kind === "stop") cue("caution");
      },
      { defer: true },
    ),
  );

  onMount(() => {
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    window.addEventListener("click", feedback, true);
    document.addEventListener("visibilitychange", update);
    const interval = window.setInterval(play, 90);
    onCleanup(() => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("click", feedback, true);
      document.removeEventListener("visibilitychange", update);
      window.clearTimeout(suspendTimer);
      window.clearInterval(interval);
      void context?.close();
    });
  });
}
