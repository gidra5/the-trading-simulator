import { online } from "../../partners/online";
import { ChallengeProgress } from "./ChallengeProgress";
import { LocalWorks } from "./Directory";
import {
  boroughs,
  completedLandmarks,
  levelOf,
  offsetOf,
  ordinances,
  wonders,
  wonderStages,
  type Wonder,
  type Borough,
  type Expansion,
} from "../../economy/metropolis";
import { lazy, Suspense, createMemo, createEffect, createSignal, on, For, Show } from "solid-js";
import { Dynamic } from "solid-js/web";
import {
  Trophy,
  Award,
  Landmark,
  CircleCheck,
  Newspaper,
  Truck,
  Zap,
  BriefcaseBusiness,
  Check,
  Mail,
  ChevronRight,
} from "lucide-solid";
import { charters, cycleMs, stages } from "../../economy/district";
import { ProgressionNode as N } from "../../progression/data";
import { t } from "../../i18n/game";
import { actor, district, time } from "../../routes/game/state";
import { Button } from "../../ui-kit/Button";
import { Hint } from "../../ui-kit/Hint";
import { CityLandmark } from "../../ui-kit/CityLandmark";
import { Select } from "../../ui-kit/Select";
import { HousingStatus, Stock } from "./EconomyBody";
import { formatMoney, signedPercent } from "./format";
import { landmarkReady } from "./attention";

const NeighborNote = lazy(() => import("./Neighbors").then(({ NeighborNote }) => ({ default: NeighborNote })));
const { state, has, canDispatch } = district;
const { resources } = actor.inventory;
const trained = actor.progression.isComplete;

const desks = ["freight", "works", "wire"] as const;
type Desk = (typeof desks)[number];
const deskIcons = { freight: Truck, works: Landmark, wire: Newspaper };
const stageIds = ["foundation", "tradingFloor", "skyline"] as const;

function Ordinances(props: { area: Borough }) {
  const active = () => state().metro.ordinances[props.area];
  const [preview, choose] = createSignal(active() ?? ordinances[0]);
  return (
    <section class="ordinances">
      <h2>
        <Award size={18} />
        {t("ordinance.title")}
      </h2>
      <div class="kicker reward">
        {t("ordinance.current", {
          borough: t(`borough.${props.area}`),
          policy: active() ? t(`ordinance.${active()!}`) : t("common.none"),
        })}
      </div>
      <div class="grid grid-cols-2 gap-2">
        <For each={ordinances}>
          {(policy) => (
            <Button
              size="sm"
              class="px-1"
              active={preview() === policy}
              aria-pressed={preview() === policy}
              onClick={() => choose(policy)}
            >
              {t(`ordinance.${policy}`)}
            </Button>
          )}
        </For>
      </div>
      <small>{t(`ordinance.${preview()}.detail`)}</small>
      <Show when={district.canLegislate(props.area)} fallback={<small>{t("ordinance.locked")}</small>}>
        <Show
          when={active() !== preview()}
          fallback={
            <Button size="sm" onClick={() => district.setOrdinance(props.area, null)}>
              {t("ordinance.clear")}
            </Button>
          }
        >
          <Button
            size="sm"
            variant="primary"
            disabled={resources().Money < district.ordinanceCost()}
            onClick={() => district.setOrdinance(props.area, preview())}
          >
            {district.ordinanceCost() === 0
              ? t("ordinance.enactFree")
              : t("ordinance.enact", { price: formatMoney(district.ordinanceCost()) })}
          </Button>
        </Show>
      </Show>
    </section>
  );
}

