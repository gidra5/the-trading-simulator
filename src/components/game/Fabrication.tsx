import {
  Cog,
  FlaskConical,
  Wheat,
  Wrench,
  ArrowRight,
  Award,
  Scissors,
  Factory,
  Newspaper,
  ClipboardList,
  Minus,
  Plus,
  Check,
} from "lucide-solid";
import { Dynamic } from "solid-js/web";
import { createMemo, createSignal, For, Show, type JSX } from "solid-js";
import { goods, isRawGood, type Cargo } from "../../economy/district";
import { items, rawBatchCost, recipes, trades, type Item } from "../../economy/fabrication";
import { program } from "../../economy/knowledge";
import { canProduce, workshopSkills } from "../../progression/actions";
import {
  addBatch,
  batchCount,
  batchLimit,
  knownProduct,
  projectTargets,
  type createWorkshop,
  type Project,
} from "./workshop";
import { handSkills, ProgressionNode as N } from "../../progression/data";
import { actor, district } from "../../routes/game/state";
import { t } from "../../i18n/game";
import { Radio } from "../../ui-kit/Radio";
import { Panel } from "../../ui-kit/Panel";
import { Button } from "../../ui-kit/Button";
import { Collapse } from "../../ui-kit/Collapse";
import { Hint } from "../../ui-kit/Hint";
import { apprenticeStalled, editionReady } from "./attention";
import { Editions } from "./Editions";
import { formatMoney, signedPercent } from "./format";
import "./fabrication.css";
const trained = actor.progression.isComplete;
const { fabrication: f } = district;
const { resources } = actor.inventory;
const icons = {
  bakery: Wheat,
  laboratory: FlaskConical,
  mill: Scissors,
  foundry: Factory,
  printingHouse: Newspaper,
  railshop: Cog,
};
const stations = ["materials", ...trades] as const;
const options = () =>
  stations
    .filter((s) =>
      s === "materials"
        ? goods.some((g) => !isRawGood(g) && district.canUse(handSkills[g]))
        : district.canUse(workshopSkills[s]),
    )
    .map((value) => ({ value, label: t(`bench.${value}`) }));
const canOrder = () => trained(N.Artisan) && (Object.keys(f.request()) as Item[]).every(knownProduct);
const itemName = (item: Item) => t(`bench.${item}`);
const customer = () => t(`bench.customer.${f.commission().customer}`);

function BatchMargin(props: { item: Item }) {
  const raw = rawBatchCost(props.item);
  const gain = () => f.price(props.item) * recipes[props.item].yield - raw;
  return (
    <small class="bench-margin" classList={{ "text-warning": gain() < 0 }}>
      {t("bench.margin", {
        gain: (gain() > 0 ? "+" : "") + formatMoney(gain()),
        percent: signedPercent(gain() / raw),
      })}
    </small>
  );
}

function GoodsCost(props: { cargo: Cargo }) {
  return (
    <For each={goods.filter((g) => props.cargo[g])}>
      {(g) => (
        <span classList={{ met: resources()[g] >= props.cargo[g]! }}>
          {t(`resource.${g}`)}{" "}
          <b>
            {Math.floor(resources()[g])}/{props.cargo[g]}
          </b>
        </span>
      )}
    </For>
  );
}

