import { batch, createMemo, createSignal, For, onCleanup, onMount, Show } from "solid-js";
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
import { actor, district } from "../../routes/game/state";
import { goods, handRecipes as recipes, type Good } from "../../economy/district";
import { Stock } from "./EconomyBody";
import { Need } from "../../economy/needs";
import { Resource } from "../../economy/inventory";
import { masteryCost, tracks as specialties } from "../../economy/knowledge";
import { careerPaths, ProgressionMetric, ProgressionNode, type CareerPath } from "../../progression/data";
import { Button } from "../../ui-kit/Button";
import { CityBanner } from "../../ui-kit/CityBanner";
import { Radio } from "../../ui-kit/Radio";
import { ProgressionScheduleQueue } from "../ProgressionScheduleQueue";
import { Academy } from "./Academy";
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
function Course(props: { node: ProgressionNode; learn: Learn }) {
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
                    onClick={() => props.learn(node)}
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

const licenses = () => careerPaths.filter(progression.isComplete);
const pendingMastery = () => careerPaths.filter(district.canMaster);

function Specialties() {
  const [picked, inspect] = createSignal<CareerPath>();
  const current = () => picked() ?? pendingMastery()[0] ?? licenses()[0];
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
            <Show when={licenses().length > 1}>
              <div class="practice-picker">
                <For each={licenses()}>
                  {(key) => {
                    const Badge = symbols[key];
                    return (
                      <Button size="sm" aria-pressed={path === key} onClick={() => inspect(key)}>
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
                  const name = t(`mastery.${track}.${path}`);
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
                        {name}
                      </h3>
                      <p>{t(`mastery.effect.${track}.${path}`)}</p>
                      <Show when={unlocked()}>
                        <Button
                          size="sm"
                          disabled={points() < masteryCost}
                          onClick={() => {
                            inspect(path);
                            district.specialize(path, track);
                          }}
                        >
                          {t("mastery.enroll", { course: name, cost: masteryCost })}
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
function Skills(props: { learn: Learn }) {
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
      <Specialties />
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

function Licenses(props: { learn: Learn; visit: Learn }) {
  return (
    <div class="license-list">
      <For each={careerPaths}>
        {(node) => {
          const Icon = symbols[node];
          const cost = () => progression.price(node).Money!;
          const status = createMemo(() => progression.getStatus(node));
          const queued = () => scheduler.getNodeOrder(node);
          const shortfall = () => cost() - inventory.resources().Money;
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
                    <Button
                      size="sm"
                      disabled={status() !== "available"}
                      aria-label={t("ops.enroll", { title: title(node), price: formatMoney(cost()) })}
                      onClick={() => props.learn(node)}
                    >
                      {t("city.learn")} {formatMoney(cost())}
                    </Button>
                    <Show when={shortfall() > 0 || queued()}>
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
                              <ListEnd size={15} aria-hidden="true" />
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
                  </Show>
                </div>
              </div>
            </article>
          );
        }}
      </For>
    </div>
  );
}

export function Career(props: { onLearn: Learn }) {
  const hasSchool = () =>
    progression.isComplete(ProgressionNode.Science) ||
    district.offered().length > 0 ||
    district.academy().perks.length > 0 ||
    district.permits() >= 5;
  const [view, setView] = createSignal<"licenses" | "skills" | "school">("licenses");
  const school = () => hasSchool() && view() === "school";
  const choices = createMemo(() =>
    (["licenses", "skills", "school"] as const)
      .filter(
        (key) =>
          key === "licenses" ||
          (key === "skills" ? !!licenses().length || Object.values(tracksOpen()).some(Boolean) : hasSchool()),
      )
      .map((value) => ({ value, label: t(`ops.track.${value}`) })),
  );
  const visit: Learn = (node) => {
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
      <div class="course-picker">
        <Show when={choices().length > 1} fallback={<h2>{t("ops.track.licenses")}</h2>}>
          <Radio options={choices()} value={view()} onChange={setView} />
        </Show>
        <Show when={view() === "licenses" && pendingMastery().length}>
          <Button size="sm" onClick={() => setView("skills")}>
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
          onMoveNode={scheduler.move}
          onScheduleFirst={scheduler.scheduleFirst}
          onScheduleLast={scheduler.scheduleLast}
          onRemoveNode={scheduler.toggle}
        />
      </Show>
      <Show when={!school()} fallback={<Academy />}>
        <Show when={view() === "skills"} fallback={<Licenses learn={learn} visit={visit} />}>
          <Skills learn={learn} />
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
  const routine = {
    walk: {
      icon: Footprints,
      available: () => needs.needs().Food >= 8 && (needs.needs().Health <= 99 || needs.needs().Stress <= 99),
      run: () => {
        const before = needs.needs();
        needs.consumeNeed(Need.Food, 8);
        needs.fulfillNeed(Need.Health, 15);
        needs.fulfillNeed(Need.Stress, 15);
        announce(
          t("ops.after.walk", {
            health: Math.round(needs.needs().Health - before.Health),
            calm: Math.round(needs.needs().Stress - before.Stress),
          }),
        );
      },
    },
    read: {
      icon: BookOpen,
      available: () => needs.needs().Stress >= 8,
      run: () => {
        needs.consumeNeed(Need.Stress, 8);
        district.study(8);
        announce(t("ops.after.read"));
      },
    },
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
        <For each={["walk", "read"] as const}>
          {(id) => {
            const { icon: Icon, available, run } = routine[id];
            return (
              <Button
                aria-label={t(`ops.activity.${id}`)}
                aria-describedby={`routine-${id}`}
                disabled={needs.needs().Sleep < 4 || !available()}
                onClick={() =>
                  batch(() => {
                    needs.consumeNeed(Need.Sleep, 4);
                    run();
                  })
                }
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
export function Crafting(props: CraftingProps) {
  const [view, pick] = createSignal<"hand" | "bench">("hand");
  const workshop = () => district.fabrication.unlocked() && view() === "bench";
  const openSupplies = () => {
    props.afterHours();
    queueMicrotask(() => {
      const title = document.getElementById("household-supplies");
      title?.focus({ preventScroll: true });
      title?.scrollIntoView({ block: "start" });
    });
  };
  const choices = (["hand", "bench"] as const).map((value) => ({ value, label: t(`craft.view.${value}`) }));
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
          <Radio options={choices} value={view()} onChange={pick} />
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
