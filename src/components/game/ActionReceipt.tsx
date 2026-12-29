import { createEffect, createSignal, For, onCleanup, onMount } from "solid-js";
import { Changes } from "../../ui-kit/Changes";
import { clamp } from "../../utils";
import { receiptChanges, receiptValues } from "./receipt";

function capture(event: MouseEvent | SubmitEvent) {
  const target = event instanceof SubmitEvent ? (event.submitter ?? event.target) : event.target;
  if (!(target instanceof Element)) return;
  const origin = target.closest(".workspace button,.workspace [data-cell]");
  if (!origin || origin.closest("[inert], [data-view=settings]")) return;
  const workspace = origin.closest(".workspace")!;
  const { left, top, width, height, bottom } = origin.getBoundingClientRect();
  const anchor = { left, top, width, height, bottom };
  return { event, origin, anchor, workspace, view: workspace.getAttribute("data-view"), before: receiptValues() };
}

type Action = NonNullable<ReturnType<typeof capture>>;
type Receipt = Pick<Action, "origin" | "anchor"> & { entries: ReturnType<typeof receiptChanges>; offset: number };

// Bracket a single action. Passive income and simulation ticks must never
// generate a stream of popups while the player is reading or watching.
export function ActionReceipt() {
  const [receipts, set] = createSignal<Receipt[]>([]);
  let layer!: HTMLDivElement;
  let observer: MutationObserver | undefined;
  let sequence = 0;
  const offsets = [0, -14, 10, -7, 15, -10];

  // Measure wrapped deltas first, then give the newest receipt its preferred spot.
  createEffect(() => {
    const active = receipts();
    if (!active.length) {
      observer?.disconnect();
      return;
    }
    const stack = active.map(({ origin, anchor, offset }, i) => {
      const el = layer.children[i] as HTMLElement;
      const live = origin.isConnected ? origin.getBoundingClientRect() : anchor;
      const box = live.width || live.height ? live : anchor;
      const half = el.offsetWidth / 2;
      const x = clamp(box.left + box.width / 2 + offset, half + 10, innerWidth - half - 10);
      return { el, box, x, half, height: el.offsetHeight };
    });
    const placed: { x: number; half: number; top: number; bottom: number }[] = [];
    const gap = 22; // Room for the 18px rise and the next receipt's entrance.
    for (const { el, box, x, half, height } of stack.reverse()) {
      const nearby = placed.filter((r) => Math.abs(r.x - x) < half + r.half + 4);
      const preferred = box.top - height - 4;
      const below = clamp(box.bottom + 10, 24, innerHeight - height - 10);
      const above = nearby
        .map((r) => r.top - height - gap)
        .filter((top) => top < preferred)
        .sort((a, b) => b - a);
      const under = nearby
        .map((r) => r.bottom + gap)
        .filter((top) => top > below)
        .sort((a, b) => a - b);
      const positions = [preferred, ...above, below, ...under];
      const y = positions.find(
        (top) =>
          top >= 24 &&
          top + height <= innerHeight - 10 &&
          nearby.every((r) => top + height + gap <= r.top || top >= r.bottom + gap),
      );
      if (y === undefined) {
        set((current) => current.slice(current.length - placed.length));
        break;
      }
      el.style.left = x + "px";
      el.style.top = y + "px";
      placed.push({ x, half, top: y, bottom: y + height });
    }
  });

  onMount(() => {
    const clear = () => set((stack) => (stack.length ? [] : stack));
    observer = new MutationObserver(clear);
    let pending: Action | undefined;
    let panes: { element: Element; top: number; left: number }[] = [];
    const scroll = (event: Event) => {
      if (!receipts().length) return;
      // Removing a card can clamp the pane's scroll position during the click.
      // Ignore that queued event, but clear on any subsequent movement.
      const pane = panes.find((p) => p.element === event.target);
      if (!pane || pane.element.scrollTop !== pane.top || pane.element.scrollLeft !== pane.left) clear();
    };
    const start = (event: MouseEvent | SubmitEvent) => {
      pending = capture(event);
    };
    const finish = (event: MouseEvent | SubmitEvent) => {
      if (event !== pending?.event) return;
      const { before, origin, anchor, workspace, view } = pending;
      pending = undefined;
      if (workspace.getAttribute("data-view") !== view || (!anchor.width && !anchor.height)) return;
      const entries = receiptChanges(before, receiptValues());
      if (!entries.length) return;
      const offset = offsets[sequence++ % offsets.length];
      observer!.observe(workspace, { attributes: true, attributeFilter: ["data-view"] });
      const tracked = new Set<Element>([workspace, ...workspace.children]);
      for (let node: Element | null = origin; node && node !== workspace; node = node.parentElement) tracked.add(node);
      panes = [...tracked].map((element) => ({
        element,
        top: element.scrollTop,
        left: element.scrollLeft,
      }));
      set((stack) => [...stack, { entries, origin, anchor, offset }].slice(-offsets.length));
    };
    window.addEventListener("resize", clear);
    window.addEventListener("scroll", scroll, true);
    window.addEventListener("click", start, true);
    window.addEventListener("click", finish);
    window.addEventListener("submit", start, true);
    window.addEventListener("submit", finish);
    onCleanup(() => {
      observer?.disconnect();
      window.removeEventListener("resize", clear);
      window.removeEventListener("scroll", scroll, true);
      window.removeEventListener("click", start, true);
      window.removeEventListener("click", finish);
      window.removeEventListener("submit", start, true);
      window.removeEventListener("submit", finish);
    });
  });
  return (
    <div ref={layer} role="status" aria-atomic="false" aria-relevant="additions">
      <For each={receipts()}>
        {(data) => {
          const timer = window.setTimeout(() => set((stack) => stack.filter((r) => r !== data)), 1350);
          onCleanup(() => clearTimeout(timer));
          return (
            <div class="action-receipt">
              <Changes entries={data.entries} />
            </div>
          );
        }}
      </For>
    </div>
  );
}
