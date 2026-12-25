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
  BookOpen,
  Check,
} from "lucide-solid";
import { Dynamic } from "solid-js/web";
import { createMemo, createSignal, For, Show } from "solid-js";
import { goods, type Cargo } from "../../economy/district";
import { items, rawBatchCost, recipes, trades } from "../../economy/fabrication";
import { program, research } from "../../economy/knowledge";
import { workshopSkills } from "../../progression/actions";
import { ProgressionNode as N } from "../../progression/data";
import { actor, district, requireSkill } from "../../routes/game/state";
import { t } from "../../i18n/game";
import { Radio } from "../../ui-kit/Radio";
import { Panel } from "../../ui-kit/Panel";
import { Button } from "../../ui-kit/Button";
import { Collapse } from "../../ui-kit/Collapse";
import { Hint } from "../../ui-kit/Hint";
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
const options = () => trades.map((value) => ({ value, label: t(`bench.${value}`) }));
type Item = (typeof items)[number];
type Project = "order" | { item: Item; units: number };
const itemName = (item: Item) => t(`bench.${item}`);
const batchOf = (item: Item) => ({ item, units: f.lot(item).units + recipes[item].yield });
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
  choose: (project: Project | null) => void;
  make: (i: Item) => void;
  announce: (message: string) => void;
}) {
  const targets = (): ReturnType<typeof f.request> => {
    const p = props.project;
    return p === "order" ? f.request() : { [p.item]: p.units };
  };
  const plan = createMemo(() => f.plan(targets()));
  const next = () => plan().steps[0];
  const short = () =>
    goods
      .filter((g) => (recipes[next()].goods[g] ?? 0) > resources()[g])
      .map((g) => `${Math.ceil(recipes[next()].goods[g]! - resources()[g])} ${t(`resource.${g}`)}`)
      .join(", ");
  const subjects = createMemo(() =>
    Array.from(
      new Set(
        plan().steps.flatMap((i) => {
          const tech = recipes[i].tech;
          return tech ? program(tech, district.academy().tech) : [];
        }),
      ),
    ),
  );
  const enroll = () => district.planResearch(subjects()[0]);
  const deliver = () => {
    const receipt = t("bench.received", { name: customer(), amount: formatMoney(f.commission().pay) });
    f.deliver();
    props.announce(receipt);
  };
  const repeat = () => {
    if (props.project !== "order") props.choose(batchOf(props.project.item));
  };
  return (
    <Panel
      class="bench-plan"
      bodyClass="bench-recipe"
      title={props.project === "order" ? customer() : t("bench.project", { name: itemName(props.project.item) })}
      actions={
        <Button variant="ghost" size="sm" onClick={() => props.choose(null)}>
          {t("bench.close")}
        </Button>
      }
    >
      <div class="bench-inputs">
        <For each={items.filter((i) => targets()[i])}>
          {(i) => (
            <span classList={{ met: f.lot(i).units >= targets()[i]! }}>
              {itemName(i)}{" "}
              <b>
                {f.lot(i).units}/{targets()[i]}
              </b>
            </span>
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
                <Button size="sm" onClick={repeat}>
                  {t("bench.repeat")}
                </Button>
              </div>
            }
          >
            <Button size="sm" variant="primary" onClick={deliver}>
              {t("bench.deliver", { amount: formatMoney(f.commission().pay) })}
            </Button>
          </Show>
        }
      >
        <Show when={goods.some((g) => plan().cost[g])}>
          <div class="bench-inputs">
            <small>{t("bench.inputs")}</small>
            <GoodsCost cargo={plan().cost} />
          </div>
        </Show>
        <Show when={subjects()[0]}>
          {(tech) => (
            <div class="bench-row bench-study">
              <small>
                <BookOpen size={15} />
                {t("bench.research", {
                  list: subjects()
                    .map((k) => t(`school.tech.${k}`))
                    .join(" → "),
                })}
              </small>
              <Show when={district.science()} fallback={<small>{t("bench.studyGate")}</small>}>
                <Show
                  when={!district.academy().plan.length}
                  fallback={
                    <small>
                      {district.academy().plan.includes(tech())
                        ? t("bench.queued", { name: t(`school.tech.${tech()}`) })
                        : t("bench.hasPlan")}
                    </small>
                  }
                >
                  <Button size="sm" onClick={enroll}>
                    {t("bench.queue", { name: t(`school.tech.${tech()}`), amount: research[tech()].points })}
                  </Button>
                  <Hint label={t(`school.tech.${tech()}`)}>{t("bench.studyHelp")}</Hint>
                </Show>
              </Show>
            </div>
          )}
        </Show>
        <div class="bench-row">
          <Button size="sm" variant="primary" disabled={!f.possible(next())} onClick={() => props.make(next())}>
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
    </Panel>
  );
}
export function Fabrication() {
  const [trade, pick] = createSignal(f.bench().line ? recipes[f.bench().line!].trade : "bakery");
  const [project, select] = createSignal<Project | null>(null);
  const [receipt, announce] = createSignal("");
  let planSlot!: HTMLDivElement;
  const choose = (target: Project | null) => {
    select(target);
    if (target) {
      planSlot.focus({ preventScroll: true });
      planSlot.scrollIntoView({ block: "nearest" });
    }
  };
  const make = (i: Item) => {
    const skill = workshopSkills[recipes[i].trade];
    if (!trained(skill)) return requireSkill(skill);
    const grade = f.grade(i, false);
    f.craft(i);
    announce(t("bench.made", { name: itemName(i), count: recipes[i].yield, grade }));
  };
  const sell = (i: Item) => {
    announce(
      t("bench.sold", { name: itemName(i), count: f.lot(i).units, amount: formatMoney(f.price(i) * f.lot(i).units) }),
    );
    f.sell(i);
  };
  const tools = () => 2 * (f.bench().tools + 1);
  const available = () => items.filter((i) => recipes[i].trade === trade());
  const locked = () => available().filter((i) => !f.known(i));
  const orderButton = () =>
    !trained(N.Artisan) ? requireSkill(N.Artisan) : choose(project() === "order" ? null : "order");
  return (
    <div class="fabrication">
      <div class="article-title bench-row">
        <h2>
          <Dynamic component={icons[trade()]} size={20} />
          {t("bench.title")}
          <Hint label={t("bench.title")}>
            <p>{t("bench.hint")}</p>
            <p>{t("bench.personal")}</p>
          </Hint>
        </h2>
        <span>{t("bench.cash", { units: f.bench().sold, amount: formatMoney(f.bench().revenue) })}</span>
        <Button size="sm" active={project() === "order"} onClick={orderButton}>
          <ClipboardList size={16} />
          {t("bench.guild", { amount: formatMoney(f.commission().pay) })}
        </Button>
      </div>
      <Radio class="bench-trades" options={options()} value={trade()} onChange={pick} />
      <Show when={!trained(workshopSkills[trade()])}>
        <Button size="sm" onClick={() => requireSkill(workshopSkills[trade()])}>
          {t("opening.unlock", { title: t(`progression.node.title.${workshopSkills[trade()]}`) })}
        </Button>
      </Show>
      <div class="bench-summary">
        <div class="bench-row">
          <strong class="reward">{t(`bench.rank.${f.mastery(trade())}`)}</strong>
          <small>{t("bench.status", { count: f.batches(trade()), designs: f.designs(trade()) })}</small>
          <Hint label={t(`bench.${trade()}`)}>
            <p>{t(`bench.progress.${f.mastery(trade())}`)}</p>
            <Show when={!f.bench().specialty}>
              <p>{t("bench.practice")}</p>
            </Show>
            <Show when={f.bench().tools < 3}>
              <p>{t("bench.toolTip", { count: tools() })}</p>
            </Show>
          </Hint>
        </div>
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
      </div>
      <Show when={f.editions.hasBrand()}>
        <Editions prepare={(item, units) => choose({ item, units })} clearPlan={() => select(null)} />
      </Show>
      <div ref={planSlot} class="bench-slot" tabIndex={-1}>
        <Show when={project()}>
          {(target) => <ProjectPlan project={target()} choose={choose} make={make} announce={announce} />}
        </Show>
        <output class="met">{receipt()}</output>
      </div>
      <div class="bench-grid">
        <For each={available().filter(f.known)}>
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
                  <Show when={Object.keys(r.parts).length}>
                    <Button size="sm" variant="ghost" onClick={() => choose(batchOf(i))}>
                      {t("bench.plan")}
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
                  <Button size="sm" variant="primary" disabled={!f.possible(i)} onClick={() => make(i)}>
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
                <Show when={f.machine(i)}>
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
                            if (!trained(N.Tooling)) return requireSkill(N.Tooling);
                            f.install(machine());
                            announce(t("bench.fitted", { name }));
                          }}
                        >
                          <Wrench size={15} />
                          {t("bench.install")}
                        </Button>
                      </Show>
                    </div>
                  )}
                </Show>
                <Show when={f.canAutomate() || assigned()}>
                  <Button size="sm" active={assigned()} onClick={() => f.assign(i)}>
                    {t(assigned() ? "bench.off" : "bench.on")}
                  </Button>
                </Show>
                <Show when={lot().units}>
                  <div class="bench-row">
                    <Button size="sm" onClick={() => sell(i)}>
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
      <Show when={locked().length}>
        <Panel title={t("bench.locked", { count: locked().length })} bodyClass="bench-locked">
          <For each={locked()}>
            {(i) => (
              <div class="bench-row">
                <strong>{itemName(i)}</strong>
                <BatchMargin item={i} />
                <small>{t("bench.unlock", { name: t(`school.tech.${f.requiredTech(i)!}`) })}</small>
                <Button size="sm" onClick={() => choose(batchOf(i))}>
                  {t("bench.plan")}
                </Button>
              </div>
            )}
          </For>
        </Panel>
      </Show>
      <Show when={f.bench().installed.length}>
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
      <Panel
        title={t("bench.automatic")}
        actions={
          <Hint label={t("bench.automatic")}>
            {f.canAutomate() ? t("bench.autoHelp", { count: f.speed() }) : t("bench.machine")}
          </Hint>
        }
        bodyClass="bench-recipe"
      >
        <small>{t("bench.storage", { count: f.stockLimit() })}</small>
        <Show when={f.bench().line}>
          {(i) => (
            <div class="bench-row">
              <b>{t("bench.active", { product: itemName(i()), next: itemName(f.next(i())) })}</b>
              <Show when={!f.possible(f.next(i())) || !f.canAutomate() || f.full(i())}>
                <span class="text-warning">{t("bench.needs")}</span>
              </Show>
              <Button size="sm" onClick={() => f.assign(i())}>
                {t("bench.off")}
              </Button>
            </div>
          )}
        </Show>
      </Panel>
    </div>
  );
}
