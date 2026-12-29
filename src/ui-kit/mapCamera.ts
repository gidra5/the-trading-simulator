import { batch, createMemo, createSignal, onCleanup, onMount } from "solid-js";
import { worldId, worldMax, worldMin, worldPosition } from "../economy/world";
import { clamp } from "../utils";

export const homeCell = worldId(12, 11);
const home = { ...worldPosition(homeCell), zoom: 1 };
type Point = { x: number; y: number };

export function project(x: number, y: number, origin: Point) {
  return { left: (x - origin.x - (y - origin.y)) * 100, top: (x - origin.x + (y - origin.y)) * 50 };
}

// Traverse the visible diamond in painter's order. World addresses are sparse,
// so neither work nor storage depends on the distance from the city center.
function windowCells(column: number, row: number, width: number, depth: number) {
  const tiles: number[] = [];
  for (let sum = row - depth - 2; sum <= row + depth + 6; sum++) {
    for (let diff = column - width - 2; diff <= column + width + 2; diff++) {
      if ((sum + diff) % 2) continue;
      const i = worldId((sum + diff) / 2, (sum - diff) / 2);
      if (i !== -1) tiles.push(i);
    }
  }
  return tiles;
}

export function createMapCamera(surface: () => SVGSVGElement) {
  const [aspect, setAspect] = createSignal(1.62);
  const [camera, setCamera] = createSignal(home);
  const [dragging, setDragging] = createSignal(false);
  const widthAtHome = () => Math.max(1120, 940 * aspect());
  const minZoom = () => Math.min(0.76, widthAtHome() / Math.sqrt(6000000 * aspect()));
  const width = () => widthAtHome() / camera().zoom;
  const height = () => width() / aspect();
  const center = createMemo(() => worldId(Math.round(camera().x), Math.round(camera().y)));
  // SVG transforms are single precision. Keep them close to zero all the
  // way out to the world limit, moving the origin in whole-cell increments.
  const origin = createMemo(
    () => ({
      x: Math.round(camera().x / 16) * 16,
      y: Math.round(camera().y / 16) * 16,
    }),
    { x: 0, y: 0 },
    { equals: (a, b) => a.x === b.x && a.y === b.y },
  );
  const position = (i: number) => {
    const { x, y } = worldPosition(i);
    const { left, top } = project(x, y, origin());
    return { left, top, at: `translate(${left} ${top})` };
  };
  const pixel = () => project(camera().x, camera().y, origin());
  const view = () => [pixel().left - width() / 2, pixel().top - height() / 2, width(), height()].join(" ");

  const column = createMemo(() => Math.round(camera().x - camera().y));
  const row = createMemo(() => Math.round(camera().x + camera().y));
  const size = createMemo(() => Math.ceil(width() / 200));
  const depth = createMemo(() => Math.ceil(height() / 100));
  const visible = createMemo(() => windowCells(column(), row(), size(), depth()));
  const inView = createMemo(() => new Set(visible()));

  function move(x: number, y: number, zoom = camera().zoom) {
    setCamera({ x: clamp(x, worldMin, worldMax), y: clamp(y, worldMin, worldMax), zoom });
  }
  function pan(dx: number, dy: number, zoom = camera().zoom) {
    move(camera().x + dx / 200 + dy / 100, camera().y - dx / 200 + dy / 100, zoom);
  }
  function zoomBy(factor: number, u = 0, v = 0) {
    const zoom = camera().zoom;
    const target = clamp(zoom * factor, minZoom(), 3.6);
    pan(u * width() * (1 - zoom / target), v * height() * (1 - zoom / target), target);
  }
  const reset = (cell: number) => setCamera({ ...worldPosition(cell), zoom: 1 });
  function focus(i: number) {
    const { x, y } = worldPosition(i);
    move(x, y);
  }
  function reveal(i: number) {
    const point = position(i);
    if (Math.abs(pixel().left - point.left) > width() * 0.37 || Math.abs(pixel().top - point.top) > height() * 0.31)
      focus(i);
  }
  function navigate(left: number, top: number) {
    move(origin().x + left / 200 + top / 100, origin().y - left / 200 + top / 100);
  }

  const pointers = new Map<number, Point>();
  let pointerOrigin: Point = { x: 0, y: 0 };
  let moved = false;
  function down(e: PointerEvent) {
    if (e.button !== 0) return;
    if (!pointers.size) {
      moved = false;
      pointerOrigin = { x: e.clientX, y: e.clientY };
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }
  function drag(e: PointerEvent) {
    const start = pointers.get(e.pointerId);
    if (!start) return;
    const x = e.clientX,
      y = e.clientY;
    if (!moved && pointers.size === 1 && Math.hypot(x - pointerOrigin.x, y - pointerOrigin.y) < 5) return;
    moved = true;
    setDragging(true);
    surface().setPointerCapture(e.pointerId);
    const rect = surface().getBoundingClientRect();
    const other = [...pointers.entries()].find(([id]) => id !== e.pointerId)?.[1];
    if (other) {
      const was = Math.max(1, Math.hypot(other.x - start.x, other.y - start.y));
      const distance = Math.hypot(other.x - x, other.y - y);
      zoomBy(
        distance / was,
        ((x + other.x) / 2 - rect.x) / rect.width - 0.5,
        ((y + other.y) / 2 - rect.y) / rect.height - 0.5,
      );
    }
    const scale = width() / rect.width / (other ? 2 : 1);
    pan((start.x - x) * scale, (start.y - y) * scale);
    pointers.set(e.pointerId, { x, y });
  }
  function end(e: PointerEvent) {
    pointers.delete(e.pointerId);
    if (!pointers.size) setDragging(false);
  }
  function wheel(e: WheelEvent) {
    e.preventDefault();
    const rect = surface().getBoundingClientRect();
    const delta = e.deltaMode === 0 ? e.deltaY : e.deltaY * 20;
    zoomBy(
      Math.exp(clamp(-delta * 0.0018, -0.4, 0.4)),
      (e.clientX - rect.x) / rect.width - 0.5,
      (e.clientY - rect.y) / rect.height - 0.5,
    );
  }
  onMount(() => {
    const svg = surface();
    const resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height)
        batch(() => {
          setAspect(width / height);
          const { x, y, zoom } = camera();
          move(x, y, Math.max(minZoom(), zoom));
        });
    });
    resize.observe(svg);
    svg.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    onCleanup(() => {
      resize.disconnect();
      svg.removeEventListener("wheel", wheel);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    });
  });
  return {
    view,
    reset,
    zoomBy,
    focus,
    reveal,
    navigate,
    center,
    origin,
    position,
    pixel,
    camera,
    minZoom,
    width,
    height,
    visible,
    inView,
    down,
    drag,
    dragging,
    moved: () => moved,
  };
}