function Megaprojects() {
  const [project, select] = createSignal<Wonder>(wonders[0]);
  const level = (id: Wonder) => state().metro.wonders[id];
  const next = () => wonderStages[project()][level(project())];
  return (
    <section class="megaprojects">
      <h2>
        <Landmark size={18} />
        {t("wonder.title")}
      </h2>
      <Select
        aria-label={t("wonder.title")}
        value={project()}
        onChange={(e) => select(e.currentTarget.value as Wonder)}
        options={wonders.map((id) => ({
          value: id,
          label: t("wonder.progress", { name: t(`wonder.${id}`), stage: level(id) }),
        }))}
      />
      <For each={["first", "second"] as const}>
        {(stage, index) => (
          <div class="flex items-start gap-2">
            <b class={index() < level(project()) ? "met" : "text-text-secondary"}>
              {index() < level(project()) ? <CircleCheck size={16} /> : index() + 1}
            </b>
            <small>{t(`wonder.${project()}.${stage}`)}</small>
          </div>
        )}
      </For>
      <Show when={next()}>
        {(plan) => (
          <Show when={district.wondersUnlocked()} fallback={<small>{t("wonder.locked")}</small>}>
            <Stock cargo={plan().cargo} />
            <Button
              size="sm"
              variant="primary"
              disabled={!has(plan().cargo) || resources().Money < plan().cash}
              onClick={() => district.fundWonder(project())}
            >
              {t("wonder.fund", { stage: level(project()) + 1, price: formatMoney(plan().cash) })}
            </Button>
          </Show>
        )}
      </Show>
    </section>
  );
}

