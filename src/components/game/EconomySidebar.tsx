import { railRush } from "../../economy/campaign";
import { LocalWorks } from "./Directory";
import { type Expansion } from "../../economy/metropolis";
import { NeighborNote } from "./Neighbors";
import { batch, createMemo, For, Show } from "solid-js";
import { Trophy, Award, Building2, CircleCheck, Newspaper, Truck, Flag, Zap, BriefcaseBusiness } from "lucide-solid";
import { charters, cycleMs, stages, type Charter } from "../../economy/district";
import { Resource } from "../../economy/inventory";
import { ProgressionNode } from "../../progression/data";
import { t } from "../../i18n/game";
import { actor, district, time } from "../../routes/game/state";
import { Button } from "../../ui-kit/Button";
import { Stock } from "./EconomyBody";
import { formatMoney, signedPercent } from "./format";

const { state, has, canDispatch } = district;
const { resources } = actor.inventory;
const stageIds = ["foundation", "tradingFloor", "skyline"] as const;
const specialize = (charter: Charter) =>
  batch(() => {
    if (state().charter) return;
    district.choose(charter);
    if (charter === "broker" && !actor.progression.isComplete(ProgressionNode.Trading)) {
      actor.inventory.addResource(Resource.Money, actor.progression.graph.Trading.prices.Money!);
      actor.progression.advanceFrontier(ProgressionNode.Trading);
    }
  });

