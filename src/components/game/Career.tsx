import { batch, createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show } from "solid-js";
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
  ChevronDown,
  Coffee,
  Hammer,
  HeartPulse,
  ListEnd,
  LockKeyhole,
  Moon,
  Network,
  X,
} from "lucide-solid";
import { t } from "../../i18n/game";
import { actor, district, economy } from "../../routes/game/state";
import { goods, handRecipes as recipes, isRawGood, type Good } from "../../economy/district";
import { Stock } from "./EconomyBody";
import { routines } from "../../economy/routine";
import { Need } from "../../economy/needs";
import { Resource } from "../../economy/inventory";
import { masteryCost, tracks as specialties } from "../../economy/knowledge";
import { careerPaths, handSkills, ProgressionNode } from "../../progression/data";
import { AttentionPip } from "../../ui-kit/AttentionPip";
import { Button } from "../../ui-kit/Button";
import { Hint } from "../../ui-kit/Hint";
import { ProgressionGraph, type GraphNode } from "../../ui-kit/ProgressionGraph";
import { Select } from "../../ui-kit/Select";
import { TextInput } from "../../ui-kit/TextInput";
import { Radio } from "../../ui-kit/Radio";
import { ProgressionScheduleQueue } from "../ProgressionScheduleQueue";
import { milestones } from "./skillMilestones";
import { RequirementSummary, SkillLinks, SkillRequirements } from "./SkillRequirements";
import { Academy } from "./Academy";
import { readyMastery, readySkills, scholarshipOffered, subviewAttention } from "./attention";
import { BuildLedger } from "./BuildLedger";
import type { CareerJourney } from "./careerJourney";
import { Household } from "./Household";
import { Fabrication } from "./Fabrication";
import type { createWorkshop } from "./workshop";
import { formatAmount, formatMoney } from "./format";
import "./operations.css";
import "./career.css";

const { progression, inventory, needs } = actor;
const { scheduler, graph } = progression;
const { Handwork, Crafting: Craft, Trading } = ProgressionNode;
const symbols = {
  Entrepreneur: Building2,
  Government: Gavel,
  Management: UsersRound,
  Investment: Landmark,
  Engineering: Cog,
  Science: FlaskConical,
  PersonalDevelopment: Sprout,
  Handwork: BriefcaseBusiness,
  Crafting: Hammer,
  Trading: ChartNoAxesCombined,
};
const title = (node: ProgressionNode) => t(`progression.node.title.${node}`);
const description = (node: ProgressionNode) => t(`progression.node.description.${node}`);
const nodes = Object.values(ProgressionNode);
const branches = [...new Set(nodes.map((key) => graph[key].branch))];
type Branch = (typeof branches)[number];
const members = (branch: Branch) => nodes.filter((node) => graph[node].branch === branch);

type Learn = (node: ProgressionNode) => void;

function Queue(props: { quiet: boolean; inspect: Learn; visit: Learn }) {
  const [expanded, setExpanded] = createSignal(false);
  return (
    <Show when={scheduler.nodes()[0]}>
      {(first) => (
        <div class="training-agenda">
          <div class="agenda-next">
            <small>{t("planner.first")}</small>
            <Button class="agenda-title" variant="ghost" size="sm" onClick={() => props.inspect(first())}>
              {title(first())} <ArrowRight size={15} aria-hidden="true" />
            </Button>
            <Show keyed when={first()}>
              {(id) => (
                <SkillRequirements
                  node={id}
                  agenda={true}
                  quiet={props.quiet}
                  inspect={props.inspect}
                  visit={props.visit}
                />
              )}
            </Show>
          </div>
          <Button size="sm" class="agenda-toggle" aria-expanded={expanded()} onClick={() => setExpanded(!expanded())}>
            <ListEnd size={17} aria-hidden="true" />
            {t("planner.queue", { count: scheduler.nodes().length })}
            <ChevronDown size={16} aria-hidden="true" />
          </Button>
          <Show when={expanded()}>
            <ProgressionScheduleQueue
              nodes={scheduler.nodes()}
              onInspect={props.inspect}
              onReorder={scheduler.reorder}
              onMoveNode={scheduler.move}
              onScheduleFirst={scheduler.scheduleFirst}
              onScheduleLast={scheduler.scheduleLast}
              onRemoveNode={scheduler.toggle}
            />
          </Show>
        </div>
      )}
    </Show>
  );
}