export function EconomySidebar(props: {
  full: boolean;
  onCity: () => void;
  onNeighbors: () => void;
  onWork: (() => void) | undefined;
  wage: number;
  onLegacy: () => void;
}) {
  const area = createMemo(() => state().metro.current);
  const expansion = () => (area() === "riverside" ? null : (area() as Expansion));
  const stage = () => stages[state().stage];
  const fair = () => state().league;
  const event = () => trained(N.Crisis) && state().civicEvent.active;
  const charter = () => trained(N.Charters) && district.permits() >= 2 && !state().charter;
  const cityAction = createMemo<{ desk: Desk; label: string; borough?: Borough } | undefined>(() => {
    if (props.full) return;
    const crisis = event();
    if (crisis) return { desk: "wire", label: t(`civic.${crisis}`) };
    if (charter()) return { desk: "freight", label: t("city.charter") };
    const borough = state().metro.open.find(landmarkReady);
    if (borough) return { desk: "works", label: t(`borough.landmark.${borough}`), borough };
  });
  const desksUnlocked = () => district.permits() >= 2 || !!event() || !!state().civicEvent.effect;
  const landmark = () => trained(expansion() ? N.CityPlanning : N.Charters);
  const fairs = () => trained(N.Fairs) && state().stage === stages.length;
  const works = () => landmark() || trained(N.Ordinances) || trained(N.Wonders) || fairs();
  const [selected, select] = createSignal<Desk>(expansion() ? "works" : "freight");
  const desk = () => (selected() === "works" && !works() ? "freight" : selected());
  let panel!: HTMLDivElement;
  const open = (next: Desk) => {
    select(next);
    panel.scrollIntoView({ block: "start" });
  };
  createEffect(
    on(
      area,
      () => {
        select("works");
        panel.parentElement!.scrollTop = 0;
      },
      { defer: true },
    ),
  );
  const [output, setOutput] = createSignal<number>();
  createEffect(
    on([area, createMemo(() => state().cycle)], ([borough, cycle], last, previous: number | undefined) => {
      const units = state().metro.production[borough];
      setOutput(last && last[0] === borough && last[1] + 1 === cycle ? units - previous! : undefined);
      return units;
    }),
  );
  const nextStep = createMemo<"build" | "first" | "second" | "charter" | "borough" | "tower" | "landmarks" | undefined>(
    () => {
      const city = state();
      if (district.builder() || completedLandmarks(city) === boroughs.length) return;
      if (!city.deliveries) return Object.keys(city.plots).length ? "first" : "build";
      if (city.deliveries === 1) return "second";
      if (!city.charter) return trained(N.Charters) ? "charter" : undefined;
      if (city.deliveries < 4 && trained(N.CityPlanning)) return "borough";
      if (city.stage < stages.length) return trained(N.Charters) ? "tower" : undefined;
      return trained(N.CityPlanning) ? "landmarks" : undefined;
    },
  );
  const firstStaff = createMemo(() => {
    const network = state().network;
    if (Object.values(network.shops).some((s) => s.shift === "vacant")) return "vacant";
    if (Object.values(network.shops).some((s) => s.shift === "commute")) return "commute";
    if (Object.keys(network.shops).length > 1) return trained(N.Rail) && trained(N.Clinics) ? "route" : undefined;
    return "choice";
  });
  const shipments = createMemo(() => state().contracts.filter(canDispatch).length);
  const canBuild = createMemo(() => landmarkReady(area()));
  const letters = () => trained(N.Neighbors) && !!state().neighbors.offer;
  const ready = () => district.depots() > 0 && Object.keys(state().routes).length > 0;
  const seconds = createMemo(() => Math.floor(time.time() / 1000));
  const until = (cycle: number) => Math.max(0, (cycle * cycleMs) / 1000 - seconds());
  const urgent = (due: number) => !!due && until(due) < 18;
  const manifests = createMemo(() =>
    props.full ? state().contracts : state().contracts.filter((c) => canDispatch(c) || urgent(c.due)),
  );
  const freight = () => props.full && (!desksUnlocked() || desk() === "freight");
  const bonus = () =>
    state().lastDispatch >= 0 && until(state().lastDispatch + 7) > 0 ? Math.min(state().streak, 4) * 10 : 0;
  return (
    <div
      class="city-side"
      classList={{ "city-side-compact": !props.full }}
      ref={panel}
      data-desk={props.full ? desk() : undefined}
    >
      <Show when={props.full && desksUnlocked()}>
        <div class="desk-tools">
          <div class="desk-switch" role="group" aria-label={t("desk.panel")}>
            <For each={desks.filter((id) => id !== "works" || works())}>
              {(id) => (
                <Button
                  size="sm"
                  variant="ghost"
                  aria-pressed={desk() === id}
                  data-desk-button={id}
                  aria-label={t(`desk.${id}`)}
                  onClick={() => open(id)}
                >
                  <Dynamic component={deskIcons[id]} size={17} aria-hidden="true" />
                  {t(`desk.${id}`)}
                  <Show when={id === "freight" && shipments()}>
                    <b title={t("desk.ready", { count: shipments() })}>{shipments()}</b>
                  </Show>
                  <Show when={id === "works" && canBuild()}>
                    <b title={t("desk.build")}>
                      <Check size={12} />
                    </b>
                  </Show>
                  <Show when={id === "wire" && (letters() || event())}>
                    <b title={t(event() ? "civic.title" : "neighbor.invite")}>
                      <Mail size={12} />
                    </b>
                  </Show>
                </Button>
              )}
            </For>
          </div>
          <Show when={fairs() && fair().deadline && desk() !== "works"}>
            <Button class="fair-link" variant="ghost" size="sm" onClick={() => open("works")}>
              <Trophy size={14} />
              {t("fair.title", { round: fair().round + 1 })}
              <span>{t("city.time", { seconds: until(fair().deadline) })}</span>
              <ChevronRight size={14} />
            </Button>
          </Show>
        </div>
      </Show>
      <ChallengeProgress />
      <Show when={cityAction()}>
        {(action) => (
          <section class="city-callout">
            <strong>{action().label}</strong>
            <Button
              size="sm"
              onClick={() => {
                const target = action().borough;
                if (target && target !== area()) district.center(offsetOf(target) + 276);
                select(action().desk);
                props.onCity();
              }}
            >
              {t("ops.visit", { place: t("tabs.economy") })}
              <ChevronRight size={15} aria-hidden="true" />
            </Button>
          </section>
        )}
      </Show>
      <Show when={freight() && charter()}>
        <section>
          <h2>
            <Award size={20} />
            {t("city.charter")}
          </h2>
          <For each={charters}>
            {(k) => (
              <Button class="specialty" onClick={() => district.choose(k)}>
                <b>{t(`city.${k}`)}</b>
                <small>{t(`city.perk.${k}`)}</small>
              </Button>
            )}
          </For>
        </section>
      </Show>
      <Show when={freight() || (!props.full && manifests().length)}>
        <section>
          <Show
            when={props.full}
            fallback={
              <h2>
                <Truck size={17} />
                {t("city.orders")}
              </h2>
            }
          >
            <h2 class="freight-title flex-wrap">
              <Truck size={19} />
              <Show when={!desksUnlocked()}>{t("city.orders")}</Show>
              <small>{t("city.delivered", { count: state().deliveries })}</small>
              <Hint label={t("city.orders")}>
                <Show when={nextStep()}>
                  {(step) => (
                    <p class="journey-step">
                      {t(`journey.step.${step()}`, {
                        deliveries: state().deliveries,
                        stage: state().stage,
                        landmarks: completedLandmarks(state()),
                      })}
                    </p>
                  )}
                </Show>
                <Show when={district.builder() && !Object.keys(state().plots).length}>
                  <p>{t("home.free")}</p>
                </Show>
                <Show when={!district.permits()}>
                  <Show when={!state().contracts.length}>
                    <p>{t("city.first")}</p>
                  </Show>
                  <p>{t(shipments() ? "city.firstReady" : state().contracts.length ? "city.wait" : "city.welcome")}</p>
                </Show>
                <Show when={state().campaign.mode === "classic" && state().deliveries === 1 && firstStaff()}>
                  {(tip) => <p>{t(`city.mentor.${tip()}`)}</p>}
                </Show>
                <p>{t("city.ordersHint")}</p>
              </Hint>
            </h2>
            <Show when={(state().deliveries > 1 || state().campaign.mode === "rush") && bonus()}>
              <div class="reward line">
                <Zap size={15} />
                {t("city.bonus", { bonus: bonus(), seconds: until(state().lastDispatch + 7) })}
              </div>
            </Show>
          </Show>
          <For each={manifests()}>
            {(c) => (
              <div class="manifest" classList={{ ready: canDispatch(c), urgent: urgent(c.due) }}>
                <strong title={t("city.reputation", { count: state().relationships[c.town] })}>
                  {t(`city.town.${c.town}`)}
                  <Show when={state().relationships[c.town]}>
                    <span class="trust-bonus">+{Math.min(10, state().relationships[c.town]) * 5}%</span>
                  </Show>
                </strong>
                <b class="reward">{formatMoney(Math.round(c.reward * (1 + bonus() / 100) * district.freightRate()))}</b>
                <Stock cargo={c.cargo} />
                <small>{c.due ? t("city.time", { seconds: until(c.due) }) : t("city.untimed")}</small>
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
      <Show when={props.full && desksUnlocked() && desk() === "works"}>
        <Show when={landmark()}>
          <header class="works-heading">
            <svg viewBox="-109 -253 218 301" aria-hidden="true">
              <CityLandmark borough={area()} stage={3} />
            </svg>
            <div>
              <div class="kicker">{t(`borough.${area()}`)}</div>
              <h2>{t(`borough.landmark.${area()}`)}</h2>
              <div class="works-level">
                <For each={[1, 2, 3]}>{(i) => <i classList={{ finished: levelOf(state(), area()) >= i }} />}</For>
                {levelOf(state(), area())}/3
              </div>
            </div>
          </header>
          <Show when={expansion()} keyed>
            {(b) => <LocalWorks area={b} output={output()} />}
          </Show>
          <Show when={!expansion()}>
            <section>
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
                    <Show when={trained(N.Honors) && !online.seat() && !district.builder()}>
                      <Button size="sm" onClick={props.onLegacy}>
                        {t("city.legacy", { price: formatMoney(50 * district.nextLegacy()) })}
                      </Button>
                    </Show>
                  </>
                }
              >
                {(s) => (
                  <>
                    <h2>
                      {t(`city.${stageIds[state().stage]}`)}
                      <Hint label={t("borough.landmark.riverside")}>
                        <p>{t("city.goalHint")}</p>
                        <Show when={trained(N.CityPlanning) && district.permits() >= 4}>
                          <p>{t("borough.hint")}</p>
                        </Show>
                      </Hint>
                    </h2>
                    <p classList={{ met: state().deliveries >= s().deliveries }}>
                      {state().deliveries}/{s().deliveries} {t("city.shipments")}
                    </p>
                    <Stock cargo={s().cargo} />
                    <Button disabled={!canBuild()} variant="primary" onClick={district.invest}>
                      {t("city.invest", { price: formatMoney(s().cash) })}
                    </Button>
                  </>
                )}
              </Show>
            </section>
          </Show>
        </Show>
        <Show when={trained(N.Ordinances) && area()} keyed>
          {(borough) => <Ordinances area={borough} />}
        </Show>
        <Show when={trained(N.Wonders)}>
          <Megaprojects />
        </Show>
        <Show when={fairs()}>
          <section>
            <div class="line">
              <h2>
                <Trophy size={18} />
                {t("fair.title", { round: fair().round + 1 })}
                <Hint label={t("fair.title", { round: fair().round + 1 })}>{t("fair.rules")}</Hint>
              </h2>
              <Show when={fair().deadline}>
                <b class="reward">{t("city.time", { seconds: until(fair().deadline) })}</b>
              </Show>
            </div>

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
        <Show when={district.housing(area())}>
          <section>
            <HousingStatus area={area()} />
          </section>
        </Show>
      </Show>
      <Show when={props.full && desksUnlocked() && desk() === "wire"}>
        <Show when={event()} keyed>
          {(kind) => (
            <section class="civic-event">
              <div class="kicker text-accent-primary">{t("civic.title")}</div>
              <h2>{t(`civic.${kind}`)}</h2>
              <For each={["a", "b"] as const}>
                {(choice) => (
                  <Button
                    class="specialty"
                    data-choice={choice}
                    disabled={!district.canAnswerEvent(choice)}
                    onClick={() => district.answerEvent(choice)}
                  >
                    <b>{t(`civic.${kind}.${choice}`)}</b>
                    <small>{t(`civic.${kind}.${choice}.detail`)}</small>
                  </Button>
                )}
              </For>
            </section>
          )}
        </Show>
        <Show when={state().civicEvent.effect}>
          {(effect) => (
            <section class="met">
              {t("civic.until", {
                title: t(`civic.${effect().kind}.${effect().choice}`),
                cycles: effect().until - state().cycle,
              })}
            </section>
          )}
        </Show>
        <Show when={trained(N.Neighbors)}>
          <Suspense>
            <NeighborNote onOpen={props.onNeighbors} />
          </Suspense>
        </Show>
        <section>
          <div class="kicker">
            <Newspaper size={16} />
            {t("city.day", { day: Math.floor(state().cycle / 96) + 1 })}
          </div>
          <h2>{t(`city.news.${district.event().name}`)}</h2>
          <div class="met">
            {t("city.premium", { item: t(`resource.${district.event().good}`), seconds: until(district.untilTide()) })}
          </div>
          <Show when={trained(N.Trading)}>
            <strong class="flex items-center gap-1">
              {t("city.sentiment", { value: signedPercent(state().sentiment) })}
              <Hint label={t("city.sentiment", { value: signedPercent(state().sentiment) })}>
                {t("city.influence")}
              </Hint>
            </strong>
          </Show>
        </section>
        <Show when={desksUnlocked() && state().ledger.length}>
          <section class="wire-log">
            <h2>{t("city.activity")}</h2>
            <For each={state().ledger.slice(0, 5)}>
              {(entry) => (
                <div class="line">
                  <small>#{entry.cycle}</small>
                  <span>{t(`city.ledger.${entry.kind}`)}</span>
                  <b classList={{ met: entry.amount > 0 }}>{formatMoney(entry.amount)}</b>
                </div>
              )}
            </For>
          </section>
        </Show>
      </Show>
      <Show when={trained(N.Handwork)}>
        <div class="work">
          <Button onClick={props.onWork} disabled={!props.onWork}>
            <BriefcaseBusiness size={17} />
            {t("city.shift", { amount: formatMoney(props.wage) })}
          </Button>
        </div>
      </Show>
    </div>
  );
}
