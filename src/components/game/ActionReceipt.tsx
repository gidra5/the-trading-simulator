import { createEffect, createSignal, For, onCleanup, onMount } from "solid-js";
import { items } from "../../economy/fabrication";
import { goods } from "../../economy/district";
import { Need } from "../../economy/needs";
import { t } from "../../i18n/game";
import { actor, district } from "../../routes/game/state";
import { Changes } from "../../ui-kit/Changes";
import { clamp } from "../../utils";
import { formatMoney } from "./format";

const values = () => ({
  stock: actor.inventory.resources(),
  points: district.academy().points,
  lots: district.state().fabrication.lots,
  needs: actor.needs.needs(),
});
type Entry = { label: string; positive: boolean };
function changes(before: ReturnType<typeof values>) {
  const after = values();
  const entries: Entry[] = [];
  function add(diff: number, label: string, percent = false) {
    const delta = Math.round(diff * 100) / 100;
    if (!delta) return;
    const value = label ? Math.abs(delta) + (percent ? "% " : " ") + label : formatMoney(Math.abs(delta));
    entries.push({ label: (delta > 0 ? "+" : "−") + value, positive: delta > 0 });
  }
  add(after.stock.Money - before.stock.Money, "");
  if (before.lots !== after.lots)
    for (const i of items) add((after.lots[i]?.units ?? 0) - (before.lots[i]?.units ?? 0), t(`bench.${i}`));
  for (const g of goods) add(after.stock[g] - before.stock[g], t(`resource.${g}`));
  add(after.points - before.points, t("work.studyBrief"));
  for (const n of Object.values(Need)) add(after.needs[n] - before.needs[n], t(`needs.need.${n}`), true);
  return entries;
}

// Bracket a single action. Passive income and simulation ticks must never
// generate a stream of popups while the player is reading or watching.
export function ActionReceipt() {
  type Receipt = { entries: Entry[]; origin: Element; offset: number };
  const [receipts, set] = createSignal<Receipt[]>([]);
  let layer!: HTMLDivElement;
  let observer: MutationObserver | undefined;
  let sequence = 0;
  const offsets = [0, -14, 10, -7, 15, -10];
  // Measure wrapped deltas before moving older bursts out of the way.
  createEffect(() => {
    const active = receipts();
    if (!active.length) {
      observer?.disconnect();
      return;
    }
    const stack = active.map(({ origin, offset }, i) => {
      const el = layer.children[i] as HTMLElement;
      const box = origin.getBoundingClientRect();
      const margin = el.offsetWidth / 2 + 10;
      const x = clamp(box.left + box.width / 2 + offset, margin, innerWidth - margin);
      return { el, box, x, height: el.offsetHeight };
    });
    let above = innerHeight;
    let below = 0;
    for (const { el, box, x, height } of stack.reverse()) {
      const top = Math.min(above, box.top) - height - 4;
      const y = top >= 24 ? top : Math.max(below, box.bottom) + 10;
      if (top >= 24) above = y;
      else below = y + height;
      el.classList.toggle("below", top < 24);
      el.style.left = x + "px";
      el.style.top = clamp(y, 24, innerHeight - height - 10) + "px";
    }
  });
  onMount(() => {
    const clear = () => set([]);
    observer = new MutationObserver(() => {
      if (receipts().some((r) => !r.origin.isConnected)) set((stack) => stack.filter((r) => r.origin.isConnected));
    });
    let pending: { event: MouseEvent; before: ReturnType<typeof values>; origin: Element } | null = null;
    const start = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const button = event.target.closest(".workspace button,.workspace [data-cell]");
      if (!button || button.closest("[inert], [data-view=settings]")) return;
      pending = { event, before: values(), origin: button };
    };
    const finish = (event: MouseEvent) => {
      if (event !== pending?.event) return;
      const { before, origin } = pending;
      pending = null;
      if (!origin.isConnected) return;
      const entries = changes(before);
      if (!entries.length) return;
      const offset = offsets[sequence++ % offsets.length];
      if (!receipts().length) observer!.observe(origin.closest(".workspace")!, { childList: true, subtree: true });
      set((stack) =>
        [...stack.filter((r) => r.origin.isConnected), { entries, origin, offset }].slice(-offsets.length),
      );
    };
    window.addEventListener("resize", clear);
    window.addEventListener("scroll", clear, true);
    window.addEventListener("click", start, true);
    window.addEventListener("click", finish);
    onCleanup(() => {
      observer?.disconnect();
      window.removeEventListener("resize", clear);
      window.removeEventListener("scroll", clear, true);
      window.removeEventListener("click", start, true);
      window.removeEventListener("click", finish);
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
