import { subjectName } from "./subjectName";
import { skillStudies, hasSubject } from "../../economy/knowledge";
import { ArrowRight, Check, Circle } from "lucide-solid";
import { createMemo, For, Show } from "solid-js";
import { t } from "../../i18n/game";
import { lunchOrderSize, ProgressionNode as N, seedKitPrice } from "../../progression/data";
import { actor, district, economy } from "../../routes/game/state";
import { Button } from "../../ui-kit/Button";
import { subviewAttention } from "./attention";
import { skillTabs, type CareerJourney } from "./careerJourney";
import { milestones, nextMilestone } from "./skillMilestones";
import "./skill-requirements.css";

const { progression } = actor;
const { graph, scheduler, isComplete } = progression;
const title = (node: N) => t(`progression.node.title.${node}`);

// Keep the list and the Exchange sidebar focused on what's still missing.
export function RequirementSummary(props: { node: N }) {
  const goals = milestones(props.node);
  const knowledge = () => district.requirements({ tree: "skill", id: props.node });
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
      <For each={knowledge()}>{(input) => <span>{t("school.need", { name: subjectName(input) })}</span>}</For>
      <Show when={!pending().length && !missing().length && !knowledge().length}>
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

export function LearningProgress(props: {
  journey: CareerJourney;
  branch: N.Handwork | N.Crafting | N.Engineering;
  quiet: boolean;
  onLearn: SelectSkill;
}) {
  const planned = () => scheduler.nodes()[0];
  const next = createMemo(() => {
    if (planned()) return planned();
    const branch = props.branch;
    const local = progression.frontier().filter((id) => graph[id].branch === branch);
    return (
      local.find((id) => progression.getStatus(id) === "available") ??
      local.find((id) => milestones(id).some((g) => g.destination() === branch && !g.met())) ??
      local[0]
    );
  });
  const goal = createMemo(() => {
    const node = next();
    if (!node) return;
    return nextMilestone(node);
  });
  const ready = createMemo(() => {
    const node = next();
    return node && progression.getStatus(node) === "available" ? node : null;
  });
  const primary = () => !props.quiet;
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
                <strong>{ready() ? t("progression.status.available") : t("ops.track.school")}</strong>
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
          <Show when={next()}>
            {(node) => <small class="practice-why">{t(`progression.node.description.${node()}`)}</small>}
          </Show>
        </Button>
        <Show when={ready()}>
          {(node) => (
            <Button
              variant={primary() ? "primary" : "secondary"}
              size="sm"
              attention={primary() ? "ready" : undefined}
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

export function SkillRequirements(props: {
  node: N;
  agenda: boolean;
  quiet: boolean;
  inspect: SelectSkill;
  visit: SelectSkill;
}) {
  const { node, agenda } = props;
  const goals = milestones(node);
  const subject = { tree: "skill", id: node } as const;
  const input = skillStudies[node];
  const prior = graph[node].requirements;
  const apprenticeship = () => progression.origin() && goals.some((goal) => goal.payment && !goal.met());
  const paymentPrimary = () => !props.quiet && economy.canApprentice() && (agenda || !subviewAttention.licenses());
  const path = createMemo(() => scheduler.path(node));
  const next = createMemo(() => {
    const first = path()[0];
    if (!first) return;
    if (first !== node) return { label: title(first), open: () => props.inspect(first) };
    if (input && !district.access(input)) return { label: t("ops.track.school"), open: () => props.visit(N.Science) };
    const target = goals.find((goal) => !goal.met())?.destination();
    if (!target) return;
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
        <Show when={hasSubject(district.academy().references, subject)}>
          <small>{t("school.held")}</small>
        </Show>
        <Show when={hasSubject(district.academy().lessons, subject)}>
          <small>{t("school.lesson")}</small>
        </Show>
        <SkillLinks nodes={prior} kind="require" inspect={props.inspect} />
      </Show>
      <Show when={input}>
        {(required) => (
          <div class="course-goal" classList={{ met: district.access(required()) }}>
            <Show when={district.access(required())} fallback={<Circle size={14} />}>
              <Check size={16} />
            </Show>
            <span>
              {t("ops.track.school")} · {subjectName(required())}
            </span>
          </div>
        )}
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
          variant={paymentPrimary() ? "primary" : "secondary"}
          attention={paymentPrimary() ? "ready" : undefined}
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
