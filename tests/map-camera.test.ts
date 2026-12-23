import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import { createMapCamera, positions } from "../src/ui-kit/mapCamera";

test("the camera keeps all four corners reachable and the full survey selectable at minimum zoom", () =>
  createRoot((dispose) => {
    const camera = createMapCamera(() => {
      throw new Error("Viewport metrics should not be needed when picking a lot.");
    });
    try {
      expect(camera.inView(-2050, -780, 230)).toBe(false);
      for (const i of [0, 23, 552, 575]) {
        camera.reveal(i);
        expect(camera.visible()).toContain(positions[i]);
        expect(camera.inView(positions[i].left, positions[i].top, 175)).toBe(true);
      }
      camera.zoomBy(0.01);
      expect(camera.visible()).toHaveLength(positions.length);
      expect(camera.camera()).toEqual({ x: 0, y: 0, zoom: camera.minZoom() });
    } finally {
      dispose();
    }
  }));
