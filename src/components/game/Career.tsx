import { batch, createMemo, createSignal, For, onCleanup, onMount, Show, type Signal } from "solid-js";
import {
  ArrowRight,
  HeartHandshake,
  Award,
  BookOpen,
  Footprints,
  Gavel,
  Building2,
  Cog,
  FlaskConical,
  Landmark,
  Sprout,
  UsersRound,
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
import { actor, district, economy } from "../../routes/game/state";
import { goods, handRecipes as recipes, type Good } from "../../economy/district";
import { Stock } from "./EconomyBody";
import { routines } from "../../economy/routine";
import { Need } from "../../economy/needs";
import { Resource } from "../../economy/inventory";
import { masteryCost, tracks as specialties } from "../../economy/knowledge";
import { careerPaths, ProgressionMetric, ProgressionNode, type CareerPath } from "../../progression/data";
import { Button } from "../../ui-kit/Button";
import { CityBanner } from "../../ui-kit/CityBanner";
import { ProgressionGraph, type GraphNode } from "../../ui-kit/ProgressionGraph";
import { Radio } from "../../ui-kit/Radio";
import { ProgressionScheduleQueue } from "../ProgressionScheduleQueue";
import { Academy } from "./Academy";
import { BuildLedger } from "./BuildLedger";
import type { CareerJourney } from "./careerJourney";
import { Household } from "./Household";
import { Fabrication } from "./Fabrication";
import { formatAmount, formatMoney } from "./format";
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
  craft: [HandworkProficiency, Habits, Hardworking],
  finance: [Journaling, TradingAdvanced, TradingLeverage, LiquidationJournaling],
};
const symbols = {
  Entrepreneur: Building2,
  Government: Gavel,
  Management: UsersRound,
  Investment: Landmark,
  Engineering: Cog,
  Science: FlaskConical,
  PersonalDevelopment: Sprout,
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

type Learn = (node: ProgressionNode) => void;
const metrics = (node: ProgressionNode) => Object.keys(graph[node].milestones) as ProgressionMetric[];
function Milestones(props: { node: ProgressionNode }) {
  const course = graph[props.node];
  return (
    <For each={metrics(props.node)}>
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
  );
}

function Purchase(props: { node: ProgressionNode; learn: Learn }) {
  const node = props.node;
  const cost = () => progression.price(node).Money ?? 0;
  const status = () => progression.getStatus(node);
  const queued = () => scheduler.getNodeOrder(node);
  const license = careerPaths.some((path) => path === node);
  const shortfall = () => cost() - inventory.resources().Money;
  return (
    <>
      <Button
        size="sm"
        variant={license ? "secondary" : "primary"}
        disabled={status() !== "available"}
        aria-label={license ? t("ops.enroll", { title: title(node), price: formatMoney(cost()) }) : undefined}
        onClick={() => props.learn(node)}
      >
        {t("city.learn")} {cost() ? formatMoney(cost()) : ""}
      </Button>
      <Show when={status() !== "available" || scheduler.nodes().length}>
        <Button
          size="sm"
          variant="ghost"
          aria-pressed={!!queued()}
          aria-label={
            queued()
              ? t("progression.scheduleQueue.remove", { node: title(node) })
              : t("ops.planLicense", { title: title(node) })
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
      <Show when={shortfall() > 0}>
        <small>{t("ops.shortfall", { amount: formatMoney(shortfall()) })}</small>
      </Show>
    </>
  );
}

function Course(props: { node: ProgressionNode; learn: Learn }) {
  const node = props.node;
  const status = createMemo(() => progression.getStatus(node));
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
        <p>{t(`progression.node.description.${node}`)}</p>
        <Show when={status() === "inaccessible"}>
          <span class="prerequisite">
            <LockKeyhole size={12} aria-hidden="true" />
            {t("ops.requires", { course: graph[node].requirements.map(title).join(", ") })}
          </span>
        </Show>
        <Show when={status() !== "complete"}>
          <Milestones node={node} />
          <Show when={status() !== "inaccessible"}>
            <div class="course-actions">
              <Purchase node={node} learn={props.learn} />
            </div>
          </Show>
        </Show>
      </div>
    </li>
  );
}

const licenses = () => careerPaths.filter(progression.isComplete);
const pendingMastery = () => careerPaths.filter(district.canMaster);

function Specialties(props: { path: CareerPath } | { journey: CareerJourney }) {
  const current = () => ("path" in props ? props.path : props.journey.focus());
  const points = () => district.academy().points;
  return (
    <Show keyed when={current()}>
      {(path) => {
        const chosen = () => district.academy().mastery[path];
        const unlocked = () => district.canMaster(path);
        const Icon = symbols[path];
        return (
          <div class="practice">
            <div class="article-title">
              <h2>{t("mastery.title")}</h2>
              <small>{t("mastery.progress", { points: points(), cost: masteryCost })}</small>
            </div>
            <p>{t("mastery.guide")}</p>
            <Show when={"path" in props && unlocked() && points() < masteryCost}>
              <progress max={masteryCost} value={points()} aria-label={t("mastery.title")} />
            </Show>
            <Show when={"journey" in props && licenses().length > 1}>
              <div class="practice-picker">
                <For each={licenses()}>
                  {(key) => {
                    const Badge = symbols[key];
                    return (
                      <Button
                        size="sm"
                        aria-pressed={path === key}
                        onClick={() => "journey" in props && props.journey.pick(key)}
                      >
                        <Badge size={15} />
                        {title(key)}
                        <Show when={district.academy().mastery[key]}>
                          <Check size={15} />
                        </Show>
                      </Button>
                    );
                  }}
                </For>
              </div>
            </Show>
            <div class="practice-board" data-career={path}>
              <header>
                <div class="practice-seal">
                  <Icon size={28} />
                </div>
                <div>
                  <strong>{title(path)}</strong>
                  <Show when={!chosen()} fallback={<small class="met">{t("mastery.enrolled")}</small>}>
                    <Show when={unlocked()} fallback={<small>{t(`mastery.gate.${path}`)}</small>}>
                      <Show when={points() < masteryCost}>
                        <small>{t("mastery.remaining", { count: masteryCost - points() })}</small>
                      </Show>
                    </Show>
                  </Show>
                </div>
              </header>
              <For each={specialties.filter((key) => !chosen() || key === chosen())}>
                {(track) => {
                  const name = () => t(`mastery.${track}.${path}`);
                  return (
                    <div class="practice-option" classList={{ practicing: !!chosen() }}>
                      <h3>
                        <Show
                          when={chosen()}
                          fallback={
                            <Show when={!unlocked()}>
                              <LockKeyhole size={15} />
                            </Show>
                          }
                        >
                          <BadgeCheck size={19} />
                        </Show>
                        {name()}
                      </h3>
                      <p>{t(`mastery.effect.${track}.${path}`)}</p>
                      <Show when={unlocked()}>
                        <Button
                          size="sm"
                          disabled={points() < masteryCost}
                          onClick={() => district.specialize(path, track)}
                        >
                          {t("mastery.enroll", { course: name(), cost: masteryCost })}
                        </Button>
                      </Show>
                    </div>
                  );
                }}
              </For>
            </div>
          </div>
        );
      }}
    </Show>
  );
}

const tracksOpen = () => ({
  craft: progression.isComplete(Handwork) || progression.metrics().Handwork >= graph.Hardworking.milestones.Handwork!,
  finance: progression.isComplete(Trading),
});
function Skills(props: { learn: Learn; journey: CareerJourney }) {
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
      <Specialties journey={props.journey} />
      <div class="training">
        <For each={(["craft", "finance"] as const).filter((key) => tracksOpen()[key])}>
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
                  <For each={visible()}>{(node) => <Course node={node} learn={props.learn} />}</For>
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

function License(props: { node: CareerPath; learn: Learn; visit: Learn }) {
  const node = props.node;
  const Icon = symbols[node];
  const status = createMemo(() => progression.getStatus(node));
  return (
    <article
      class="career-license"
      data-license={node}
      classList={{ earned: status() === "complete", pending: status() === "accessible" }}
    >
      <div class="license-seal" aria-hidden="true">
        <div>
          <Icon size={28} strokeWidth={1.8} />
        </div>
      </div>
      <div class="license-copy">
        <h3>{title(node)}</h3>
        <p>{t(`progression.node.description.${node}`)}</p>
        <div class="license-actions">
          <Show
            when={status() !== "complete"}
            fallback={
              <Button
                size="sm"
                title={t("ops.licensed")}
                aria-label={t("ops.visit", { place: t(`ops.visit.${node}`) })}
                onClick={() => props.visit(node)}
              >
                <BadgeCheck size={16} aria-hidden="true" />
                {t(`ops.visit.${node}`)}
                <ArrowRight size={14} aria-hidden="true" />
              </Button>
            }
          >
            <Purchase node={node} learn={props.learn} />
          </Show>
        </div>
      </div>
    </article>
  );
}

const masteryId = (path: CareerPath) => `mastery.${path}` as const;
type CareerId = ProgressionNode | ReturnType<typeof masteryId>;
function trainingNode(node: ProgressionNode, group: string): GraphNode<CareerId> {
  const status = progression.getStatus(node);
  const cost = progression.price(node).Money ?? 0;
  const order = scheduler.getNodeOrder(node);
  const progress = Math.min(
    1,
    cost ? inventory.resources().Money / cost : 1,
    ...metrics(node).map((metric) => progression.metrics()[metric] / graph[node].milestones[metric]!),
  );
  return {
    id: node,
    title: title(node),
    group,
    requires: graph[node].requirements,
    subtitle: t(`progression.node.description.${node}`),
    cost: status === "complete" || !cost ? "" : formatMoney(cost),
    status: order ? "planned" : status,
    badge: order ? `#${order}` : undefined,
    progress: progress < 1 ? progress : undefined,
  };
}

function masterySummary(path: CareerPath) {
  const chosen = district.academy().mastery[path];
  return chosen
    ? t(`mastery.effect.${chosen}.${path}`)
    : specialties.map((track) => t(`mastery.${track}.${path}`)).join(" / ");
}

function masteryNode(path: CareerPath, group: string): GraphNode<CareerId> {
  const chosen = district.academy().mastery[path];
  const points = district.academy().points;
  return {
    id: masteryId(path),
    group,
    requires: [path],
    title: chosen ? t(`mastery.${chosen}.${path}`) : t("mastery.node", { path: title(path) }),
    subtitle: masterySummary(path),
    cost: chosen ? "" : t("school.pts", { points: masteryCost }),
    status: chosen
      ? "complete"
      : !district.canMaster(path)
        ? "inaccessible"
        : points >= masteryCost
          ? "available"
          : "accessible",
    progress: district.canMaster(path) && points < masteryCost ? points / masteryCost : undefined,
  };
}

function careerNodes() {
  const craft = t("ops.path.craft");
  const finance = t("ops.path.finance");
  const other = t("ops.track.licenses");
  return [
    ...[Handwork, ...tracks.craft].map((node) => trainingNode(node, craft)),
    masteryNode(Handwork, craft),
    ...[Trading, ...tracks.finance].map((node) => trainingNode(node, finance)),
    masteryNode(Trading, finance),
    ...careerPaths
      .filter((path) => path !== Handwork && path !== Trading)
      .flatMap((path) => [trainingNode(path, other), masteryNode(path, other)]),
  ];
}

function CareerGraph(props: { learn: Learn; visit: Learn }) {
  const [selected, select] = createSignal<CareerId>(Handwork);
  const mastery = () => careerPaths.find((path) => masteryId(path) === selected());
  const license = () => careerPaths.find((path) => path === selected());
  const skill = () => [...tracks.craft, ...tracks.finance].find((node) => node === selected());
  return (
    <>
      <ProgressionGraph label={t("ops.careerGraph")} nodes={careerNodes()} selectedId={selected()} onSelect={select} />
      <div class="career-inspector">
        <Show keyed when={mastery()}>
          {(path) => (
            <>
              <Show when={!progression.isComplete(path)}>
                <License node={path} learn={props.learn} visit={props.visit} />
              </Show>
              <Specialties path={path} />
            </>
          )}
        </Show>
        <Show keyed when={license()}>
          {(path) => (
            <>
              <License node={path} learn={props.learn} visit={props.visit} />
              <Show when={!progression.isComplete(path)}>
                <Milestones node={path} />
              </Show>
              <div class="course-actions">
                <Button size="sm" onClick={() => select(masteryId(path))}>
                  <Award size={16} />
                  {t("mastery.title")}
                </Button>
                <small>{masterySummary(path)}</small>
              </div>
            </>
          )}
        </Show>
        <Show keyed when={skill()}>
          {(node) => (
            <ol class="training">
              <Course node={node} learn={props.learn} />
            </ol>
          )}
        </Show>
      </div>
    </>
  );
}

export function Career(props: { onLearn: Learn; journey: CareerJourney }) {
  const hasSchool = () =>
    progression.isComplete(ProgressionNode.Science) ||
    district.offered().length > 0 ||
    district.academy().perks.length > 0 ||
    district.permits() >= 5;
  const { view, setView, pick } = props.journey;
  const school = () => hasSchool() && view() === "school";
  const choices = createMemo(() =>
    (["licenses", "skills", "school", "careerGraph"] as const)
      .filter(
        (key) =>
          key === "licenses" ||
          key === "careerGraph" ||
          (key === "skills" ? !!licenses().length || Object.values(tracksOpen()).some(Boolean) : hasSchool()),
      )
      .map((value) => ({ value, label: t(`ops.track.${value}`) })),
  );
  const visit: Learn = (node) => {
    const path = licenses().find((key) => key === node);
    if (path) pick(path);
    if (node === ProgressionNode.Science) setView("school");
    props.onLearn(node);
  };
  const learn: Learn = (node) => {
    progression.advanceFrontier(node);
    visit(node);
  };
  return (
    <div class="city-page operations career">
      <CityBanner
        scene="school"
        eyebrow={t("ops.school")}
        title={t("city.skills")}
        description={school() ? t("ops.study") : view() === "skills" ? t("city.skillsHint") : t("ops.chooseLicense")}
      />
      <BuildLedger courses={tracks.finance} />
      <div class="course-picker">
        <Radio options={choices()} value={view()} onChange={setView} />
        <Show when={view() === "licenses" && pendingMastery().length}>
          <Button
            size="sm"
            onClick={() => {
              pick(pendingMastery()[0]);
              setView("skills");
            }}
          >
            <Award size={16} />
            {t("mastery.ready", { count: pendingMastery().length })}
          </Button>
        </Show>
        <Show
          when={district.offered().length && !school()}
          fallback={
            <small>
              {t("ops.licenseCount", {
                n: careerPaths.filter(progression.isComplete).length,
                total: careerPaths.length,
              })}
            </small>
          }
        >
          <small class="reward">{t("ops.newOffer")}</small>
        </Show>
      </div>
      <Show when={scheduler.nodes().length}>
        <ProgressionScheduleQueue
          nodes={scheduler.nodes()}
          onReorder={scheduler.reorder}
          onMoveNode={scheduler.move}
          onScheduleFirst={scheduler.scheduleFirst}
          onScheduleLast={scheduler.scheduleLast}
          onRemoveNode={scheduler.toggle}
        />
      </Show>
      <Show when={!school()} fallback={<Academy />}>
        <Show when={view() === "licenses"}>
          <div class="license-list">
            <For each={careerPaths}>{(node) => <License node={node} learn={learn} visit={visit} />}</For>
          </div>
        </Show>
        <Show when={view() === "skills"}>
          <Skills learn={learn} journey={props.journey} />
        </Show>
        <Show when={view() === "careerGraph"}>
          <CareerGraph learn={learn} visit={visit} />
        </Show>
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
const personal = () => progression.isComplete(ProgressionNode.PersonalDevelopment);

function Routines() {
  const low = createMemo(() => Object.values(Need).filter((need) => needs.needs()[need] < 80));
  const [last, announce] = createSignal("");
  const icons = { walk: Footprints, read: BookOpen };
  const run = (id: (typeof routines)[number]) => {
    const before = needs.needs();
    economy.routines.run(id);
    if (id === "read") announce(t("ops.after.read"));
    else
      announce(
        t("ops.after.walk", {
          health: Math.round(needs.needs().Health - before.Health),
          calm: Math.round(needs.needs().Stress - before.Stress),
        }),
      );
  };
  return (
    <div class="daily-routine">
      <div class="article-title">
        <h2>{t("ops.personal")}</h2>
        <b class="reward">{t("ops.studyBalance", { points: district.academy().points })}</b>
      </div>
      <Show when={district.state().work.healthyCycles < 96}>
        <p classList={{ "text-warning": low().length > 0 }}>
          {low().length
            ? t("ops.recover", {
                needs: low()
                  .map((need) => t(`needs.need.${need}`))
                  .join(", "),
              })
            : t("ops.healthy", { count: 96 - district.state().work.healthyCycles })}
        </p>
      </Show>
      <div class="routine-options">
        <For each={routines}>
          {(id) => {
            const Icon = icons[id];
            return (
              <Button
                aria-label={t(`ops.activity.${id}`)}
                aria-describedby={`routine-${id}`}
                disabled={!economy.routines.available(id)}
                onClick={() => run(id)}
              >
                <Icon size={28} aria-hidden="true" />
                <span>
                  <b>{t(`ops.activity.${id}`)}</b>
                  <small id={`routine-${id}`}>{t(`ops.cost.${id}`)}</small>
                </span>
              </Button>
            );
          }}
        </For>
      </div>
      <Show when={last()}>
        <output class="met">{last()}</output>
      </Show>
    </div>
  );
}

type CraftingProps = { make: (g: Good) => void; afterHours: () => void };
export type CraftView = "hand" | "bench";
export function Crafting(props: CraftingProps & { view: Signal<CraftView> }) {
  const [view, pick] = props.view;
  const workshop = () => district.fabrication.unlocked() && view() === "bench";
  const openSupplies = () => {
    props.afterHours();
    queueMicrotask(() => {
      const title = document.getElementById("household-supplies");
      title?.focus({ preventScroll: true });
      title?.scrollIntoView({ block: "start" });
    });
  };
  const choices = () => (["hand", "bench"] as const).map((value) => ({ value, label: t(`craft.view.${value}`) }));
  return (
    <div class="city-page operations crafting">
      <CityBanner
        scene="office"
        eyebrow={t("craft.street")}
        title={t("tabs.crafting")}
        description={t(workshop() ? "bench.hint" : "craft.hint")}
      />
      <Show when={district.fabrication.unlocked()}>
        <div class="course-picker">
          <Radio options={choices()} value={view()} onChange={pick} />
        </div>
      </Show>
      <Show when={workshop() && district.fabrication.supplies().length}>
        <div class="supplies-link">
          <small>{t("bench.personal")}</small>
          <Button size="sm" onClick={openSupplies}>
            {t("craft.recover")}
            <ArrowRight size={15} aria-hidden="true" />
          </Button>
        </div>
      </Show>
      <Show when={workshop()} fallback={<Handcraft {...props} />}>
        <Fabrication />
      </Show>
    </div>
  );
}

function Handcraft(props: CraftingProps) {
  const [crafted, setCrafted] = createSignal("");
  const stock = inventory.resources;
  const cost = () => (personal() ? 2 : 3);
  const calm = () => Math.floor(needs.needs().Stress);
  const canCraft = (g: Good) =>
    ((g !== Resource.Food && g !== Resource.Commodities) || inventory.circulation.state().plots[g] > 0) &&
    stock()[g] < district.capacity() &&
    needs.needs().Stress >= cost() &&
    district.has(recipes[g]);
  const make = (g: Good, quantity: number) => {
    const start = stock()[g];
    batch(() => {
      for (let i = 0; i < quantity && canCraft(g); i++) props.make(g);
    });
    setCrafted(t("ops.made", { amount: (stock()[g] - start).toFixed(2), item: t(`resource.${g}`) }));
  };
  const enabled = (g: Good) =>
    district.engineer() || (g !== Resource.Tools && g !== Resource.Engines && district.unlocked(g));
  return (
    <div class="hand-workshop" classList={{ professional: district.engineer() }}>
      <div class="article-title">
        <h2>{t(district.engineer() ? "ops.engineering" : "city.craft")}</h2>
        <output class="met">{crafted()}</output>
      </div>
      <div class="line flex-wrap">
        <small>{t("ops.craft", { cost: cost() })}</small>
        <strong
          role="meter"
          aria-label={t("needs.need.Stress")}
          aria-valuenow={calm()}
          aria-valuemin={0}
          aria-valuemax={100}
          classList={{ "text-warning": calm() < 70 }}
        >
          <Coffee size={16} aria-hidden="true" />
          {t("needs.need.Stress")} {calm()}%
        </strong>
      </div>
      <Show when={needs.needs().Stress < 35}>
        <div class="bench-break">
          <small>{t("ops.tired")}</small>
          <Button size="sm" onClick={props.afterHours}>
            <ArrowRight size={16} aria-hidden="true" />
            {t("craft.recover")}
          </Button>
        </div>
      </Show>
      <Show when={district.engineer()}>
        <small class="market-direction">
          <Gavel size={15} aria-hidden="true" />
          {t("ops.auctionHint")}
        </small>
      </Show>
      <div class="hand-bench">
        <For each={goods}>
          {(g) => {
            const label = () => t(`resource.${g}`);
            const price = () => formatMoney(district.quoteTrade(g, 1, "sale").price);
            const sell = () => {
              const receipt = t("ops.soldDirect", { item: label(), price: price() });
              district.trade(g, 1, "sale");
              setCrafted(receipt);
            };
            return (
              <Show when={enabled(g)}>
                <div class="hand-item">
                  <b>
                    {label()} <span>{Number(stock()[g].toFixed(2))}</span>
                  </b>
                  <Show
                    when={Object.keys(recipes[g]).length}
                    fallback={
                      <small>
                        {t(g === Resource.Food ? "common.harvest" : "common.forest", {
                          amount: Math.floor(
                            inventory.circulation.state().plots[
                              g === Resource.Food ? Resource.Food : Resource.Commodities
                            ],
                          ),
                        })}
                      </small>
                    }
                  >
                    <div class="hand-inputs" aria-label={t("ops.recipe")}>
                      <Stock cargo={recipes[g]} />
                    </div>
                  </Show>
                  <div class="make-batch">
                    <Button size="sm" disabled={!canCraft(g)} onClick={() => make(g, 1)}>
                      {t(`economy.needs.make.${g}`)}
                    </Button>
                    <Button
                      size="sm"
                      disabled={!canCraft(g)}
                      onClick={() => make(g, 5)}
                      aria-label={t("ops.multiple", { item: label() })}
                    >
                      ×5
                    </Button>
                  </div>
                  <Show when={district.engineer()}>
                    <Button
                      class="cash-sale"
                      size="sm"
                      aria-label={t("ops.sellDirect", { item: label(), price: price() })}
                      disabled={stock()[g] < 1}
                      onClick={sell}
                    >
                      {t("city.sell", { count: 1, price: price() })}
                    </Button>
                  </Show>
                </div>
              </Show>
            );
          }}
        </For>
      </div>
    </div>
  );
}

function Supplies() {
  const { fabrication } = district;
  const [receipt, announce] = createSignal("");
  const describe = (effects: ReturnType<typeof fabrication.benefits>) =>
    effects
      .filter(({ amount }) => amount > 0)
      .map(({ need, amount }) => `+${amount} ${t(`needs.need.${need}`)}`)
      .join(" · ");
  return (
    <Show when={fabrication.supplies().length || receipt()}>
      <div class="home-supplies">
        <div class="article-title">
          <h2 id="household-supplies" tabIndex={-1}>
            {t("bench.home")}
          </h2>
          <output class="met">{receipt()}</output>
        </div>
        <div class="supply-shelf">
          <For each={fabrication.supplies()}>
            {(item) => {
              const lot = () => fabrication.lot(item);
              const effects = () => fabrication.benefits(item);
              const restorable = () => effects().some(({ need }) => needs.underflowedNeeds().includes(need));
              const use = () => {
                const restored = fabrication.use(item, needs);
                if (restored) announce(t("bench.used", { name: t(`bench.${item}`), amount: describe(restored) }));
              };
              return (
                <div class="supply-pack">
                  <div class="line flex-wrap">
                    <strong>
                      {t(`bench.${item}`)} ×{lot().units}
                    </strong>
                    <small>{t("bench.grade", { percent: lot().grade })}</small>
                  </div>
                  <span>{t("bench.restores", { amount: describe(effects()) })}</span>
                  <Button size="sm" disabled={!restorable()} onClick={use}>
                    <HeartHandshake size={16} aria-hidden="true" />
                    {t(`bench.use.${item}`)}
                  </Button>
                </div>
              );
            }}
          </For>
        </div>
      </div>
    </Show>
  );
}

export function Life(props: {
  sleep: () => void;
  rest: (timber: boolean) => void;
  pay: number;
  crafting: () => void;
  eat: () => void;
  heal: () => void;
}) {
  let room!: HTMLDivElement;
  const stock = inventory.resources;
  const noMeal = () =>
    stock().Food < 1 && !district.fabrication.supplies().some((i) => i === "bread" || i === "preserves");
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
  const effects = (n: Need) => {
    if (personal() && (n === Need.Food || n === Need.Stress)) return t(n === Need.Food ? "ops.meal" : "ops.relax");
    return t(`ops.effect.${n}`);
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
          {personal()
            ? t("ops.payBonus", { pay: Math.round(props.pay * 1.2), percent: props.pay })
            : t("ops.pay", { percent: props.pay })}
        </b>
      </div>
      <div class="night-counter">
        <For each={[Need.Food, Need.Health, Need.Sleep, Need.Stress]}>
          {(n) => {
            const Icon = breaks[n].icon;
            const score = createMemo(() => Math.floor(needs.needs()[n]));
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
                <small>
                  {effects(n)}
                  <Show when={n === Need.Food && noMeal()}>
                    <span class="block text-warning">
                      {t("ops.moreFood", { count: formatAmount(Math.ceil((1 - stock().Food) * 100) / 100) })}
                    </span>
                  </Show>
                </small>
                <Button size="sm" onClick={actions[n]} disabled={disabled[n]()} aria-keyshortcuts={breaks[n].key}>
                  {t(`ops.action.${n}`)} <kbd aria-hidden="true">{breaks[n].key}</kbd>
                </Button>
              </div>
            );
          }}
        </For>
        <Show when={noMeal()}>
          <div class="kitchen-shortfall">
            <small>{t("craft.meal")}</small>
            <Button size="sm" onClick={props.crafting}>
              <Sprout size={16} aria-hidden="true" />
              {t("craft.open")}
            </Button>
          </div>
        </Show>
        <div class="timber-treat">
          <small>{t(personal() ? "ops.fireBonus" : "ops.warmth")}</small>
          <Button size="sm" disabled={stock().Commodities < 1} onClick={() => props.rest(true)}>
            {t("ops.fire")}
          </Button>
        </div>
      </div>
      <Household />
      <Supplies />
      <Show when={personal()}>
        <Routines />
      </Show>
    </div>
  );
}