function ProjectPlan(props: {
  project: Project;
  primary: boolean;
  choose: (project: Project | null) => void;
  make: (i: Item) => void;
  announce: (message: string) => void;
}) {
  const targets = createMemo(() => projectTargets(props.project));
  const products = createMemo(() => items.filter((i) => targets()[i]));
  const lines = () => (Array.isArray(props.project) ? props.project : []);
  const editable = () => trained(N.BatchPlanning) && lines().length > 0;
  const count = () => batchCount(lines());
  const plan = createMemo(() => f.plan(targets()));
  const next = () => plan().steps[0];
  const short = () =>
    goods
      .filter((g) => (recipes[next()].goods[g] ?? 0) > resources()[g])
      .map((g) => `${Math.ceil(recipes[next()].goods[g]! - resources()[g])} ${t(`resource.${g}`)}`)
      .join(", ");
  const deliver = () => {
    const completed = f.bench().missions.completed;
    const receipt = t("bench.received", { name: customer(), amount: formatMoney(f.commission().pay) });
    f.deliver();
    if (f.bench().missions.completed === completed) return;
    if (!canOrder()) props.choose(null);
    props.announce(receipt);
  };
  const remove = (item: Item) => {
    const remaining = lines()
      .map((line) => (line.item === item ? { ...line, batches: line.batches - 1 } : line))
      .filter((line) => line.batches);
    props.choose(remaining.length ? remaining : null);
  };
  const repeat = () => props.choose(lines().map((line) => ({ ...line, initial: f.lot(line.item).units })));
  const title = () => {
    if (props.project === "order") return customer();
    if (editable()) return t("bench.batchCount", { count: count(), max: batchLimit });
    return t("bench.project", { name: itemName(products()[0]) });
  };
  return (
    <Panel
      class="bench-plan"
      bodyClass="bench-recipe"
      title={title()}
      actions={
        <Button variant="ghost" size="sm" onClick={() => props.choose(null)}>
          {t("bench.close")}
        </Button>
      }
    >
      <div class="bench-inputs">
        <For each={products()}>
          {(i) => (
            <div class="bench-target" data-target={i}>
              <span classList={{ met: f.lot(i).units >= targets()[i]! }}>
                {itemName(i)}{" "}
                <b>
                  {f.lot(i).units}/{targets()[i]}
                </b>
              </span>
              <Show when={editable()}>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={t("bench.less", { name: itemName(i) })}
                  onClick={() => remove(i)}
                >
                  <Minus size={16} />
                </Button>
                <b>×{lines().find((line) => line.item === i)?.batches}</b>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={t("bench.more", { name: itemName(i) })}
                  disabled={count() >= batchLimit || targets()[i]! + recipes[i].yield > f.stockLimit()}
                  onClick={() => props.choose(addBatch(lines(), i))}
                >
                  <Plus size={16} />
                </Button>
              </Show>
            </div>
          )}
        </For>
        <Show when={props.project === "order"}>
          <strong class="reward">{formatMoney(f.commission().pay)}</strong>
          <small>{t("bench.finished", { count: f.bench().missions.completed })}</small>
        </Show>
      </div>
      <Show
        when={next()}
        fallback={
          <Show
            when={props.project === "order"}
            fallback={
              <div class="bench-row">
                <strong class="met">{t("bench.done")}</strong>
                <Show when={lines().length}>
                  <Button
                    size="sm"
                    disabled={lines().some(
                      ({ item, batches }) => f.lot(item).units + batches * recipes[item].yield > f.stockLimit(),
                    )}
                    onClick={repeat}
                  >
                    {t("bench.repeat")}
                  </Button>
                </Show>
              </div>
            }
          >
            <Button
              size="sm"
              variant={props.primary ? "primary" : "secondary"}
              disabled={actor.inventory.circulation.balance("wholesale") < f.commission().pay}
              onClick={deliver}
            >
              {t("bench.deliver", { amount: formatMoney(f.commission().pay) })}
            </Button>
          </Show>
        }
      >
        <Show when={trained(N.RecipePlanning)}>
          <Show when={goods.some((g) => plan().cost[g])}>
            <div class="bench-inputs">
              <small>{t("bench.inputs")}</small>
              <GoodsCost cargo={plan().cost} />
            </div>
          </Show>
          <div class="bench-row">
            <Button
              size="sm"
              variant={props.primary ? "primary" : "secondary"}
              disabled={!f.possible(next())}
              onClick={() => props.make(next())}
            >
              <ArrowRight size={14} />
              {t("bench.next", { name: itemName(next()) })}
            </Button>
            <b>{t("bench.steps", { count: plan().steps.length })}</b>
            <Show when={plan().steps.length > 1}>
              <small>{t("bench.after", { list: plan().steps.slice(1, 4).map(itemName).join(" → ") })}</small>
            </Show>
          </div>
          <Show when={f.full(next()) || short()}>
            <small class="text-warning">
              {f.full(next()) ? t("bench.full", { name: itemName(next()) }) : t("bench.short", { list: short() })}
            </small>
          </Show>
        </Show>
      </Show>
    </Panel>
  );
}

