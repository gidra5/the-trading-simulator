import { batch, createMemo, createSignal, onCleanup, onMount } from "solid-js";
import { side } from "../economy/terrain";
import { clamp } from "../utils";

const center = (side - 1) / 2;
export const homeCell = Math.floor(center) * side + Math.ceil(center);
export const positions = Array.from({ length: side * side }, (_, i) => {
  const x = i % side,
    y = Math.floor(i / side);
  const left = (x - y) * 100;
  const top = (x + y - side + 1) * 50;
  return { i, x, y, left, top, at: `translate(${left} ${top})` };
});
const order = positions.toSorted((a, b) => a.top - b.top);
const home = { x: 0, y: 0, zoom: 1 };

export function createMapCamera(surface: () => SVGSVGElement) {
  const [aspect, setAspect] = createSignal(1.62);
  const [camera, setCamera] = createSignal(home);
  const [dragging, setDragging] = createSignal(false);
  const widthAtHome = () => Math.max(1120, 940 * aspect());
  const minZoom = () => widthAtHome() / Math.max(5000, 2620 * aspect());
  const width = () => widthAtHome() / camera().zoom;
  const height = () => width() / aspect();
  const view = () => [camera().x - width() / 2, camera().y - height() / 2, width(), height()].join(" ");

  // A small margin lets us pan several frames without touching the tile list.
  const bucket = createMemo(() => Math.round(camera().x / 100));
  const row = createMemo(() => Math.round(camera().y / 50));
  const size = createMemo(() => Math.ceil(width() / 100) * 100);
  const depth = createMemo(() => Math.ceil(height() / 50) * 50);
  const inView = (left: number, top: number, height: number) =>
    Math.abs(left - bucket() * 100) < size() / 2 + 155 &&
    top > row() * 50 - depth() / 2 - 80 &&
    top < row() * 50 + depth() / 2 + height;
  const visible = createMemo(() =>
    order.filter(({ left, top, i }) => inView(left, top, i === 7 * side + 11 ? 285 : 175)),
  );

  function move(x: number, y: number, zoom = camera().zoom) {
    const limit = center * Math.min(1, (zoom - minZoom()) * 3);
    const a = clamp(x / 200 + y / 100, -limit, limit),
      b = clamp(y / 100 - x / 200, -limit, limit);
    setCamera({ x: (a - b) * 100, y: (a + b) * 50, zoom });
  }
  function zoomBy(factor: number, u = 0, v = 0) {
    const { x, y, zoom } = camera();
    const target = clamp(zoom * factor, minZoom(), 3.6);
    move(x + u * width() * (1 - zoom / target), y + v * height() * (1 - zoom / target), target);
  }
  const reset = () => setCamera(home);
  function reveal(i: number) {
    const point = positions[i];
    const half = width() * 0.37,
      tall = height() * 0.31;
    const { x, y } = camera();
    if (Math.abs(x - point.left) > half || Math.abs(y - point.top) > tall)
      move(point.left, point.top - 28, Math.max(camera().zoom, 1));
  }

  type Point = { x: number; y: number };
  const pointers = new Map<number, Point>();
  let origin: Point = { x: 0, y: 0 };
  let moved = false;
  function down(e: PointerEvent) {
    if (e.button !== 0) return;
    if (!pointers.size) {
      moved = false;
      origin = { x: e.clientX, y: e.clientY };
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }
  function drag(e: PointerEvent) {
    const start = pointers.get(e.pointerId);
    if (!start) return;
    const x = e.clientX,
      y = e.clientY;
    if (!moved && pointers.size === 1 && Math.hypot(x - origin.x, y - origin.y) < 5) return;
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
    move(camera().x - (x - start.x) * scale, camera().y - (y - start.y) * scale);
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
    move,
    reveal,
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
