import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import { createMapCamera, homeCell } from "../src/ui-kit/mapCamera";
import { worldId, worldMin, worldMax, worldPosition, validCell } from "../src/economy/world";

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
    camera.reset();
    expect(camera.camera()).toEqual({ ...worldPosition(homeCell), zoom: 1 });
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
