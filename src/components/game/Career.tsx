import { batch, createMemo, createSignal, For, onCleanup, onMount, Show } from "solid-js";
import {
  Award,
  Apple,
  BadgeCheck,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  Check,
  ClipboardList,
  Coffee,
  Hammer,
  HeartPulse,
  ListEnd,
  LockKeyhole,
  Moon,
  ReceiptText,
  Target,
  TrendingUp,
  Wrench,
  X,
} from "lucide-solid";
import { t } from "../../i18n/game";
import { actor, district } from "../../routes/game/state";
import { Need } from "../../economy/needs";
import { Resource } from "../../economy/inventory";
import { ProgressionMetric, ProgressionNode } from "../../progression/data";
import { Button } from "../../ui-kit/Button";
import { CityBanner } from "../../ui-kit/CityBanner";
import { Radio } from "../../ui-kit/Radio";
import { ProgressionScheduleQueue } from "../ProgressionScheduleQueue";
import { Academy } from "./Academy";
import { formatMoney } from "./format";
import "./operations.css";
import "./career.css";

const { progression, inventory, needs } = actor;
const { scheduler, graph } = progression;
const {
  Handwork,
  HandworkProficiency,
  Hardworking,
  Habits,
  Trading,
  TradingAdvanced,
  Journaling,
  TradingLeverage,
  LiquidationJournaling,
} = ProgressionNode;
const tracks = {
  craft: [Handwork, HandworkProficiency, Habits, Hardworking],
  finance: [Trading, Journaling, TradingAdvanced, TradingLeverage, LiquidationJournaling],
};
const symbols = {
  Handwork: Hammer,
  HandworkProficiency: Wrench,
  Habits: BriefcaseBusiness,
  Hardworking: Award,
  Trading: ChartNoAxesCombined,
  TradingAdvanced: Target,
  Journaling: ClipboardList,
  TradingLeverage: TrendingUp,
  LiquidationJournaling: ReceiptText,
};
const title = (node: ProgressionNode) => t(`progression.node.title.${node}`);

function Course(props: { node: ProgressionNode }) {
  const node = props.node;
  const course = graph[node];
  const cost = course.prices.Money ?? 0;
  const status = createMemo(() => progression.getStatus(node));
  const queued = () => scheduler.getNodeOrder(node);
  const Icon = symbols[node];
  return (
    <li class="course" data-status={status()}>
      <div class="course-stamp">
        <Show when={status() === "complete"} fallback={<Icon size={20} aria-hidden="true" />}>
          <Check size={19} aria-hidden="true" />
        </Show>
      </div>
      <div>
        <div class="course-title">
          <h3>{title(node)}</h3>
          <Show when={status() === "complete"}>
            <span class="met">{t("city.learned")}</span>
          </Show>
        </div>
        <Show
          when={status() === "inaccessible"}
          fallback={
            <>
              <p>{t(`progression.node.description.${node}`)}</p>
              <Show when={status() !== "complete"}>
                <For each={Object.keys(course.milestones) as ProgressionMetric[]}>
                  {(metric) => {
                    const goal = course.milestones[metric]!;
                    const total = () => Math.min(progression.metrics()[metric], goal);
                    const reached = () => total() === goal;
                    return (
                      <div class="course-goal">
                        <div class="course-gauge">
                          <i style={{ width: (total() / goal) * 100 + "%" }} />
                        </div>
                        <span classList={{ met: reached() }}>
                          {metric === ProgressionMetric.LeveragedTime
                            ? t("ops.leveraged", { value: Math.floor(total() / 1000), total: goal / 1000 })
                            : t(`progression.metric.${metric}`, { value: Math.floor(total()), total: goal })}
                        </span>
                      </div>
                    );
                  }}
                </For>
                <div class="course-actions">
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={status() !== "available"}
                    onClick={() => progression.advanceFrontier(node)}
                  >
                    {t("city.learn")} {cost ? formatMoney(cost) : ""}
                  </Button>
                  <Show when={status() !== "available" || scheduler.nodes().length}>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-pressed={!!queued()}
                      title={
                        queued()
                          ? t("progression.scheduleQueue.remove", { node: title(node) })
                          : t("progression.schedule.add")
                      }
                      onClick={() => scheduler.toggle(node)}
                    >
                      <Show
                        when={queued()}
                        fallback={
                          <>
                            <ListEnd size={16} aria-hidden="true" />
                            {t("ops.queue")}
                          </>
                        }
                      >
                        <X size={14} aria-hidden="true" />
                        {t("ops.queued", { n: queued()! })}
                      </Show>
                    </Button>
                  </Show>
                  <Show when={inventory.resources().Money < cost}>
                    <small>{t("ops.shortfall", { amount: formatMoney(cost - inventory.resources().Money) })}</small>
                  </Show>
                </div>
              </Show>
            </>
          }
        >
          <span class="prerequisite">
            <LockKeyhole size={12} aria-hidden="true" />
            {t("ops.requires", { course: course.requirements.map(title).join(", ") })}
          </span>
        </Show>
      </div>
    </li>
  );
}

