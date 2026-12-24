import { createSignal, onCleanup, onMount, Show } from "solid-js";
import { items } from "../../economy/fabrication";
import { goods } from "../../economy/district";
import { Need } from "../../economy/needs";
import { t } from "../../i18n/game";
import { actor, district } from "../../routes/game/state";
import { Changes } from "../../ui-kit/Changes";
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
  const [receipt, set] = createSignal<{ entries: Entry[]; origin: Element }>();
  onMount(() => {
    let timer: number;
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
      clearTimeout(timer);
      set({ entries, origin });
      timer = window.setTimeout(() => set(), 1650);
    };
    const clear = () => set();
    window.addEventListener("resize", clear);
    window.addEventListener("scroll", clear, true);
    window.addEventListener("click", start, true);
    window.addEventListener("click", finish);
    onCleanup(() => {
      clearTimeout(timer);
      window.removeEventListener("resize", clear);
      window.removeEventListener("scroll", clear, true);
      window.removeEventListener("click", start, true);
      window.removeEventListener("click", finish);
    });
  });
  return (
    <div role="status" aria-atomic="true">
      <Show keyed when={receipt()}>
        {(data) => (
          <div
            class="action-receipt"
            ref={(el) =>
              onMount(() => {
                const { origin } = data;
                const workspace = origin.closest(".workspace");
                if (!workspace) return set();
                const observer = new MutationObserver(() => {
                  if (!origin.isConnected) set();
                });
                observer.observe(workspace, { childList: true, subtree: true });
                onCleanup(() => observer.disconnect());
                const box = origin.getBoundingClientRect();
                const margin = el.offsetWidth / 2 + 10;
                const x = box.x + box.width / 2;
                el.style.left = Math.max(margin, Math.min(innerWidth - margin, x)) + "px";
                const above = box.y - el.offsetHeight - 8;
                el.style.top = (above > 10 ? above : box.bottom + 8) + "px";
              })
            }
          >
            <Changes entries={data.entries} />
          </div>
        )}
      </Show>
    </div>
  );
}
