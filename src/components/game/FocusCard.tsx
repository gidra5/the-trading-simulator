import { Compass, ArrowRight } from "lucide-solid";
import { batch, createMemo, Show, type Accessor, type Signal } from "solid-js";
import { t } from "../../i18n/game";
import { ProgressionNode as N } from "../../progression/data";
import { actor, district } from "../../routes/game/state";
import { Button } from "../../ui-kit/Button";
import { Panel } from "../../ui-kit/Panel";
import type { CareerJourney } from "./careerJourney";
import type { GoodsView } from "./Goods";
import type { Tab } from "./Header";
import type { CityDesk, GoalAction, nextGoal } from "./nextGoal";
import "./focus-card.css";

const economyTabs: readonly Tab[] = ["economy", "goods", "crafting", "life", "company", "neighbors", "invest"];
const craftView = (node: N) =>
  [N.Smithing, N.Apothecary, N.Machining].includes(node) || actor.progression.graph[node].branch === N.Engineering
    ? "bench"
    : "hand";

export type Focus = {
  journey: CareerJourney;
  goal: Accessor<ReturnType<typeof nextGoal>>;
  desk: Signal<CityDesk>;
  goodsView: Signal<GoodsView>;
  workshopView: Accessor<"hand" | "bench">;
  onLearn: (node: N) => void;
  onRest: () => void;
  onCraft: (node?: N) => void;
};

export function FocusCard(props: { focus: Focus }) {
  const { journey, goal, desk, goodsView, workshopView, onLearn, onRest, onCraft } = props.focus;
  const action = createMemo(() => {
    const next = goal()?.action;
    if (!next) return;
    const active = journey.active();
    if (
      next.kind === "dispatch" &&
      actor.progression.isComplete(N.Entrepreneur) &&
      economyTabs.includes(active) &&
      (active !== "economy" || desk[0]() === "freight" || district.permits() < 2)
    )
      return;
    if (next.kind === "break" && (active === "life" || active === "crafting")) return;
    if (next.kind === "skill" && active === "skills") return;
    if (
      next.kind === "tab" &&
      active === next.tab &&
      (!next.goodsView || goodsView[0]() === next.goodsView) &&
      (!next.desk || desk[0]() === next.desk) &&
      (!next.borough || district.state().metro.current === next.borough) &&
      (!next.craft || workshopView() === craftView(next.craft))
    )
      return;
    if (next.kind === "school" && active === "skills" && journey.view() === "school") return;
    if (
      next.kind === "openSkill" &&
      active === "skills" &&
      journey.view() === "licenses" &&
      journey.target() === next.node
    )
      return;
    return next;
  });

  function run(next: GoalAction) {
    switch (next.kind) {
      case "break":
        return onRest();
      case "skill":
        return onLearn(next.node);
      case "dispatch":
        return district.dispatch(next.contract);
      case "school":
        return journey.open("school");
      case "openSkill":
        return journey.openSkill(next.node);
      case "tab":
        if (next.tab === "crafting") return onCraft(next.craft);
        batch(() => {
          if (next.goodsView) goodsView[1](next.goodsView);
          if (next.borough) district.visit(next.borough);
          if (next.desk) desk[1](next.desk);
          journey.open(next.tab);
        });
        // On phones the city desks follow the map in the same scroll container.
        if (next.desk || next.goodsView)
          queueMicrotask(() =>
            document.querySelector(next.desk ? ".city-side" : ".wholesale")?.scrollIntoView({ block: "start" }),
          );
    }
  }

  return (
    <Show when={goal()}>
      {(current) => (
        <Panel class={`focus-card focus-${current().tone}`} bodyClass="focus-body">
          <div class="kicker">
            <Compass size={15} aria-hidden="true" />
            {t("focus.title")}
          </div>
          <strong>{current().title}</strong>
          <small>{current().motivation}</small>
          <Show when={action()}>
            {(step) => {
              const direct = () => ["break", "skill", "dispatch"].includes(step().kind);
              return (
                <Button
                  size="sm"
                  variant={direct() ? "primary" : "secondary"}
                  attention={direct() ? (current().tone === "urgent" ? "urgent" : "ready") : undefined}
                  onClick={() => run(step())}
                >
                  {step().label}
                  <Show when={!direct()}>
                    <ArrowRight size={15} aria-hidden="true" />
                  </Show>
                </Button>
              );
            }}
          </Show>
        </Panel>
      )}
    </Show>
  );
}
