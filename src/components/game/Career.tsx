import { formatMoney } from "./format";
import { For, Show } from "solid-js";
import { Check, ListEnd, X } from "lucide-solid";
import { t } from "../../i18n/game";
import { actor, district } from "../../routes/game/state";
import { Need } from "../../economy/needs";
import { Resource } from "../../economy/inventory";
import { ProgressionMetric, ProgressionNode } from "../../progression/data";
import { Button } from "../../ui-kit/Button";
import { Panel } from "../../ui-kit/Panel";
import { ProgressionScheduleQueue } from "../ProgressionScheduleQueue";

const { progression, inventory, needs } = actor;
const { scheduler, graph } = progression;
export function Career() {
  const nodes = Object.values(ProgressionNode);
  return (
    <div class="city-page">
      <h1>{t("city.skills")}</h1>
      <p>{t("city.skillsHint")}</p>
      <Show when={district.state().charter}>
        {(charter) => <Panel title={t(`city.${charter()}`)}>{t(`city.perk.${charter()}`)}</Panel>}
      </Show>
      <Show when={scheduler.nodes().length}>
        <ProgressionScheduleQueue
          nodes={scheduler.nodes()}
          onMoveNode={scheduler.move}
          onScheduleFirst={scheduler.scheduleFirst}
          onScheduleLast={scheduler.scheduleLast}
          onRemoveNode={scheduler.toggle}
        />
      </Show>
      <div class="career-grid">
        <For each={progression.frontier()}>
          {(node) => {
            const cost = graph[node].prices.Money;
            const queued = () => scheduler.nodes().includes(node);
            return (
              <Panel title={t(`progression.node.title.${node}`)} bodyClass="grid gap-3">
                <p>{t(`progression.node.description.${node}`)}</p>
                <For each={Object.keys(graph[node].milestones) as ProgressionMetric[]}>
                  {(m) => (
                    <small>
                      {t(`progression.metric.${m}`, {
                        value: Math.floor(progression.metrics()[m]),
                        total: graph[node].milestones[m]!,
                      })}
                    </small>
                  )}
                </For>
                <div class="actions">
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={progression.getStatus(node) !== "available"}
                    onClick={() => progression.advanceFrontier(node)}
                  >
                    {t("city.learn")} {cost ? formatMoney(cost) : ""}
                  </Button>
                  <Button
                    size="sm"
                    variant="icon"
                    title={t("progression.schedule.add")}
                    aria-label={t("progression.schedule.add")}
                    active={queued()}
                    onClick={() => scheduler.toggle(node)}
                  >
                    {queued() ? <X size={15} /> : <ListEnd size={16} />}
                  </Button>
                </div>
              </Panel>
            );
          }}
        </For>
      </div>
      <For each={nodes.filter(progression.isComplete)}>
        {(node) => (
          <div class="line">
            <strong>
              <Check size={16} class="met" />
              {t(`progression.node.title.${node}`)}
            </strong>
            <small>{t(`progression.node.description.${node}`)}</small>
          </div>
        )}
      </For>
    </div>
  );
}
export function Life(props: {
  sleep: () => void;
  rest: () => void;
  pay: number;
  make: (g: Resource) => void;
  eat: () => void;
  heal: () => void;
}) {
  return (
    <div class="city-page">
      <h1>{t("city.life")}</h1>
      <p>
        {t("city.health")} · {t("city.pace", { percent: props.pay })}
      </p>
      <Panel title={t("needs.label")} bodyClass="grid gap-4">
        <For each={Object.values(Need)}>
          {(n) => (
            <div class="line">
              <strong>{t(`needs.need.${n}`)}</strong>
              <meter
                min={0}
                low={35}
                high={70}
                optimum={100}
                max={100}
                value={needs.needs()[n]}
                aria-label={t(`needs.need.${n}`)}
              />
              <span>{Math.ceil(needs.needs()[n])}%</span>
            </div>
          )}
        </For>
        <div class="actions">
          <Button disabled={inventory.resources().Food < 1} onClick={props.eat}>
            {t("economy.needs.eatFood")}
          </Button>
          <Button disabled={inventory.resources().Medicine < 1} onClick={props.heal}>
            {t("economy.needs.useMedicine")}
          </Button>
          <Button onClick={props.rest}>{t("city.rest")}</Button>
          <Button onClick={props.sleep}>{t("city.nap")}</Button>
        </div>
      </Panel>
      <Panel title={t("city.craft")} bodyClass="grid gap-4">
        <For each={[Resource.Food, Resource.Commodities, Resource.Medicine] as const}>
          {(g) => (
            <Show when={district.unlocked(g)}>
              <div class="line">
                <span>
                  {t(`resource.${g}`)} · {inventory.resources()[g].toFixed(1)}
                </span>
                <Button
                  disabled={
                    inventory.resources()[g] >= district.capacity() ||
                    needs.needs().Stress < 3 ||
                    (g === Resource.Medicine && inventory.resources().Food < 2)
                  }
                  onClick={() => props.make(g)}
                >
                  {t(`economy.needs.make.${g}`)}
                </Button>
              </div>
            </Show>
          )}
        </For>
        <small>{t("city.craftHint")}</small>
      </Panel>
    </div>
  );
}
