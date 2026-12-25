import { ArrowRight, Check, Circle } from "lucide-solid";
import { createMemo, For, Show } from "solid-js";
import { t } from "../../i18n/game";
import { practiceCredit, practiceGoal, ProgressionMetric as M, ProgressionNode as N } from "../../progression/data";
import { actor } from "../../routes/game/state";
import { Button } from "../../ui-kit/Button";
import { Hint } from "../../ui-kit/Hint";
import { skillTabs } from "./careerJourney";
import "./skill-requirements.css";

const { progression } = actor;
const { graph, scheduler, isComplete } = progression;
const title = (node: N) => t(`progression.node.title.${node}`);
const activities = Object.values(M).filter((metric) => practiceCredit[metric] > 0);

export function PointHelp() {
  return (
    <Hint label={t("planner.points")}>
      <p>{t("planner.intro", { goal: practiceGoal })}</p>
      <dl class="practice-values">
        <For each={activities}>
          {(metric) => (
            <>
              <dt>{t(`planner.credit.${metric}`)}</dt>
              <dd>+{practiceCredit[metric]}</dd>
            </>
          )}
        </For>
      </dl>
      <p>{t("planner.hint")}</p>
    </Hint>
  );
}

function requirements(node: N) {
  const { milestones, points, requirements } = graph[node];
  const goals = (Object.keys(milestones) as M[]).map((metric) => {
    const exposure = metric === M.LeveragedTime;
    const scale = exposure ? 1000 : 1;
    const total = milestones[metric]! / scale;
    const value = createMemo(() => Math.min(total, Math.floor(progression.metrics()[metric] / scale)));
    return {
      metric,
      met: () => value() === total,
      task: () => t(`planner.task.${metric}`),
      count: () => (exposure ? t("planner.exposure", { value: value(), total }) : value() + "/" + total),
    };
  });
  const funded = () => progression.points() >= points;
  const balance = () => Math.min(progression.points(), points) + "/" + t("planner.cost", { value: points });
  const practice = () => t("planner.needPractice", { count: practiceGoal - progression.practice() });
  return { goals, funded, balance, practice, requirements };
}

// Keep the list and the Exchange sidebar focused on what's still missing.
export function RequirementSummary(props: { node: N }) {
  const { goals, funded, balance, practice, requirements: prior } = requirements(props.node);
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
        <span>{funded() ? t("progression.status.available") : practice()}</span>
      </Show>
      <Show when={!funded()}>
        <b>{balance()}</b>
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

// Follow the same destinations as visiting a learned skill. General activity
// and practice can always be earned through the founder's starting trade.
const destinations: Record<M, N | null> = {
  Handwork: N.Handwork,
  Crafts: N.Crafting,
  Actions: null,
  Sales: N.Wholesale,
  Builds: N.Entrepreneur,
  Shipments: N.Entrepreneur,
  Studies: N.Science,
  Batches: N.Engineering,
  Assignments: N.Management,
  Banking: N.Investment,
  Council: N.Government,
  Trades: N.Trading,
  LeveragedTime: N.Trading,
};

export function SkillRequirements(props: { node: N; agenda: boolean; inspect: SelectSkill; visit: SelectSkill }) {
  const { node, agenda } = props;
  const { goals, funded, balance, practice, requirements: prior } = requirements(node);
  const path = createMemo(() => scheduler.path(node));
  const pathCost = () => path().reduce((sum, id) => sum + graph[id].points, 0);
  const next = createMemo(() => {
    const first = path()[0];
    if (!first) return;
    if (first !== node) return { label: title(first), open: () => props.inspect(first) };
    const pending = goals.find((goal) => !goal.met());
    if (!pending && funded()) return;
    const target = (pending && destinations[pending.metric]) ?? progression.origin()!;
    const label =
      target === N.Engineering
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
            <small>{t("planner.pathCost", { count: pathCost() })}</small>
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
      <Show when={!agenda || !funded()}>
        <div class="point-goal" classList={{ met: funded() }}>
          <Show when={funded()} fallback={<Circle size={14} aria-hidden="true" />}>
            <Check size={16} aria-hidden="true" />
          </Show>
          <span>
            <Show when={!agenda}>{t("planner.pointGoal")}</Show>
            <Show when={!funded()}>
              <span class="practice-needed">{practice()}</span>
            </Show>
          </span>
          <b>{balance()}</b>
          <Show when={!agenda && !funded()}>
            <PointHelp />
          </Show>
        </div>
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
