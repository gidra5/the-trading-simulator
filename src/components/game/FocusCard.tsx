import { Compass, ArrowRight } from "lucide-solid";
import { batch, createMemo, Show, type Accessor, type Signal } from "solid-js";
import { t } from "../../i18n/game";
import { ProgressionNode as N } from "../../progression/data";
import { actor, district } from "../../routes/game/state";
import { Button } from "../../ui-kit/Button";
import { Panel } from "../../ui-kit/Panel";
import { councilPrimary } from "./attention";
import type { CareerJourney } from "./careerJourney";
import type { CompanyDesk } from "./Company";
import type { GoodsView } from "./Goods";
import type { Tab } from "./Header";
import { nextGoal, type CityDesk, type GoalAction } from "./nextGoal";
import "./focus-card.css";

const economyTabs: readonly Tab[] = ["economy", "goods", "crafting", "life", "company", "neighbors", "invest"];
const craftView = (node: N) =>
  [N.Smithing, N.Apothecary, N.Machining].includes(node) || actor.progression.graph[node].branch === N.Engineering
    ? "bench"
    : "hand";

export function createFocus({
  journey,
  desk,
  goodsView,
  companyView,
  selectedSite,
  workshopView,
  engineeringBench,
  onInspect,
  onLearn,
  onRest,
  onCraft,
}: {
  journey: CareerJourney;
  desk: Signal<CityDesk>;
  goodsView: Signal<GoodsView>;
  companyView: Signal<CompanyDesk>;
  selectedSite: Accessor<number | null>;
  workshopView: Accessor<"hand" | "bench">;
  engineeringBench: Accessor<boolean>;
  onInspect: (i: number) => void;
  onLearn: (node: N) => void;
  onRest: () => void;
  onCraft: (node?: N) => void;
}) {
  const goal = createMemo(() => nextGoal(journey));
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
    if (next.kind === "break" && (active === "life" || (active === "crafting" && !engineeringBench()))) return;
    if (next.kind === "skill" && active === "skills") return;
    if (
      next.kind === "settleStrike" &&
      ((active === "goods" && goodsView[0]() === "people") ||
        (active === "economy" && selectedSite() === actor.inventory.circulation.strike()))
    )
      return;
    if (
      next.kind === "tab" &&
      active === next.tab &&
      (next.site === undefined || selectedSite() === next.site) &&
      (!next.companyDesk || companyView[0]() === next.companyDesk) &&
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
  const direct = () => {
    const step = action();
    return !!step && ["break", "skill", "dispatch", "settleStrike"].includes(step.kind);
  };

  function run(next: GoalAction) {
    switch (next.kind) {
      case "break":
        return onRest();
      case "skill":
        return onLearn(next.node);
      case "dispatch":
        return district.dispatch(next.contract);
      case "settleStrike":
        return district.residents.settleStrike();
      case "school":
        return journey.open("school");
      case "openSkill":
        return journey.openSkill(next.node);
      case "tab":
        if (next.site !== undefined) return onInspect(next.site);
        if (next.tab === "crafting") return onCraft(next.craft);
        batch(() => {
          if (next.companyDesk) companyView[1](next.companyDesk);
          if (next.goodsView) goodsView[1](next.goodsView);
          if (next.borough) district.visit(next.borough);
          if (next.desk) desk[1](next.desk);
          journey.open(next.tab);
        });
        // On phones the city desks follow the map in the same scroll container.
        if (next.desk || next.goodsView || next.companyDesk)
          queueMicrotask(() =>
            document
              .querySelector(next.desk ? ".city-side" : next.goodsView ? ".wholesale" : ".company-page")
              ?.scrollIntoView({ block: "start" }),
          );
    }
  }

  return { journey, goal, desk, action, direct, run };
}

export type Focus = ReturnType<typeof createFocus>;

export function FocusCard(props: { focus: Focus }) {
  const { goal, action, direct, run, journey } = props.focus;
  const primary = () =>
    direct() && journey.active() !== "invest" && !(journey.active() === "government" && councilPrimary());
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
            {(step) => (
              <Button
                size="sm"
                variant={primary() ? "primary" : "secondary"}
                attention={primary() ? (current().tone === "urgent" ? "urgent" : "ready") : undefined}
                onClick={() => run(step())}
              >
                {step().label}
                <Show when={!direct()}>
                  <ArrowRight size={15} aria-hidden="true" />
                </Show>
              </Button>
            )}
          </Show>
        </Panel>
      )}
    </Show>
  );
}