export function Fabrication(props: {
  workshop: ReturnType<typeof createWorkshop>;
  quiet: boolean;
  children: JSX.Element;
}) {
  const [selectedStation, pick] = props.workshop.station;
  const station = () => (options().some((option) => option.value === selectedStation()) ? selectedStation() : "bakery");
  const trade = () => {
    const selected = station();
    return selected === "materials" ? "bakery" : selected;
  };
  const [project, select] = props.workshop.project;
  const [launchReady, setLaunchReady] = createSignal(false);
  const lines = () => {
    const current = project();
    return trained(N.BatchPlanning) && Array.isArray(current) ? current : [];
  };
  const canAdd = (item: Item) => {
    const line = lines().find((l) => l.item === item);
    const target = line ? line.initial + line.batches * recipes[item].yield : f.lot(item).units;
    return batchCount(lines()) < batchLimit && target + recipes[item].yield <= f.stockLimit();
  };
  const [receipt, announce] = createSignal("");
  let planSlot!: HTMLDivElement;
  const choose = (target: Project | null) => {
    select(target);
    if (target) {
      queueMicrotask(() => {
        planSlot.focus({ preventScroll: true });
        planSlot.scrollIntoView({ block: "nearest" });
      });
    }
  };
  const make = (i: Item) => {
    const before = f.lot(i).units;
    const grade = f.grade(i, false);
    f.craft(i);
    const count = f.lot(i).units - before;
    if (count > 0) announce(t("bench.made", { name: itemName(i), count, grade }));
  };
  const sell = (i: Item) => {
    const units = f.lot(i).units;
    const amount = f.price(i) * units;
    f.sell(i, units);
    if (f.lot(i).units < units)
      announce(t("bench.sold", { name: itemName(i), count: units, amount: formatMoney(amount) }));
  };
  const tools = () => 2 * (f.bench().tools + 1);
  const specialty = createMemo(() =>
    items.filter((i) => recipes[i].trade === trade() && canProduce(i, district.canUse)),
  );
  const available = createMemo(() => specialty().filter(f.known));
  const projectActionable = () => {
    const current = project();
    if (!current) return false;
    const next = f.plan(projectTargets(current)).steps[0];
    if (next) return trained(N.RecipePlanning) && f.possible(next);
    return current === "order" && actor.inventory.circulation.balance("wholesale") >= f.commission().pay;
  };
  const primary = createMemo(() => {
    if (props.quiet) return;
    if (editionReady()) return "edition";
    if (projectActionable()) return "project";
    return launchReady() ? "edition" : "recipe";
  });
  const featured = createMemo(() => {
    if (primary() !== "recipe") return;
    const demand = f.demand();
    return available().includes(demand) && f.possible(demand) ? demand : available().find(f.possible);
  });
  const suggestion = () => {
    const item = specialty().find((i) => !f.known(i));
    if (item) return program(f.requiredTech(item)!, district.academy().tech)[0];
  };
  return (
    <div class="fabrication">
      <Radio class="bench-trades" options={options()} value={station()} onChange={pick} />
      <Show when={station() !== "materials"} fallback={props.children}>
        <div class="article-title bench-row">
          <h2>
            <Dynamic component={icons[trade()]} size={20} />
            {t(`bench.rank.${f.mastery(trade())}`)}
            <Hint label={t(`bench.${trade()}`)}>
              <Show when={suggestion()}>
                {(subject) => (
                  <p>
                    {district.engineer()
                      ? t("bench.discover", { name: t(`school.tech.${subject()}`) })
                      : t("bench.explore", { name: t("progression.node.title.Engineering") })}
                  </p>
                )}
              </Show>
              <Show when={trained(N.Wholesale)}>
                <p>{t("bench.marketHint", { goods: t("tabs.goods"), wholesale: t("hall.view.wholesale") })}</p>
              </Show>
              <p>{t("bench.status", { count: f.batches(trade()), designs: f.designs(trade()) })}</p>
              <p>{t(`bench.progress.${f.mastery(trade())}`)}</p>
              <Show when={trained(N.Artisan) && !f.bench().specialty}>
                <p>{t("bench.practice")}</p>
              </Show>
              <Show when={trained(N.Artisan) && f.bench().tools < 3}>
                <p>{t("bench.toolTip", { count: tools() })}</p>
              </Show>
              <p>{t("bench.storage", { count: f.stockLimit() })}</p>
              <p>{t("bench.personal")}</p>
              <Show when={trained(N.Apprentices)}>
                <p>{f.canAutomate() ? t("bench.autoHelp", { count: f.speed() }) : t("bench.machine")}</p>
              </Show>
            </Hint>
          </h2>
          <Show when={f.bench().sold}>
            <span>{t("bench.cash", { units: f.bench().sold, amount: formatMoney(f.bench().revenue) })}</span>
          </Show>
          <Show when={canOrder()}>
            <Button
              size="sm"
              active={project() === "order"}
              onClick={() => choose(project() === "order" ? null : "order")}
            >
              <ClipboardList size={16} />
              {t("bench.guild", { amount: formatMoney(f.commission().pay) })}
            </Button>
          </Show>
        </div>
        <Show when={trained(N.Artisan)}>
          <div class="bench-row">
            <b>{t("bench.level", { level: f.bench().tools })}</b>
            <Show when={f.bench().tools < 3}>
              <Button size="sm" disabled={resources().Tools < tools()} onClick={f.tune}>
                <Wrench size={15} />
                {t("bench.tools", { count: tools() })}
              </Button>
            </Show>
            <Show
              when={f.bench().specialty}
              fallback={
                <Show when={f.batches(trade()) >= 8}>
                  <Button size="sm" onClick={() => f.specialize(trade())}>
                    <Award size={16} />
                    {t("bench.master", { name: t(`bench.${trade()}`) })}
                  </Button>
                </Show>
              }
            >
              {(s) => <strong>{t("bench.chosen", { name: t(`bench.${s()}`) })}</strong>}
            </Show>
          </div>
        </Show>
        <Show when={trained(N.Editions) && f.editions.hasBrand()}>
          <Editions
            quiet={primary() !== "edition"}
            onLaunchReady={setLaunchReady}
            prepare={(item, units) => choose({ item, units })}
            clearPlan={() => {
              const active = project();
              if (active && active !== "order" && !Array.isArray(active)) select(null);
            }}
          />
        </Show>
        <div ref={planSlot} class="bench-slot" tabIndex={-1}>
          <Show when={project()}>
            {(target) => (
              <ProjectPlan
                project={target()}
                primary={primary() === "project"}
                choose={select}
                make={make}
                announce={announce}
              />
            )}
          </Show>
          <output class="met">{receipt()}</output>
        </div>
        <Show when={trained(N.Apprentices) && f.bench().line}>
          {(i) => (
            <div class="bench-row bench-equipment">
              <b>{t("bench.active", { product: itemName(i()), next: itemName(f.next(i())) })}</b>
              <Show when={apprenticeStalled(i())}>
                <span class="text-warning">{t("bench.needs")}</span>
              </Show>
              <Button size="sm" onClick={() => f.assign(i())}>
                {t("bench.off")}
              </Button>
            </div>
          )}
        </Show>
        <div class="bench-grid">
          <For each={available()}>
            {(i) => {
              const r = recipes[i];
              const lot = () => f.lot(i);
              const assigned = () => f.bench().line === i;
              const name = itemName(i);
              return (
                <Panel
                  class="bench-card"
                  bodyClass="bench-recipe"
                  title={t("bench.batch", { name, count: lot().units })}
                  actions={
                    <Show when={trained(N.RecipePlanning)}>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={!canAdd(i)}
                        onClick={() => choose(addBatch(lines(), i))}
                      >
                        {t(lines().length ? "bench.add" : "bench.plan")}
                      </Button>
                    </Show>
                  }
                >
                  <div class="bench-inputs">
                    <GoodsCost cargo={r.goods} />
                    <For each={items.filter((p) => r.parts[p])}>
                      {(p) => (
                        <span classList={{ met: f.lot(p).units >= r.parts[p]! }}>
                          {itemName(p)}{" "}
                          <b>
                            {f.lot(p).units}/{r.parts[p]}
                          </b>
                        </span>
                      )}
                    </For>
                  </div>
                  <div class="bench-row">
                    <Button
                      size="sm"
                      variant={featured() === i ? "primary" : "secondary"}
                      disabled={!f.possible(i)}
                      onClick={() => make(i)}
                    >
                      <ArrowRight size={14} />
                      {t("bench.craft", { units: r.yield })}
                    </Button>
                    <small>{t("bench.hand", { percent: f.grade(i, false) })}</small>
                  </div>
                  <Show when={f.full(i)}>
                    <small class="text-warning">{t("bench.full", { name })}</small>
                  </Show>
                  <div class="bench-row">
                    <span>{t("bench.rate", { price: formatMoney(f.price(i)) })}</span>
                    <Show when={f.demand() === i}>
                      <b class="reward">{t("bench.deal")}</b>
                    </Show>
                  </div>
                  <BatchMargin item={i} />
                  <Show when={f.provision(i)}>
                    {(supply) => (
                      <small>
                        {t("bench.housing", {
                          list: f
                            .benefits(supply())
                            .map(({ need, amount }) => `+${amount} ${t(`needs.need.${need}`)}`)
                            .join(" · "),
                        })}
                      </small>
                    )}
                  </Show>
                  <Show when={trained(N.Tooling) && f.machine(i)}>
                    {(machine) => (
                      <div class="bench-row bench-equipment">
                        <Hint label={name}>{t(`bench.effect.${machine()}`)}</Hint>
                        <Show
                          when={!f.installed(machine())}
                          fallback={
                            <b class="met">
                              <Check size={14} />
                              {t("bench.equipped")}
                            </b>
                          }
                        >
                          <Button
                            size="sm"
                            disabled={!lot().units}
                            onClick={() => {
                              const wasInstalled = f.installed(machine());
                              f.install(machine());
                              if (!wasInstalled && f.installed(machine())) announce(t("bench.fitted", { name }));
                            }}
                          >
                            <Wrench size={15} />
                            {t("bench.install")}
                          </Button>
                        </Show>
                      </div>
                    )}
                  </Show>
                  <Show when={trained(N.Apprentices) && (f.canAutomate() || assigned())}>
                    <Button size="sm" active={assigned()} onClick={() => f.assign(i)}>
                      {t(assigned() ? "bench.off" : "bench.on")}
                    </Button>
                  </Show>
                  <Show when={lot().units}>
                    <div class="bench-row">
                      <Button size="sm" disabled={!f.canSell(i, lot().units)} onClick={() => sell(i)}>
                        {t("bench.sell", { count: lot().units, price: formatMoney(f.price(i) * lot().units) })}
                      </Button>
                      <small>{t("bench.grade", { percent: lot().grade })}</small>
                    </div>
                  </Show>
                </Panel>
              );
            }}
          </For>
        </div>
        <Show when={trained(N.Tooling) && f.bench().installed.length}>
          <Collapse title={t("bench.upgrades", { count: f.bench().installed.length })}>
            <For each={f.bench().installed}>
              {(machine) => (
                <div class="bench-row">
                  <b>{itemName(machine)}</b>
                  <small>{t(`bench.effect.${machine}`)}</small>
                </div>
              )}
            </For>
          </Collapse>
        </Show>
      </Show>
    </div>
  );
}
