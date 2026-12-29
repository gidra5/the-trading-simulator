import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import { createMapCamera, homeCell } from "../src/ui-kit/mapCamera";
import { worldId, worldMin, worldMax, worldPosition, validCell } from "../src/economy/world";
import { drawSurvey } from "../src/ui-kit/CityLandscape";
import { landAt } from "../src/economy/terrain";
import { boroughs, offsetOf } from "../src/economy/metropolis";

function withCamera(check: (camera: ReturnType<typeof createMapCamera>) => void) {
  return createRoot((dispose) => {
    const camera = createMapCamera(() => {
      throw new Error("Viewport metrics should not be needed when picking a lot.");
    });
    try {
      check(camera);
    } finally {
      dispose();
    }
  });
}

test("all four corners are reachable, while only a bounded window is drawn", () =>
  withCamera((camera) => {
    expect(camera.center()).toBe(homeCell);
    camera.zoomBy(0.01);
    expect(camera.camera().zoom).toBe(camera.minZoom());
    for (const x of [worldMin, 0, 23, 24, 47, worldMax])
      for (const y of [worldMin, 15, worldMax]) {
        const i = worldId(x, y);
        camera.reveal(i);
        expect(camera.inView().has(i)).toBe(true);
        expect(camera.visible().every(validCell)).toBe(true);
        expect(camera.visible().length).toBeLessThan(1100);
        expect(camera.inView().size).toBe(camera.visible().length);
      }
    camera.reset(homeCell);
    expect(camera.camera()).toEqual({ ...worldPosition(homeCell), zoom: 1 });
  }));

test("reset restores the zoom and centers on the current borough", () =>
  withCamera((camera) => {
    const foundry = offsetOf("foundry") + homeCell;
    camera.focus(foundry + 1);
    camera.zoomBy(2);
    camera.reset(foundry);
    expect(camera.center()).toBe(foundry);
    expect(camera.camera()).toEqual({ ...worldPosition(foundry), zoom: 1 });
  }));

test("the four founding blocks share an uninterrupted grid and stable projection after rebasing", () =>
  withCamera((camera) => {
    for (const x of [-489977, -1, 7, 23, 47, 499991]) {
      const source = worldId(x, 23),
        dest = worldId(x + 1, 23);
      camera.focus(source);
      expect([source, dest, worldId(x, 24), worldId(x + 1, 24)].every((i) => camera.inView().has(i))).toBe(true);
      const target = camera.position(dest);
      expect(target.left - camera.pixel().left).toBe(100);
      expect(target.top - camera.pixel().top).toBe(50);
      camera.navigate(target.left, target.top);
      expect(camera.center()).toBe(dest);
      expect(camera.position(dest)).toMatchObject(camera.pixel());
      expect(camera.position(source).left - camera.pixel().left).toBe(-100);
      expect(camera.position(source).top - camera.pixel().top).toBe(-50);
    }
  }));

test("shore contours, flowers and reeds are stable after travelling to the edge of the survey", () =>
  withCamera((camera) => {
    const seed = 1729;
    const survey = () => drawSurvey(camera, (i) => landAt(seed, i), seed, boroughs);
    const river = worldId(23, 23);
    camera.focus(river);
    const first = survey();
    expect(first.water).toMatch(/^M.*Z$/);
    expect(first.reeds).toContain("M");
    expect(first.flowers).toContain("M");
    expect(first.locked).toBe("");
    for (const i of [worldId(-499952, 499979), worldId(worldMin, worldMax), worldId(worldMax, worldMin)]) {
      camera.focus(i);
      expect(JSON.stringify(survey())).not.toMatch(/NaN|undefined|Infinity/);
    }
    camera.focus(river);
    expect(survey()).toEqual(first);
  }));