const queuedApprentice = () =>
  economy.canApprentice() && (scheduler.nodes()[0] === Handwork || scheduler.nodes()[0] === Craft);

function Purchase(props: { node: ProgressionNode; learn: Learn; details: boolean; quiet: boolean }) {
  const node = props.node;
  const available = () => progression.getStatus(node) === "available";
  const primary = () => available() && !props.quiet;
  const queued = () => scheduler.getNodeOrder(node);
  const count = createMemo(() => scheduler.additions(node));
  return (
    <>
      <Show when={props.details || available()}>
        <Button
          size="sm"
          variant={primary() ? "primary" : "secondary"}
          attention={primary() ? "ready" : undefined}
          disabled={!available()}
          aria-label={t("ops.enroll", { title: title(node) })}
          onClick={() => props.learn(node)}
        >
          {t("city.learn")}
        </Button>
      </Show>
      <Button
        size="sm"
        variant="ghost"
        aria-pressed={!!queued()}
        aria-description={queued() ? t("ops.queued", { n: queued()! }) : t("planner.add", { count: count() })}
        aria-label={
          queued() ? t("planner.remove", { title: title(node) }) : t("ops.planLicense", { title: title(node) })
        }
        onClick={() => scheduler.toggle(node)}
      >
        <Show
          when={queued()}
          fallback={
            <>
              <ListEnd size={16} aria-hidden="true" />
              {count() > 1 ? t("planner.add", { count: count() }) : t("ops.queue")}
            </>
          }
        >
          <X size={14} aria-hidden="true" />#{queued()}
        </Show>
      </Button>
    </>
  );
}

const hasMentoring = () => progression.isComplete(ProgressionNode.Mentoring);