export function EconomySidebar(props: {
  onNeighbors: () => void;
  onWork: () => void;
  wage: number;
  onLegacy: () => void;
}) {
  const area = () => state().metro.current;
  const expansion = () => (area() === "riverside" ? null : (area() as Expansion));
  const stage = () => stages[state().stage];
  const fair = () => state().league;
  const ready = () => district.depots() > 0 && Object.keys(state().routes).length > 0;
  const seconds = createMemo(() => Math.floor(time.time() / 1000));
  const until = (cycle: number) => Math.max(0, (cycle * cycleMs) / 1000 - seconds());
  const bonus = () =>
    state().lastDispatch >= 0 && until(state().lastDispatch + 7) > 0 ? Math.min(state().streak, 4) * 10 : 0;
  return (
    <div class="city-side">
      <Show when={state().campaign.mode === "rush"}>
        <section>
          <div class="kicker">
            <Flag size={15} />
            {t("home.mode.rush")}
          </div>
          <b>
            {state().campaign.finish
              ? t("home.rushWon", { cycles: state().campaign.finish })
              : state().cycle > railRush.cycles
                ? t("home.rushLost")
                : t("home.rush", { sent: state().deliveries, cycles: railRush.cycles - state().cycle })}
          </b>
        </section>
      </Show>
      <Show when={district.builder() && !state().plots.some(Boolean)}>
        <section class="intro">
          <h2>{t("home.mode.builder")}</h2>
          <p>{t("home.free")}</p>
        </section>
      </Show>
      <Show when={expansion()} keyed>
        {(b) => <LocalWorks area={b} />}
      </Show>
      <Show when={district.housing(area())}>
        <section>
          <strong>
            {t("borough.tenants", { count: state().metro.population[area()], capacity: district.housing(area()) })}
          </strong>
          <small>
            {t("borough.homes", {
              count: state().metro.population[area()],
              amount: Math.ceil(
                Math.min(district.housing(area()), state().metro.population[area()] + district.arrivals()) / 8,
              ),
              cycles: 4 - (state().cycle % 4),
            })}
          </small>
        </section>
      </Show>
      <Show when={state().stage === stages.length && (fair().deadline || !expansion())}>
        <section>
          <div class="line">
            <h2>
              <Trophy size={18} />
              {t("fair.title", { round: fair().round + 1 })}
            </h2>
            <Show when={fair().deadline}>
              <b class="reward">{t("city.time", { seconds: until(fair().deadline) })}</b>
            </Show>
          </div>
          <Show when={!fair().deadline}>
            <p>{t("fair.rules")}</p>
          </Show>
          <For each={["delivered", "produced", "exports"] as const}>
            {(key) => (
              <div class="line" classList={{ met: !!fair().deadline && fair()[key] >= district.fairTargets()[key] }}>
                <span>{t(`fair.${key}`)}</span>
                <strong>
                  {fair().deadline ? fair()[key] + " / " : ""}
                  {district.fairTargets()[key]}
                </strong>
              </div>
            )}
          </For>
          <Show when={!fair().deadline}>
            <Show when={!ready()}>
              <small>{t("fair.depot")}</small>
            </Show>
            <Button disabled={!ready()} onClick={district.startFair}>
              {t("fair.join")}
            </Button>
          </Show>
          <small>{t("fair.record", { wins: fair().round, losses: fair().misses })}</small>
        </section>
      </Show>
      <Show when={state().deliveries === 0 && !district.builder()}>
        <section class="intro">
          <div class="kicker">
            <Flag size={15} />
            {t("city.start")}
          </div>
          <h1>{t("city.intro")}</h1>
          <p>{t(state().contracts.length ? "city.wait" : "city.welcome")}</p>
        </section>
      </Show>
      <Show when={district.permits() >= 2 && !state().charter}>
        <section>
          <h2>
            <Award size={20} />
            {t("city.charter")}
          </h2>
          <p>{t("city.choice")}</p>
          <For each={charters}>
            {(k) => (
              <Button class="specialty" onClick={() => specialize(k)}>
                <b>{t(`city.${k}`)}</b>
                <small>{t(`city.perk.${k}`)}</small>
              </Button>
            )}
          </For>
        </section>
      </Show>
      <Show
        when={state().contracts.length}
        fallback={
          <section>
            <h2>
              <Truck size={20} />
              {t("city.orders")}
            </h2>
            <div class="manifest">
              <strong>{t("city.town.orchard")}</strong>
              <b class="reward">{formatMoney(55)}</b>
              <p>{t("city.first")}</p>
            </div>
          </section>
        }
      >
        <section>
          <div class="line">
            <h2>
              <Truck size={19} />
              {t("city.orders")}
            </h2>
            <small>{t("city.delivered", { count: state().deliveries })}</small>
          </div>
          <Show
            when={bonus()}
            fallback={
              <Show when={state().deliveries > 0}>
                <p>{t("city.ordersHint")}</p>
              </Show>
            }
          >
            <div class="reward line">
              <Zap size={15} />
              {t("city.bonus", { bonus: bonus(), seconds: until(state().lastDispatch + 7) })}
            </div>
          </Show>
          <For each={state().contracts}>
            {(c) => (
              <div class="manifest" classList={{ ready: canDispatch(c) }}>
                <strong title={t("city.reputation", { count: state().relationships[c.town] })}>
                  {t(`city.town.${c.town}`)}
                </strong>
                <b class="reward">{formatMoney(Math.round(c.reward * (1 + bonus() / 100) * district.freightRate()))}</b>
                <Stock cargo={c.cargo} />
                <small classList={{ "text-warning": !!c.due && until(c.due) < 18 }}>
                  {c.due ? t("city.time", { seconds: until(c.due) }) : t("city.untimed")}
                </small>
                <Button
                  size="sm"
                  disabled={!canDispatch(c)}
                  variant={canDispatch(c) ? "primary" : "secondary"}
                  onClick={() => district.dispatch(c)}
                >
                  {until(state().trucks[c.town])
                    ? t("city.returning", { seconds: until(state().trucks[c.town]) })
                    : t("city.ship")}
                </Button>
              </div>
            )}
          </For>
        </section>
      </Show>
      <Show when={state().deliveries >= 3}>
        <NeighborNote onOpen={props.onNeighbors} />
      </Show>
      <Show when={state().deliveries >= 2 && !expansion()}>
        <section>
          <div class="kicker">
            <Building2 size={16} />
            {t("city.project")} · {state().stage}/3
          </div>
          <Show
            when={stage()}
            fallback={
              <>
                <h2>
                  <CircleCheck size={18} />
                  {t("city.won")}
                </h2>
                <p>
                  {t("city.stats", {
                    shipments: state().deliveries,
                    units: state().produced,
                    revenue: formatMoney(state().earned),
                  })}
                </p>
                <Show when={!district.builder()}>
                  <Button size="sm" onClick={props.onLegacy}>
                    {t("city.legacy", { price: formatMoney(50 * district.nextLegacy()) })}
                  </Button>
                </Show>
              </>
            }
          >
            {(s) => (
              <>
                <h2>{t("city.goal")}</h2>
                <p>
                  {t(`city.${stageIds[state().stage]}`)} · {state().deliveries}/{s().deliveries} {t("city.shipments")}
                </p>
                <Stock cargo={s().cargo} />
                <Button
                  disabled={state().deliveries < s().deliveries || !has(s().cargo) || resources().Money < s().cash}
                  onClick={district.invest}
                >
                  {t("city.invest", { price: formatMoney(s().cash) })}
                </Button>
                <small>{t("city.goalHint")}</small>
                <Show when={district.permits() >= 4}>
                  <small>{t("borough.hint")}</small>
                </Show>
              </>
            )}
          </Show>
        </section>
      </Show>
      <section>
        <div class="kicker">
          <Newspaper size={16} />
          {t("city.board")}
        </div>
        <h2>{t(`city.news.${district.event().name}`)}</h2>
        <div class="met">
          {t("city.premium", { item: t(`resource.${district.event().good}`), seconds: until(district.untilTide()) })}
        </div>
        <Show when={actor.progression.isComplete(ProgressionNode.Trading)}>
          <strong>{t("city.sentiment", { value: signedPercent(state().sentiment) })}</strong>
          <small>{t("city.influence")}</small>
        </Show>
        <Show when={!state().deliveries}>
          <small>{t("city.tip")}</small>
        </Show>
      </section>
      <div class="work">
        <Button onClick={props.onWork}>
          <BriefcaseBusiness size={17} />
          {t("city.shift", { amount: formatMoney(props.wage) })}
        </Button>
      </div>
    </div>
  );
}
