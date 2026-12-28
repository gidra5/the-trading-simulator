import { ArrowRight, Check, Circle } from "lucide-solid";
import { createMemo, For, Show } from "solid-js";
import { t } from "../../i18n/game";
import { lunchOrderSize, ProgressionMetric as M, ProgressionNode as N, seedKitPrice } from "../../progression/data";
import { actor, economy } from "../../routes/game/state";
import { Button } from "../../ui-kit/Button";
import { skillTabs, type CareerJourney } from "./careerJourney";
import "./skill-requirements.css";

const { progression } = actor;
const { graph, scheduler, isComplete } = progression;
const title = (node: N) => t(`progression.node.title.${node}`);

export function milestones(node: N) {
  const { milestones } = graph[node];
  return (Object.keys(milestones) as M[]).map((metric) => {
    const target = milestones[metric]!;
    const kit = metric === M.SeedKits;
    const lunch = metric === M.LunchOrders;
    const exposure = metric === M.LeveragedTime;
    const scale = exposure ? 1000 : 1;
    const total = kit ? seedKitPrice : lunch ? lunchOrderSize : target / scale;
    const met = () => progression.metrics()[metric] >= target;
    // The second trade requires an explicit payment. Show the resources on
    // hand until the player pays, then retain the completed amount.
    const value = () => {
      if (met()) return total;
      const resources = actor.inventory.resources;
      const current = kit ? resources().Money : lunch ? resources().Food : progression.metrics()[metric] / scale;
      return Math.min(total, Math.floor(current));
    };
    const count = () => {
      if (exposure) return t("planner.exposure", { value: value(), total });
      if (kit || metric === M.Turnover || metric === M.Construction)
        return t("planner.dollars", { value: value(), total });
      return value() + "/" + total;
    };
    return { metric, value, total, count, met, payment: kit || lunch, task: () => t(`planner.task.${metric}`) };
  });
}

// Keep the list and the Exchange sidebar focused on what's still missing.
export function RequirementSummary(props: { node: N }) {
  const goals = milestones(props.node);
  const prior = graph[props.node].requirements;
  const missing = createMemo(() => prior.filter((id) => !isComplete(id)));
  const pending = createMemo(() => goals.filter((goal) => !goal.met()));
  return (
    <span class="requirement-summary">
      <Show when={missing().length}>
        <span class="missing-skills">{t("planner.learnFirst", { skills: missing().map(title).join(", ") })}</span>
      </Show>
      <For each={pending()}>
        {(goal) => (
          <span>
            {goal.task()} <b>{goal.count()}</b>
          </span>
        )}
      </For>
      <Show when={!pending().length && !missing().length}>
        <span>{t("progression.status.available")}</span>
      </Show>
    </span>
  );
}

type SelectSkill = (node: N) => void;

export function SkillLinks(props: { nodes: N[]; kind: "require" | "opens"; inspect: SelectSkill }) {
  return (
    <Show when={props.nodes.length}>
      <div class="skill-links">
        <small>{t(`planner.${props.kind}`)}</small>
        <For each={props.nodes}>
          {(id) => (
            <Button
              size="sm"
              variant="ghost"
              aria-description={t(`progression.status.${progression.getStatus(id)}`)}
              onClick={() => props.inspect(id)}
              classList={{ met: isComplete(id) }}
            >
              <Show when={isComplete(id)} fallback={<ArrowRight size={13} aria-hidden="true" />}>
                <Check size={13} aria-hidden="true" />
              </Show>
              {title(id)}
            </Button>
          )}
        </For>
      </div>
    </Show>
  );
}

// Both starting trades have a direct food sale. Use the player's first trade
// for that shortcut, even before the Goods tab opens.
const destinations: Record<M, N | null> = {
  Handwork: N.Handwork,
  FreightShifts: N.Handwork,
  Letters: N.Handwork,
  LibraryShifts: N.Handwork,
  SeedKits: N.Handwork,
  LunchOrders: N.Crafting,
  Crafts: N.Crafting,
  Timber: N.Crafting,
  Stone: N.Crafting,
  Iron: N.Crafting,
  Copper: N.Crafting,
  Tools: N.Smithing,
  Medicine: N.Apothecary,
  Meals: N.PersonalDevelopment,
  Walks: N.PersonalDevelopment,
  Readings: N.PersonalDevelopment,
  FoodSales: null,
  Sales: N.Wholesale,
  Turnover: N.Wholesale,
  Builds: N.Entrepreneur,
  Construction: N.Entrepreneur,
  Shipments: N.Entrepreneur,
  Studies: N.Science,
  Books: N.Science,
  Batches: N.Engineering,
  Assignments: N.Management,
  Banking: N.Investment,
  StockDeals: N.Investment,
  Council: N.Government,
  Trades: N.Trading,
  LeveragedTime: N.Trading,
};