function Specialties(props: { journey: CareerJourney }) {
  const { focus, licenses, pick } = props.journey;
  const ready = createMemo(readyMastery);
  const points = () => district.academy().points;
  return (
    <Show keyed when={focus()}>
      {(path) => {
        const chosen = () => district.academy().mastery[path];
        const unlocked = () => district.canMaster(path);
        const Icon = symbols[path];
        return (
          <div class="practice">
            <div class="article-title">
              <h2>
                {t("mastery.title")} <Hint label={t("mastery.title")}>{t("mastery.guide")}</Hint>
              </h2>
              <small>{t("mastery.progress", { points: points(), cost: masteryCost })}</small>
            </div>
            <Show when={unlocked() && points() < masteryCost}>
              <progress max={masteryCost} value={points()} aria-label={t("mastery.title")} />
            </Show>
            <Show when={licenses().length > 1}>
              <div class="practice-picker">
                <For each={licenses()}>
                  {(key) => {
                    const Badge = symbols[key];
                    return (
                      <Button
                        size="sm"
                        aria-pressed={path === key}
                        aria-description={ready().includes(key) ? t("mastery.ready", { count: 1 }) : undefined}
                        onClick={() => pick(key)}
                      >
                        <Badge size={15} />
                        {title(key)}
                        <Show when={district.academy().mastery[key]}>
                          <Check size={15} />
                        </Show>
                        <Show when={ready().includes(key)}>
                          <AttentionPip tone="ready" />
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
                      <Show when={unlocked()}>
                        <Button
                          size="sm"
                          disabled={points() < masteryCost}
                          onClick={() => district.specialize(path, track)}
                        >
                          {t("mastery.enroll", { course: name(), cost: masteryCost })}
                        </Button>
                      </Show>
                      <Hint label={name()}>{t(`mastery.effect.${track}.${path}`)}</Hint>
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

type CourseActions = { quiet: boolean; learn: Learn; visit: Learn; inspect: Learn };
function Course(props: CourseActions & { node: ProgressionNode; mode: "tree" | "target" | "list" }) {
  const { node } = props;
  const { branch, requirements } = graph[node];
  const next = nodes.filter((key) => graph[key].requirements.includes(node));
  const license = careerPaths.find((id) => node === id);
  const Icon = symbols[branch];
  const status = createMemo(() => progression.getStatus(node));
  const complete = () => status() === "complete";
  const [expanded, setExpanded] = createSignal(false);
  createEffect(() => {
    if (props.mode === "target") setExpanded(true);
  });
  const details = () => props.mode === "tree" || expanded();
  const heading = () => (
    <span>
      <Show when={details()}>
        <small>{t(`progression.status.${status()}`)}</small>
      </Show>
      {title(node)}
    </span>
  );
  return (
    <article
      class="career-license"
      tabIndex={-1}
      data-license={license}
      data-node={node}
      data-branch={branch}
      data-status={status()}
      classList={{ earned: complete(), compact: !details() && status() !== "available" }}
    >
      <div class="license-seal" aria-hidden="true">
        <div>
          <Show when={!complete()} fallback={<Check size={22} />}>
            <Show when={status() === "inaccessible"} fallback={<Icon size={22} strokeWidth={1.8} />}>
              <LockKeyhole size={18} aria-hidden="true" />
            </Show>
          </Show>
        </div>
      </div>
      <h3 class="license-copy">
        <Show when={props.mode !== "tree"} fallback={heading()}>
          <Button
            class="skill-details"
            aria-description={t(`progression.status.${status()}`)}
            variant="ghost"
            aria-expanded={expanded()}
            onClick={() => setExpanded(!expanded())}
          >
            {heading()}
            <ChevronDown size={16} aria-hidden="true" />
          </Button>
        </Show>
      </h3>
      <Show when={props.mode !== "tree" && expanded()}>
        <Button
          class="inspect-skill"
          variant="icon"
          size="md"
          aria-label={t("planner.inspect", { title: title(node) })}
          title={t("planner.inspect", { title: title(node) })}
          onClick={() => props.inspect(node)}
        >
          <Network size={20} aria-hidden="true" />
        </Button>
      </Show>
      <Show
        when={details()}
        fallback={
          <Show when={!complete() && status() !== "available"}>
            <RequirementSummary node={node} />
          </Show>
        }
      >
        <p>{description(node)}</p>
        <Show when={!complete()} fallback={<SkillLinks nodes={requirements} kind="require" inspect={props.inspect} />}>
          <SkillRequirements
            node={node}
            agenda={false}
            quiet={props.quiet}
            inspect={props.inspect}
            visit={props.visit}
          />
        </Show>
      </Show>
      <Show when={!complete() || details()}>
        <div class="license-actions">
          <Show
            when={!complete()}
            fallback={
              <>
                <Show when={license}>
                  {(id) => (
                    <Button
                      size="sm"
                      aria-label={t("ops.visit", { place: t(`ops.visit.${id()}`) })}
                      onClick={() => props.visit(node)}
                    >
                      <BadgeCheck size={16} aria-hidden="true" />
                      {t(`ops.visit.${id()}`)}
                      <ArrowRight size={14} aria-hidden="true" />
                    </Button>
                  )}
                </Show>
                <Show when={node === Craft}>
                  <Button size="sm" onClick={() => props.visit(node)}>
                    {t("tabs.crafting")}
                    <ArrowRight size={14} aria-hidden="true" />
                  </Button>
                </Show>
              </>
            }
          >
            <Purchase
              node={node}
              quiet={props.quiet || props.mode !== "tree"}
              learn={props.learn}
              details={details()}
            />
          </Show>
        </div>
      </Show>
      <Show when={details()}>
        <SkillLinks nodes={next} kind="opens" inspect={props.inspect} />
      </Show>
    </article>
  );
}

function trainingNode(node: ProgressionNode, visible: Set<ProgressionNode>): GraphNode<ProgressionNode> {
  const status = progression.getStatus(node);
  const order = scheduler.getNodeOrder(node);
  return {
    id: node,
    title: title(node),
    group: title(graph[node].branch),
    requires: graph[node].requirements.filter((key) => visible.has(key)),
    cost:
      status === "complete"
        ? ""
        : (milestones(node)
            .find((goal) => !goal.met())
            ?.count() ?? ""),
    status: order ? "planned" : status,
    badge: order ? `#${order}` : undefined,
  };
}

function CareerGraph(props: CourseActions & { selected: ProgressionNode }) {
  const branch = createMemo(() => graph[props.selected].branch);
  const skills = createMemo(() => members(branch()));
  // Show the whole branch and every connection into it. Following any
  // outside prerequisite puts its own branch under the same lens.
  const visible = createMemo(() => new Set([...skills(), ...skills().flatMap((key) => graph[key].requirements)]));
  return (
    <>
      <div class="tree-controls">
        <Select
          aria-label={t("planner.branch")}
          options={branchOptions()}
          value={branch()}
          onChange={(e) => props.inspect(e.currentTarget.value as Branch)}
        />
        <Select
          aria-label={t("planner.select")}
          options={skills().map((value) => ({ value, label: title(value) }))}
          value={props.selected}
          onChange={(e) => props.inspect(e.currentTarget.value as ProgressionNode)}
        />
      </div>
      <div class="skill-map">
        <ProgressionGraph
          label={t("ops.careerGraph")}
          nodes={Array.from(visible(), (node) => trainingNode(node, visible()))}
          selectedId={props.selected}
          onSelect={props.inspect}
        />
        <div class="career-inspector">
          <Show keyed when={props.selected}>
            {(node) => (
              <Course
                node={node}
                quiet={props.quiet || queuedApprentice()}
                learn={props.learn}
                visit={props.visit}
                inspect={props.inspect}
                mode="tree"
              />
            )}
          </Show>
        </div>
      </div>
    </>
  );
}

function branchOptions() {
  return branches.map((value) => {
    const list = members(value);
    return { value, label: `${title(value)} · ${list.filter(progression.isComplete).length}/${list.length}` };
  });
}
const filters = ["available", "accessible", "inaccessible", "planned", "complete"] as const;
function Catalogue(
  props: CourseActions & { initial: ProgressionNode; target: ProgressionNode | undefined; select: Learn },
) {
  const [branch, setBranch] = createSignal<Branch | "">(graph[props.initial].branch);
  const [filter, setFilter] = createSignal("");
  const [query, search] = createSignal("");
  const ready = createMemo(() => (query().trim() || filter() ? [] : readySkills()));
  const reset = () => {
    setBranch("");
    setFilter("");
    search("");
  };
  const visible = createMemo(() => {
    const term = query().toLocaleLowerCase().trim();
    return nodes.filter(
      (id) =>
        (!branch() || graph[id].branch === branch()) &&
        (!term || [title(id), description(id)].some((text) => text.toLocaleLowerCase().includes(term))) &&
        (!filter() || (filter() === "planned" ? scheduler.getNodeOrder(id) : filter() === progression.getStatus(id))),
    );
  });
  let list!: HTMLDivElement;
  createEffect(
    on(
      () => props.target,
      (node) => {
        if (!node) return;
        reset();
        setBranch(graph[node].branch);
        queueMicrotask(() => {
          const row = list.querySelector<HTMLElement>(`[data-node="${node}"]`);
          row?.focus({ preventScroll: true });
          row?.scrollIntoView({ block: "center" });
        });
      },
    ),
  );
  return (
    <>
      <Show when={ready().length}>
        <div class="ready-skills">
          <strong>{t("nav.skillsReady", { count: ready().length })}</strong>
          <For each={ready()}>
            {(node, index) => {
              const primary = () => index() === 0 && !queuedApprentice() && !props.quiet;
              return (
                <Button
                  size="sm"
                  variant={primary() ? "primary" : "secondary"}
                  attention={primary() ? "ready" : undefined}
                  data-ready-skill={node}
                  onClick={() => props.learn(node)}
                >
                  {t("ops.enroll", { title: title(node) })}
                </Button>
              );
            }}
          </For>
        </div>
      </Show>
      <div class="catalogue-controls">
        <TextInput
          type="search"
          placeholder={t("planner.search")}
          aria-label={t("planner.search")}
          value={query()}
          onInput={(e) => {
            if (!query()) {
              setBranch("");
              setFilter("");
            }
            search(e.currentTarget.value);
          }}
        />
        <Select
          aria-label={t("planner.branch")}
          options={[{ value: "", label: t("planner.all") }, ...branchOptions()]}
          value={branch()}
          onChange={(e) => {
            const key = e.currentTarget.value as Branch | "";
            setBranch(key);
            if (key) props.select(key);
          }}
        />
        <Select
          aria-label={t("planner.filter")}
          options={[
            { value: "", label: t("planner.any") },
            ...filters.map((value) => ({ value, label: t(`progression.status.${value}`) })),
          ]}
          value={filter()}
          onChange={(e) => setFilter(e.currentTarget.value)}
        />
      </div>
      <div ref={list} class="skill-catalogue">
        <For
          each={branches.filter((key) => visible().some((node) => graph[node].branch === key))}
          fallback={
            <div class="line flex-wrap">
              <small>{t("planner.none")}</small>
              <Button size="sm" onClick={reset}>
                {t("planner.reset")}
              </Button>
            </div>
          }
        >
          {(key) => (
            <section>
              <Show when={!branch()}>
                <div class="article-title">
                  <h2>{title(key)}</h2>
                  <small>
                    {t("ops.mastery", {
                      n: members(key).filter(progression.isComplete).length,
                      total: members(key).length,
                    })}
                  </small>
                </div>
              </Show>
              <div class="license-list">
                <For each={visible().filter((node) => graph[node].branch === key)}>
                  {(node) => (
                    <Course
                      node={node}
                      quiet={props.quiet || queuedApprentice()}
                      learn={props.learn}
                      visit={props.visit}
                      inspect={props.inspect}
                      mode={node === props.target ? "target" : "list"}
                    />
                  )}
                </For>
              </div>
            </section>
          )}
        </For>
      </div>
    </>
  );
}

export function Career(props: { quiet: boolean; onLearn: Learn; visit: Learn; journey: CareerJourney }) {
  const { view, setView } = props.journey;
  const { onLearn: learn, visit } = props;
  const [selected, select] = createSignal<ProgressionNode>(
    props.journey.target() ?? scheduler.nodes()[0] ?? progression.origin() ?? Handwork,
  );
  const hasSchool = () => progression.isComplete(ProgressionNode.Science);
  const school = () => hasSchool() && view() === "school";
  // Before the time card appears, keep Learn available outside the catalogue and inspector.
  const localSkill = createMemo(() => {
    if (props.quiet || view() === "licenses" || queuedApprentice()) return;
    if (view() === "careerGraph" && progression.getStatus(selected()) === "available") return;
    return readySkills()[0];
  });
  const scholarshipPrimary = () => !props.quiet && !economy.canApprentice() && !subviewAttention.licenses();
  const choices = createMemo(() =>
    (["licenses", "careerGraph", "skills", "school"] as const)
      .filter((key) => (key === "school" ? hasSchool() : key !== "skills" || hasMentoring()))
      .map((value) => ({
        value,
        label: t(`ops.track.${value}`),
        get badge() {
          return value === "careerGraph" ? null : subviewAttention[value]();
        },
        get description() {
          return this.badge?.reason;
        },
      })),
  );
  let page!: HTMLDivElement;
  const inspect: Learn = (node) => {
    select(node);
    setView("careerGraph");
    queueMicrotask(() => {
      const course = page.querySelector<HTMLElement>(".career-inspector article");
      course?.focus({ preventScroll: true });
      course?.scrollIntoView({ block: "nearest" });
    });
  };
  return (
    <div ref={page} class="city-page operations career">
      <Queue quiet={props.quiet} inspect={inspect} visit={visit} />
      <div class="course-picker">
        <Radio options={choices()} value={view()} onChange={setView} />
        <small class="inline-flex items-center gap-1">
          {t("ops.mastery", { n: progression.completed().size, total: nodes.length })}
          <Hint label={t("planner.requirements")}>
            <p>{t("opening.how")}</p>
            <p>{t("planner.hint")}</p>
          </Hint>
        </small>
        <Show when={localSkill()}>
          {(node) => (
            <Button
              size="sm"
              variant="primary"
              attention="ready"
              data-ready-skill={node()}
              onClick={() => learn(node())}
            >
              {t("ops.enroll", { title: title(node()) })}
            </Button>
          )}
        </Show>
        <Show when={view() === "licenses" && subviewAttention.skills()}>
          {(mastery) => (
            <Button size="sm" onClick={() => setView("skills")}>
              <Award size={16} />
              {mastery().reason}
            </Button>
          )}
        </Show>
        <Show when={scholarshipOffered() && !school()}>
          <Button
            size="sm"
            variant={scholarshipPrimary() ? "primary" : "secondary"}
            attention={scholarshipPrimary() ? "ready" : undefined}
            onClick={() => setView("school")}
          >
            {t("ops.newOffer")}
          </Button>
        </Show>
      </div>
      <Show when={!school()} fallback={<Academy quiet={props.quiet || queuedApprentice() || !!localSkill()} />}>
        <Show when={view() === "licenses"}>
          <Catalogue
            quiet={props.quiet}
            initial={selected()}
            select={select}
            target={props.journey.target()}
            inspect={inspect}
            learn={learn}
            visit={visit}
          />
        </Show>
        <Show when={hasMentoring() && view() === "skills"}>
          <Show when={district.state().charter}>
            {(charter) => (
              <div class="specialty-note">
                <BadgeCheck size={21} aria-hidden="true" />
                <b>{t(`city.${charter()}`)}</b>
                <Hint label={t(`city.${charter()}`)}>{t(`city.perk.${charter()}`)}</Hint>
              </div>
            )}
          </Show>
          <Specialties journey={props.journey} />
        </Show>
        <Show when={view() === "careerGraph"}>
          <CareerGraph quiet={props.quiet} learn={learn} visit={visit} inspect={inspect} selected={selected()} />
        </Show>
      </Show>
      <BuildLedger courses={members(Trading).filter((node) => node !== Trading)} />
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
  const available = () => routines.filter((id) => id !== "read" || progression.isComplete(ProgressionNode.Reading));
  const goal = economy.office.targets.PersonalDevelopment;
  const [last, announce] = createSignal("");
  const icons = { walk: Footprints, read: BookOpen };
  const run = (id: (typeof routines)[number]) => {
    const before = needs.needs();
    const points = district.academy().points;
    economy.routines.run(id);
    if (needs.needs() === before && district.academy().points === points) return;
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
        <h2>
          {t("ops.personal")}
          <Hint label={t("ops.personal")}>
            <Show when={district.state().work.healthyCycles < goal}>
              <p>
                {low().length
                  ? t("ops.recover", {
                      needs: low()
                        .map((need) => t(`needs.need.${need}`))
                        .join(", "),
                    })
                  : t("ops.healthy", { count: goal - district.state().work.healthyCycles })}
              </p>
            </Show>
            <For each={available()}>
              {(id) => (
                <p>
                  <b>{t(`ops.activity.${id}`)}</b> · {t(`ops.cost.${id}`)}
                </p>
              )}
            </For>
          </Hint>
        </h2>
        <Show when={progression.isComplete(ProgressionNode.Reading) || progression.isComplete(ProgressionNode.Library)}>
          <b class="reward">{t("ops.studyBalance", { points: district.academy().points })}</b>
        </Show>
      </div>
      <div class="routine-options">
        <For each={available()}>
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
                  <small id={`routine-${id}`}>
                    −8 {t(id === "walk" ? "needs.need.Food" : "needs.need.Stress")} · −4 {t("needs.need.Sleep")}
                  </small>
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

type CraftingProps = { make: (g: Good) => void; afterHours: () => void; rest: () => void; quiet: boolean };
export function Crafting(props: CraftingProps & { workshop: ReturnType<typeof createWorkshop> }) {
  const [view, pick] = props.workshop.view;
  const hasBench = () => goods.some((g) => !isRawGood(g) && progression.isComplete(handSkills[g]));
  const workshop = () => hasBench() && view() === "bench";
  const openSupplies = () => {
    props.afterHours();
    queueMicrotask(() => {
      const title = document.getElementById("household-supplies");
      title?.focus({ preventScroll: true });
      title?.scrollIntoView({ block: "start" });
    });
  };
  const choices = createMemo(() =>
    (["hand", "bench"] as const).map((value) => ({
      value,
      label: t(`craft.view.${value}`),
      get badge() {
        return value === "bench" ? subviewAttention.bench() : null;
      },
      get description() {
        return this.badge?.reason;
      },
    })),
  );
  return (
    <div class="city-page operations crafting">
      <Show when={hasBench()}>
        <div class="course-picker">
          <Radio options={choices()} value={view()} onChange={pick} />
        </div>
      </Show>
      <Show when={workshop() && district.fabrication.supplies().length}>
        <div class="supplies-link">
          <Button size="sm" onClick={openSupplies}>
            {t("craft.recover")}
            <ArrowRight size={15} aria-hidden="true" />
          </Button>
        </div>
      </Show>
      <Show when={workshop()} fallback={<ResourceCraft {...props} gathering={true} />}>
        <Show when={district.engineer()} fallback={<ResourceCraft {...props} gathering={false} />}>
          <Fabrication workshop={props.workshop} quiet={props.quiet}>
            <ResourceCraft {...props} gathering={false} />
          </Fabrication>
        </Show>
      </Show>
    </div>
  );
}

function ResourceCraft(props: CraftingProps & { gathering: boolean }) {
  const [crafted, setCrafted] = createSignal("");
  const stock = inventory.resources;
  const cost = economy.craftCost;
  const calm = () => Math.floor(needs.needs().Stress);
  const tired = () => needs.needs().Stress < 35;
  const canCraft = (g: Good) =>
    (!isRawGood(g) || inventory.circulation.state().plots[g] > 0) &&
    stock()[g] < district.capacity() &&
    needs.needs().Stress >= cost() &&
    district.has(recipes[g]);
  const products = goods.filter((g) => isRawGood(g) === props.gathering);
  const primary = createMemo(() => {
    if (props.quiet || tired()) return;
    return products.find((g) => progression.isComplete(handSkills[g]) && canCraft(g));
  });
  const make = (g: Good, quantity: number) => {
    const start = stock()[g];
    batch(() => {
      for (let i = 0; i < quantity && canCraft(g); i++) props.make(g);
    });
    const amount = (stock()[g] - start).toFixed(2);
    if (Number(amount) > 0)
      setCrafted(t(props.gathering ? "ops.gathered" : "ops.made", { amount, item: t(`resource.${g}`) }));
  };
  const batchCraft = () => progression.isComplete(ProgressionNode.BatchCraft);
  const wholesale = () => progression.isComplete(ProgressionNode.Wholesale);
  return (
    <div class="hand-workshop" classList={{ professional: !props.gathering }}>
      <Show when={crafted()}>
        <output class="met">{crafted()}</output>
      </Show>
      <div class="line flex-wrap">
        <small class="craft-cost">
          {t("opening.batch", { cost: cost() })}
          <Hint label={t("tabs.crafting")}>
            <p>{t(props.gathering ? "opening.sale" : "bench.materialsHelp")}</p>
            <Show when={batchCraft()}>
              <p>{t("ops.craft", { cost: cost() })}</p>
            </Show>
            <Show when={progression.isComplete(ProgressionNode.Auctions)}>
              <p>{t("ops.auctionHint")}</p>
            </Show>
          </Hint>
        </small>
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
      <Show when={tired()}>
        <div class="bench-break">
          <small>{t("ops.tired")}</small>
          <Button
            size="sm"
            variant={props.quiet ? "secondary" : "primary"}
            attention={props.quiet ? undefined : "urgent"}
            onClick={props.rest}
          >
            <Coffee size={16} aria-hidden="true" />
            {t("ops.action.Stress")}
          </Button>
          <Button size="sm" onClick={props.afterHours}>
            <ArrowRight size={16} aria-hidden="true" />
            {t("craft.recover")}
          </Button>
        </div>
      </Show>
      <div class="hand-bench">
        <For each={products}>
          {(g) => {
            const label = () => t(`resource.${g}`);
            const quote = () => district.quoteTrade(g, 1, "sale").price;
            const price = () => formatMoney(quote());
            const sell = () => {
              const before = stock()[g];
              const receipt = t("ops.soldDirect", { item: label(), price: price() });
              district.trade(g, 1, "sale");
              if (stock()[g] < before) setCrafted(receipt);
            };
            return (
              <Show when={progression.isComplete(handSkills[g])}>
                <div class="hand-item" data-good={g}>
                  <b>
                    {label()} <span>{Number(stock()[g].toFixed(2))}</span>
                  </b>
                  {isRawGood(g) ? (
                    <small>
                      {t(`common.source.${g}`, { amount: Math.floor(inventory.circulation.state().plots[g]) })}
                    </small>
                  ) : (
                    <div class="hand-inputs" aria-label={t("ops.recipe")}>
                      <Stock cargo={recipes[g]} />
                    </div>
                  )}
                  <div class="make-batch">
                    <Button
                      size="sm"
                      variant={primary() === g ? "primary" : "secondary"}
                      disabled={!canCraft(g)}
                      onClick={() => make(g, 1)}
                    >
                      {t(`economy.needs.make.${g}`)}
                    </Button>
                    <Show when={batchCraft()}>
                      <Button
                        size="sm"
                        disabled={!canCraft(g)}
                        onClick={() => make(g, 5)}
                        aria-label={t(props.gathering ? "ops.multipleGather" : "ops.multiple", { item: label() })}
                      >
                        ×5
                      </Button>
                    </Show>
                  </div>
                  <Show when={g === Resource.Food || (wholesale() && district.unlocked(g))}>
                    <Button
                      class="cash-sale"
                      size="sm"
                      aria-label={t("ops.sellDirect", { item: label(), price: price() })}
                      disabled={stock()[g] < 1 || inventory.circulation.balance("wholesale") < quote()}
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
  quiet: boolean;
  sleep: () => void;
  rest: (timber: boolean) => void;
  pay: number;
  getFood: () => void;
  eat: () => void;
  heal: () => void;
}) {
  let room!: HTMLDivElement;
  const growsFood = () => progression.isComplete(ProgressionNode.Crafting);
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
  const recovery = createMemo(() => {
    if (props.quiet) return;
    const scores = needs.needs();
    return Object.values(Need)
      .filter((n) => scores[n] < 70 && !disabled[n]())
      .sort((a, b) => scores[a] - scores[b])[0];
  });
  const seekFood = () => !props.quiet && !recovery() && needs.needs().Food < 70;
  const effects = (n: Need) => {
    if (personal() && (n === Need.Food || n === Need.Stress)) return t(n === Need.Food ? "ops.meal" : "ops.relax");
    return t(`ops.effect.${n}`);
  };
  const actionCost = (n: Need) => {
    if (n === Need.Food) return "−1 " + t("resource.Food");
    if (n === Need.Health) return "−1 " + t("resource.Medicine");
    if (n === Need.Stress) return t("exchange.time", { seconds: economy.breakMs / 1000 });
    return "";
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
      <div class="article-title">
        <b classList={{ met: props.pay >= 100, "text-warning": props.pay < 100 }}>
          {personal()
            ? t("ops.payBonus", { pay: Math.round(props.pay * 1.2), percent: props.pay })
            : t("ops.pay", { percent: props.pay })}
        </b>
        <Hint label={t("ops.condition")}>
          <p>{t("ops.health")}</p>
          <For each={Object.values(Need)}>
            {(need) => (
              <p>
                <b>{t(`ops.action.${need}`)}</b> · {effects(need)}
              </p>
            )}
          </For>
          <Show when={noMeal()}>
            <p>{t(growsFood() ? "craft.meal" : "work.hint.papers")}</p>
          </Show>
        </Hint>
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
                <Button
                  size="sm"
                  variant={recovery() === n ? "primary" : "secondary"}
                  attention={recovery() === n ? (score() < 35 ? "urgent" : "ready") : undefined}
                  onClick={actions[n]}
                  disabled={disabled[n]()}
                  aria-keyshortcuts={breaks[n].key}
                  aria-label={t(`ops.action.${n}`)}
                  aria-description={effects(n)}
                >
                  <span>
                    {t(`ops.action.${n}`)}
                    <Show when={actionCost(n)}>{(cost) => <small class="block">{cost()}</small>}</Show>
                  </span>{" "}
                  <kbd aria-hidden="true">{breaks[n].key}</kbd>
                </Button>
              </div>
            );
          }}
        </For>
        <Show when={noMeal()}>
          <div class="kitchen-shortfall">
            <small>{t("ops.moreFood", { count: formatAmount(Math.ceil((1 - stock().Food) * 100) / 100) })}</small>
            <Button
              size="sm"
              variant={seekFood() ? "primary" : "secondary"}
              attention={seekFood() ? (needs.needs().Food < 35 ? "urgent" : "ready") : undefined}
              onClick={props.getFood}
            >
              <Sprout size={16} aria-hidden="true" />
              {t(growsFood() ? "craft.open" : "tabs.work")}
            </Button>
          </div>
        </Show>
        <Show when={progression.isComplete(ProgressionNode.Hearth)}>
          <div class="timber-treat">
            <small>{t(personal() ? "ops.fireBonus" : "ops.warmth")}</small>
            <Button size="sm" disabled={stock().Commodities < 1} onClick={() => props.rest(true)}>
              {t("ops.fire")}
            </Button>
          </div>
        </Show>
      </div>
      <Show when={progression.isComplete(ProgressionNode.Housing)}>
        <Household />
      </Show>
      <Show when={progression.isComplete(ProgressionNode.Engineering)}>
        <Supplies />
      </Show>
      <Show when={personal()}>
        <Routines />
      </Show>
    </div>
  );
}