function Skills() {
  return (
    <>
      <Show when={district.state().charter}>
        {(charter) => (
          <div class="specialty-note">
            <BadgeCheck size={21} aria-hidden="true" />
            <b>{t(`city.${charter()}`)}</b>
            <span>{t(`city.perk.${charter()}`)}</span>
          </div>
        )}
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
      <div class="training">
        <For each={["craft", "finance"] as const}>
          {(track) => {
            const list = tracks[track];
            const visible = createMemo(() =>
              list.filter((node) =>
                graph[node].requirements.every((prior) => progression.getStatus(prior) !== "inaccessible"),
              ),
            );
            return (
              <div class="training-track">
                <div class="article-title">
                  <h2>{t(`ops.path.${track}`)}</h2>
                  <small>
                    {t("ops.mastery", { total: list.length, n: list.filter(progression.isComplete).length })}
                  </small>
                </div>
                <ol>
                  <For each={visible()}>{(node) => <Course node={node} />}</For>
                </ol>
                <Show when={visible().length < list.length}>
                  <small>{t("ops.further", { count: list.length - visible().length })}</small>
                </Show>
              </div>
            );
          }}
        </For>
      </div>
    </>
  );
}

export function Career() {
  const hasSchool = () =>
    district.offered().length > 0 || district.academy().perks.length > 0 || district.state().deliveries >= 5;
  const [view, setView] = createSignal<"skills" | "school">(hasSchool() ? "school" : "skills");
  const school = () => hasSchool() && view() === "school";
  const choices = createMemo(() =>
    (["skills", "school"] as const).map((value) => ({ value, label: t(`ops.track.${value}`) })),
  );
  return (
    <div class="city-page operations career">
      <CityBanner
        scene="school"
        eyebrow={t("ops.school")}
        title={t("city.skills")}
        description={school() ? t("ops.study") : t("city.skillsHint")}
      />
      <Show when={hasSchool()}>
        <div class="course-picker">
          <Radio options={choices()} value={view()} onChange={setView} />
          <Show when={district.offered().length && !school()}>
            <small class="reward">{t("ops.newOffer")}</small>
          </Show>
        </div>
      </Show>
      <Show when={school()} fallback={<Skills />}>
        <Academy />
      </Show>
    </div>
  );
}
const breaks = {
  Food: { icon: Apple, key: "E" },
  Health: { icon: HeartPulse, key: "M" },
  Stress: { icon: Coffee, key: "R" },
  Sleep: { icon: Moon, key: "N" },
} as const;
const handcraft = [Resource.Food, Resource.Commodities, Resource.Medicine] as const;
type Product = (typeof handcraft)[number];
export function Life(props: {
  sleep: () => void;
  rest: (timber: boolean) => void;
  pay: number;
  make: (g: Resource) => void;
  eat: () => void;
  heal: () => void;
}) {
  let room!: HTMLDivElement;
  const [crafted, setCrafted] = createSignal("");
  const stock = inventory.resources;
  const canCraft = (g: Product) =>
    stock()[g] < district.capacity() && needs.needs().Stress >= 3 && (g !== Resource.Medicine || stock().Food >= 2);
  const make = (g: Product, quantity: number) => {
    const start = stock()[g];
    batch(() => {
      for (let i = 0; i < quantity && canCraft(g); i++) props.make(g);
    });
    setCrafted(t("ops.made", { amount: (stock()[g] - start).toFixed(1), item: t(`resource.${g}`) }));
  };
  const actions = {
    Food: props.eat,
    Health: props.heal,
    Stress: () => props.rest(false),
    Sleep: props.sleep,
  };
  const disabled = {
    Food: () => stock().Food < 1,
    Health: () => stock().Medicine < 1,
    Stress: () => false,
    Sleep: () => false,
  };
  onMount(() => {
    const key = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat || document.querySelector("[role=dialog]"))
        return;
      if ((event.target as Element).closest("input,textarea,select,[contenteditable]")) return;
      const n = Object.values(Need).find((n) => breaks[n].key === event.key.toUpperCase());
      if (!n) return;
      event.preventDefault();
      room.querySelector<HTMLButtonElement>(`[aria-keyshortcuts="${breaks[n].key}"]`)?.click();
    };
    window.addEventListener("keydown", key);
    onCleanup(() => window.removeEventListener("keydown", key));
  });
  return (
    <div class="city-page operations after-hours" ref={room}>
      <CityBanner scene="diner" eyebrow={t("ops.diner")} title={t("city.life")} description={t("ops.health")} />
      <div class="article-title">
        <h2>{t("ops.condition")}</h2>
        <b classList={{ met: props.pay >= 100, "text-warning": props.pay < 100 }}>
          {t("ops.pay", { percent: props.pay })}
        </b>
      </div>
      <div class="night-counter">
        <For each={[Need.Food, Need.Health, Need.Sleep, Need.Stress]}>
          {(n) => {
            const Icon = breaks[n].icon;
            const score = createMemo(() => Math.ceil(needs.needs()[n]));
            const label = () => t(`needs.need.${n}`);
            return (
              <div class="need-row">
                <div class="need-reading" classList={{ critical: score() < 35, low: score() >= 35 && score() < 70 }}>
                  <Icon size={20} aria-hidden="true" />
                  <div>
                    <h3>
                      {label()} <span>{score()}%</span>
                    </h3>
                    <div
                      class="need-scale"
                      role="meter"
                      aria-valuenow={score()}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={label()}
                    >
                      <i style={{ width: score() + "%" }} />
                    </div>
                  </div>
                </div>
                <small>{t(`ops.effect.${n}`)}</small>
                <Button size="sm" onClick={actions[n]} disabled={disabled[n]()} aria-keyshortcuts={breaks[n].key}>
                  {t(`ops.action.${n}`)} <kbd aria-hidden="true">{breaks[n].key}</kbd>
                </Button>
              </div>
            );
          }}
        </For>
        <div class="timber-treat">
          <small>{t("ops.warmth")}</small>
          <Button size="sm" disabled={stock().Commodities < 1} onClick={() => props.rest(true)}>
            {t("ops.fire")}
          </Button>
        </div>
      </div>
      <div class="article-title">
        <h2>{t("city.craft")}</h2>
        <output class="met">{crafted()}</output>
      </div>
      <small>{t("ops.craft")}</small>
      <div class="hand-bench">
        <For each={handcraft}>
          {(g) => (
            <Show when={district.unlocked(g)}>
              <div class="hand-item">
                <b>
                  {t(`resource.${g}`)} <span>{stock()[g].toFixed(1)}</span>
                </b>
                <div>
                  <Button size="sm" disabled={!canCraft(g)} onClick={() => make(g, 1)}>
                    {t(`economy.needs.make.${g}`)}
                  </Button>
                  <Button
                    size="sm"
                    disabled={!canCraft(g)}
                    onClick={() => make(g, 5)}
                    aria-label={t("ops.multiple", { item: t(`resource.${g}`) })}
                  >
                    ×5
                  </Button>
                </div>
              </div>
            </Show>
          )}
        </For>
      </div>
    </div>
  );
}