export function LearningProgress(props: {
  journey: CareerJourney;
  branch: N.Handwork | N.Crafting | N.Engineering;
  onLearn: SelectSkill;
}) {
  const planned = () => scheduler.nodes()[0];
  const next = createMemo(() => {
    if (planned()) return planned();
    const branch = props.branch;
    const local = progression.frontier().filter((id) => graph[id].branch === branch);
    return (
      local.find((id) => progression.getStatus(id) === "available") ??
      local.find((id) => milestones(id).some((g) => destinations[g.metric] === branch && !g.met())) ??
      local[0]
    );
  });
  const goal = createMemo(() => {
    const node = next();
    if (!node) return;
    return milestones(node).find((g) => !g.met());
  });
  const ready = createMemo(() => {
    const node = next();
    return node && progression.getStatus(node) === "available" ? node : null;
  });
  const open = () => {
    const node = next();
    if (node) props.journey.openSkill(node);
    else props.journey.open("skills");
  };
  return (
    <Show when={progression.frontier().length}>
      <div class="practice-row">
        <Button class="practice-strip" onClick={open} variant="ghost">
          <Show
            when={goal()}
            fallback={
              <Show when={next()}>
                <strong>{t("progression.status.available")}</strong>
              </Show>
            }
          >
            {(g) => (
              <span class="shift-progress">
                <strong>
                  {g().task()} <span>{g().count()}</span>
                </strong>
                <progress data-metric={g().metric} aria-label={g().task()} max={g().total} value={g().value()} />
              </span>
            )}
          </Show>
          <span class="practice-plan">
            {next() ? title(next()!) : t("opening.plan")}
            <ArrowRight size={15} aria-hidden="true" />
          </span>
        </Button>
        <Show when={ready()}>
          {(node) => (
            <Button
              variant="primary"
              size="sm"
              attention="ready"
              aria-label={t("ops.enroll", { title: title(node()) })}
              onClick={() => props.onLearn(node())}
            >
              {t("city.learn")}
            </Button>
          )}
        </Show>
      </div>
    </Show>
  );
}

export function SkillRequirements(props: { node: N; agenda: boolean; inspect: SelectSkill; visit: SelectSkill }) {
  const { node, agenda } = props;
  const goals = milestones(node);
  const prior = graph[node].requirements;
  const apprenticeship = () => progression.origin() && goals.some((goal) => goal.payment && !goal.met());
  const path = createMemo(() => scheduler.path(node));
  const next = createMemo(() => {
    const first = path()[0];
    if (!first) return;
    if (first !== node) return { label: title(first), open: () => props.inspect(first) };
    const pending = goals.find((goal) => !goal.met());
    if (!pending || (apprenticeship() && economy.canApprentice())) return;
    const target = destinations[pending.metric] ?? progression.origin()!;
    const label =
      target === N.Engineering || target === N.Smithing || target === N.Apothecary
        ? t("craft.view.bench")
        : target === N.Science
          ? t("ops.track.school")
          : t(`tabs.${skillTabs[target]!}`);
    return { label, open: () => props.visit(target) };
  });
  return (
    <div class="skill-requirements">
      <Show when={!agenda}>
        <div class="requirement-heading">
          <strong>{t("planner.requirements")}</strong>
          <Show when={path().length > 1}>
            <small>{t("planner.pathLength", { count: path().length })}</small>
          </Show>
        </div>
        <SkillLinks nodes={prior} kind="require" inspect={props.inspect} />
      </Show>
      <For each={goals}>
        {(goal) => (
          <Show when={!agenda || !goal.met()}>
            <div class="course-goal" data-metric={goal.metric} classList={{ met: goal.met() }}>
              <Show when={goal.met()} fallback={<Circle size={14} aria-hidden="true" />}>
                <Check size={16} aria-hidden="true" />
              </Show>
              <span>{goal.task()}</span>
              <b>{goal.count()}</b>
            </div>
          </Show>
        )}
      </For>
      <Show when={apprenticeship()}>
        <Button
          class="apprentice"
          size="sm"
          variant="primary"
          disabled={!economy.canApprentice()}
          onClick={() => economy.apprentice()}
        >
          {node === N.Crafting
            ? t("planner.buyKit", { price: seedKitPrice })
            : t("planner.deliver", { food: lunchOrderSize })}
        </Button>
      </Show>
      <Show when={next()}>
        {(step) => (
          <div class="requirement-action">
            <small>{t("planner.nextStep")}</small>
            <Button
              class="next-step"
              size="sm"
              variant="ghost"
              aria-label={t("planner.step", { place: step().label })}
              onClick={() => step().open()}
            >
              {step().label} <ArrowRight size={15} aria-hidden="true" />
            </Button>
          </div>
        )}
      </Show>
    </div>
  );
}
