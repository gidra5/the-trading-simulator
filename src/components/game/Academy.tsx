import { studyGain } from "../../economy/campaign";
import {
  Award,
  BookOpen,
  Calculator,
  PenLine,
  Check,
  ChevronDown,
  ChevronRight,
  GraduationCap,
  ListEnd,
  LockKeyhole,
  Snowflake,
  BookMarked,
  Cog,
  HeartPulse,
  LibraryBig,
  Container,
  Tractor,
  UsersRound,
  Factory,
  Newspaper,
  Wheat,
  TrainFront,
  Landmark,
  Handshake,
  Trees,
  Truck,
  CircuitBoard,
  Bot,
  FlaskConical,
  Pill,
  Shirt,
  Anvil,
  GlassWater,
  Focus,
  Zap,
  MapPinned,
} from "lucide-solid";
import { createMemo, createSignal, For, Show } from "solid-js";
import { ProgressionNode as N } from "../../progression/data";
import { district, actor } from "../../routes/game/state";
import {
  bookCost,
  branches,
  trials,
  theory,
  foundations,
  subjects,
  teachingSubjects,
  skillStudies,
  hasSubject,
  referencePrice,
  type Subject,
  program,
  research,
  techs,
  thresholds,
  type Technology,
} from "../../economy/knowledge";
import { boroughs } from "../../economy/metropolis";
import { Collapse } from "../../ui-kit/Collapse";
import { Hint } from "../../ui-kit/Hint";
import { shiftStudy } from "../../economy/jobs";
import { t } from "../../i18n/game";
import { ProgressionGraph, type GraphNode } from "../../ui-kit/ProgressionGraph";
import { Select } from "../../ui-kit/Select";
import { online } from "../../partners/online";
import { Radio } from "../../ui-kit/Radio";
import { Button } from "../../ui-kit/Button";
import { featuredResearch, readySeminars, scholarshipOffered } from "./attention";
import { subjectName } from "./subjectName";
import { tagName } from "./Expertise";
import { formatAmount, formatMoney, formatPriceChange } from "./format";
import { knownProduct } from "./workshop";
import "./academy.css";

const { academy, learned, offered, knows, access, learningCost, requirements } = district;
const skilled = actor.progression.isComplete;
const icons = {
  coldStorage: Snowflake,
  apprentices: Handshake,
  machining: Cog,
  library: BookMarked,
  switchyard: TrainFront,
  assembly: Factory,
  sanitation: HeartPulse,
  dividends: Landmark,
  trucking: Truck,
  automation: CircuitBoard,
  chemistry: FlaskConical,
  electrics: Zap,
  textiles: Shirt,
  metallurgy: Anvil,
  glassworks: GlassWater,
  precision: Focus,
  printing: Newspaper,
  powerGrid: Zap,
  agronomy: Tractor,
  dietary: Wheat,
  antibiotics: Pill,
  forestry: Trees,
  containers: Container,
  zoning: MapPinned,
  correspondence: LibraryBig,
  syndication: UsersRound,
  robotics: Bot,
};
type Course = Exclude<Subject, { tree: "skill" }>;
type Tree = Course["tree"];
const courses = subjects.filter((s) => s.tree !== "skill");
const data = (s: Course) => (s.tree === "engineering" ? research[s.id] : theory[s.id]);
const children = (s: Course) => courses.filter((c) => data(c).prior === s.id);
const descend = (s: Course): Course[] => [s, ...children(s).flatMap(descend)];
const roots = courses
  .filter((s) => !data(s).prior)
  .map((root) => ({
    root,
    members: descend(root),
  }));
const branchLabel = (root: Course) => {
  const branch = branches.find((id) => id === root.id);
  return branch ? t(`school.branch.${branch}`) : subjectName(root);
};
const path = (s: Course): Course[] => {
  const prior = courses.find((c) => c.id === data(s).prior);
  return prior ? [...path(prior), s] : [s];
};
const name = (id: Technology) => t(`school.tech.${id}`);
const planned = () => academy().plan;
const order = (s: Course) => (s.tree === "engineering" ? planned().indexOf(s.id) : -1);
const total = (list: Technology[]) => list.reduce((n, id) => n + learningCost({ tree: "engineering", id }), 0);
const libraryRate = () => studyGain(district.state(), shiftStudy("library", district));
const cash = () => actor.inventory.resources().Money;
const balance = (tree: Tree) => (tree === "engineering" ? academy().engineering : academy().points);
const entry = (tree: Tree): Subject => ({ tree: "skill", id: tree === "engineering" ? N.Engineering : N.Science });
const published = (s: Subject) => {
  const { manuals, books, papers } = academy();
  return hasSubject({ skill: manuals, engineering: books, science: papers }, s);
};

function Publication(props: { subject: Subject }) {
  const publish = () => {
    const s = props.subject;
    if (s.tree === "engineering") district.publish(s.id);
    else district.write(s);
  };
  return (
    <Show when={skilled(N.Publishing) && knows(props.subject)}>
      <Show
        when={!published(props.subject)}
        fallback={
          <small>
            <BookMarked size={14} />
            {t("school.printed")}
          </small>
        }
      >
        <Show
          when={props.subject.tree !== "engineering" || access({ tree: "engineering", id: "library" })}
          fallback={<small>{t("school.press")}</small>}
        >
          <Button size="sm" disabled={academy().points < bookCost} onClick={publish}>
            {t(`school.publish.${props.subject.tree}`, { cost: bookCost })}
          </Button>
        </Show>
      </Show>
    </Show>
  );
}

function Sources() {
  const [picked, pick] = createSignal(entry(access(entry("engineering")) ? "science" : "engineering"));
  const catalog = () => subjects.filter((s) => s.tree === picked().tree);
  const copies = () => catalog().filter((s) => hasSubject(academy().references, s));
  const lessons = () => teachingSubjects.filter((s) => s.tree === picked().tree && hasSubject(academy().lessons, s));
  const solo = () => district.solo() && !online.seat();
  const title = () => t(skilled(N.Publishing) ? "school.path" : "school.sources");
  return (
    <Collapse
      class="study-path school-sources"
      title={
        <strong>
          <BookOpen size={16} />
          {title()}
        </strong>
      }
      open={!access(entry("engineering")) && !access(entry("science"))}
    >
      <div class="source-catalog">
        <p>{t("school.references")}</p>
        <p>{t(solo() ? "school.solo" : "school.peers")}</p>
        <Radio
          class="flex-wrap"
          options={(["skill", "engineering", "science"] as const).map((value) => ({
            value,
            label: t(`school.material.${value}`),
          }))}
          value={picked().tree}
          onChange={(tree) => pick(subjects.find((s) => s.tree === tree)!)}
        />
        <div class="source-selection">
          <Select
            aria-label={t("school.subject")}
            options={catalog().map((s) => ({ value: s.id, label: subjectName(s) }))}
            value={picked().id}
            onChange={(e) => pick(catalog().find((s) => s.id === e.currentTarget.value)!)}
          />
          <Show
            when={!knows(picked())}
            fallback={
              <>
                <small>
                  <Check size={14} />
                  {t("progression.status.complete")}
                </small>
                <Publication subject={picked()} />
              </>
            }
          >
            <Show
              when={!hasSubject(academy().references, picked())}
              fallback={
                <small>
                  <BookMarked size={14} />
                  {t("school.held")}
                </small>
              }
            >
              <Show when={solo()}>
                <Button
                  size="sm"
                  disabled={cash() < referencePrice(picked())}
                  onClick={() => district.buyReference(picked())}
                >
                  {t("school.buyCopy", { amount: formatMoney(referencePrice(picked())) })}
                </Button>
              </Show>
            </Show>
          </Show>
        </div>
        <small>{t(`school.use.${picked().tree}`)}</small>
        <Show when={copies().length}>
          <p>
            {t("school.copies")} · {copies().map(subjectName).join(", ")}
          </p>
        </Show>
        <Show when={lessons().length}>
          <p>
            {t("school.lessons")} · {lessons().map(subjectName).join(", ")}
          </p>
        </Show>
        <Show when={skilled(N.Publishing)}>
          <p>{t("school.library", { amount: formatMoney(district.royaltyRate()) })}</p>
          <Show when={catalog().some(published)}>
            <p>
              {t("school.printed")} · {catalog().filter(published).map(subjectName).join(", ")}
            </p>
          </Show>
        </Show>
      </div>
    </Collapse>
  );
}

function Seminars(props: { quiet: boolean }) {
  const readyCount = createMemo(readySeminars);
  const firms = createMemo(() =>
    boroughs.filter((area) => {
      const seminar = district.seminar(area);
      return seminar && learned(seminar.offer);
    }),
  );
  const featuredSeminar = createMemo(() => !props.quiet && firms().find((area) => district.seminar(area)?.ready));
  return (
    <Show when={firms().length}>
      <Collapse
        class="study-path seminars"
        title={t("school.seminars", { count: firms().length })}
        badge={readyCount() ? { tone: "ready", count: readyCount() } : null}
        description={readyCount() ? t("school.seminars", { count: readyCount() }) : undefined}
      >
        <p>{t("school.exchange")}</p>
        <For each={firms()}>
          {(area) => (
            <Show when={district.seminar(area)}>
              {(offer) => (
                <div class="line flex-wrap py-2">
                  <div>
                    <strong>{t(`neighbor.${area}.firm`)}</strong>
                    <p>{t("school.manual", { offer: name(offer().offer), take: name(offer().take) })}</p>
                  </div>
                  <Button
                    size="sm"
                    variant={featuredSeminar() === area ? "primary" : "secondary"}
                    attention={featuredSeminar() === area ? "ready" : undefined}
                    disabled={!offer().ready}
                    onClick={() => district.teach(area)}
                  >
                    {t("school.teach", { name: name(offer().offer) })}
                  </Button>
                </div>
              )}
            </Show>
          )}
        </For>
      </Collapse>
    </Show>
  );
}

function graphNode(s: Course, group: string): GraphNode<Course["id"]> {
  const prior = data(s).prior;
  const queued = order(s);
  const points = learningCost(s);
  const available = balance(s.tree);
  const ready = requirements(s).length === 0;
  const status = knows(s)
    ? "complete"
    : queued >= 0
      ? "planned"
      : !ready
        ? "inaccessible"
        : available >= points
          ? "available"
          : "accessible";
  return {
    id: s.id,
    title: subjectName(s),
    group,
    status,
    badge: queued >= 0 ? `#${queued + 1}` : undefined,
    requires: prior ? [prior] : [],
    cost: t("school.pts", { points }),
    progress: ready && points > available ? available / points : undefined,
  };
}

function StudyPlan(props: { tech: Technology }) {
  const price = () => total(program(props.tech, academy().tech));
  return (
    <Show
      when={
        skilled(N.ResearchPlan) &&
        district.canUse(N.Engineering) &&
        !learned(props.tech) &&
        !planned().includes(props.tech)
      }
    >
      <Button size="sm" onClick={() => district.planResearch(props.tech)}>
        <ListEnd size={16} />
        {t(planned().length ? "school.replace" : "school.plan", { points: price() })}
      </Button>
    </Show>
  );
}

function SubjectDetails(props: { course: Course; expanded: boolean; featured: boolean }) {
  const s = props.course;
  const learn = () => (s.tree === "engineering" ? district.learn(s.id) : district.analyze(s.id));
  const missing = () => requirements(s);
  const available = () => balance(s.tree);
  const points = () => learningCost(s);
  const effect = () => district.expertise().effects(s).learning;
  const linked = () => techs.filter((tech) => foundations[tech] === s.id);
  const related = [
    ...children(s),
    ...courses.filter((c) => c.tree === "science" && theory[c.id].tech === s.id),
    ...Object.values(N)
      .filter((id) => skillStudies[id]?.id === s.id)
      .map((id) => ({ tree: "skill" as const, id })),
  ];
  return (
    <>
      <Show when={props.expanded}>
        <p>
          {s.tree === "engineering"
            ? t(`school.benefit.${s.id}`)
            : t("school.application", { names: linked().map(name).join(", ") })}
        </p>
        <div class="research-path">
          <small>
            {t("expertise.title")} · {tagName(s)}
          </small>
          <small>{path(s).map(subjectName).join(" → ")}</small>
          <Show when={!knows(s)}>
            <Show when={effect() !== 0}>
              <small>{t("school.modifier", { amount: formatPriceChange(-effect()) })}</small>
            </Show>
            <Show when={s.tree === "engineering" && foundations[s.id]}>
              {(id) => <small>{t("school.foundation", { name: t(`school.theory.${id()}`) })}</small>}
            </Show>
            <Show when={s.tree === "science" && skilled(N.Library) && points() > available()}>
              <small>{t("school.distance", { count: Math.ceil((points() - available()) / libraryRate()) })}</small>
            </Show>
            {s.tree === "engineering" && <StudyPlan tech={s.id} />}
          </Show>
          <Show when={related.length}>
            <small>
              {t("school.unlocks")} · {related.map(subjectName).join(", ")}
            </small>
          </Show>
        </div>
      </Show>
      <Show when={!knows(s)} fallback={<Publication subject={s} />}>
        <Show when={hasSubject(academy().references, s)}>
          <small>
            <BookMarked size={14} />
            {t("school.held")}
          </small>
        </Show>
        <Show when={hasSubject(academy().lessons, s)}>
          <small>
            <GraduationCap size={14} />
            {t("school.lesson")}
          </small>
        </Show>
        <div class="course-price">
          <Show
            when={!missing().length}
            fallback={
              <small>
                <LockKeyhole size={13} />
                {t("school.need", { name: missing().map(subjectName).join(", ") })} ·{" "}
                {t("school.pts", { points: points() })}
              </small>
            }
          >
            <Button
              size="sm"
              variant={props.featured ? "primary" : "secondary"}
              attention={props.featured ? "ready" : undefined}
              disabled={available() < points()}
              onClick={learn}
            >
              {t(`school.learn.${s.tree}`, { count: points() })}
            </Button>
          </Show>
          <Show when={order(s) >= 0}>
            <small>
              <ListEnd size={14} />
              {t("school.queued")}
            </small>
          </Show>
        </div>
        <Show when={!missing().length && available() < points()}>
          <progress aria-label={subjectName(s)} max={points()} value={available()} />
        </Show>
      </Show>
    </>
  );
}

function StudyDesk(props: { course: Course }) {
  const tree = () => props.course.tree;
  const work = () => {
    const s = props.course;
    if (s.tree === "engineering") district.calculate(s.id);
    else district.derive(s.id);
  };
  const occupied = () => academy().deskUntil > district.state().cycle;
  const tutorLeft = () => academy().tutorUntil - district.state().cycle;
  return (
    <div class="school-desk">
      <small>{t(`school.earn.${tree()}`)}</small>
      <Show
        when={access(entry(tree()))}
        fallback={
          <small>
            <LockKeyhole size={14} />
            {t("school.requiresEntry", { name: subjectName(entry(tree())) })}
          </small>
        }
      >
        <div class="line flex-wrap">
          <strong>
            {tree() === "engineering" ? <Calculator size={16} /> : <PenLine size={16} />} {subjectName(props.course)}
          </strong>
          <Button size="sm" disabled={occupied() || cash() < (tree() === "engineering" ? 6 : 4)} onClick={work}>
            {occupied()
              ? t("school.deskWait")
              : t(`school.desk.${tree()}`, { count: formatAmount(district.deskYield(props.course)) })}
          </Button>
          <Show when={tree() === "science" && skilled(N.Teaching)}>
            <Button size="sm" disabled={tutorLeft() > 0 || cash() < 250} onClick={district.tutor}>
              {tutorLeft() > 0 ? t("school.session", { count: tutorLeft() }) : t("school.tutor")}
            </Button>
          </Show>
        </div>
      </Show>
    </div>
  );
}

function ResearchTree(props: { tree: Tree; quiet: boolean }) {
  const tree = props.tree;
  const [showCatalog, setCatalog] = createSignal(false);
  const [selection, select] = createSignal<Course["id"] | null>(null);
  const [view, setView] = createSignal<"list" | "graph">("list");
  const groups = roots.filter(({ root }) => root.tree === tree);
  const members = groups.flatMap((group) => group.members);
  const suggested = createMemo(() => featuredResearch(tree));
  const featured = () => !props.quiet && suggested();
  const next = () => (tree === "engineering" ? planned()[0] : undefined);
  const inspected = () => members.find((s) => s.id === (selection() ?? next() ?? suggested())) ?? members[0];
  const future = (s: Course) => order(s) < 0 && !access(s) && requirements(s).some((need) => need.tree === tree);
  const hidden = createMemo(() => members.filter(future).length);
  const blockers = () => {
    const id = planned()[0];
    return id ? requirements({ tree: "engineering", id }) : [];
  };
  return (
    <>
      <StudyDesk course={inspected()} />
      <Show when={tree === "engineering" && skilled(N.ResearchPlan) && planned().length}>
        <div class="curriculum" aria-live="polite">
          <div>
            <strong>
              <ListEnd size={17} />
              {t("school.active")} · {t("school.cost", { points: total(planned()) })}
            </strong>
            <p>{planned().map(name).join(" → ")}</p>
            <Show when={blockers().length}>
              <small>
                {t("school.need", {
                  name: blockers().map(subjectName).join(", "),
                })}
              </small>
            </Show>
          </div>
          <Button size="sm" onClick={() => district.planResearch(null)}>
            {t("school.cancel")}
          </Button>
        </div>
      </Show>
      <div class="line flex-wrap">
        <Radio
          options={(["list", "graph"] as const).map((value) => ({ value, label: t(`ops.track.${value}`) }))}
          value={view()}
          onChange={setView}
        />
        <small>{t("school.catalog", { current: members.filter(knows).length, total: members.length })}</small>
        <Show when={view() === "list" && hidden()}>
          <Button size="sm" aria-expanded={showCatalog()} onClick={() => setCatalog(!showCatalog())}>
            {showCatalog() ? t("school.collapse") : t("school.expand", { count: hidden() })}
          </Button>
        </Show>
      </div>
      <Show when={view() === "graph"}>
        <ProgressionGraph
          label={t(`school.tree.${tree}`)}
          nodes={groups.flatMap(({ root, members }) => members.map((s) => graphNode(s, branchLabel(root))))}
          selectedId={inspected().id}
          onSelect={select}
        />
        <Show keyed when={inspected()}>
          {(s) => (
            <article
              class="study-path subject-inspector"
              data-tech={s.tree === "engineering" ? s.id : undefined}
              data-theory={s.tree === "science" ? s.id : undefined}
            >
              <h3>
                {subjectName(s)} · {t("school.pts", { points: learningCost(s) })}
              </h3>
              <SubjectDetails course={s} featured={featured() === s.id} expanded={true} />
            </article>
          )}
        </Show>
      </Show>
      <Show when={view() === "list"}>
        <div class="tech-lines syllabus">
          <For each={groups}>
            {({ root, members }) => (
              <div class="discipline" data-branch={root.id}>
                <div class="branch-heading">
                  <strong>{branchLabel(root)}</strong>
                  <span>
                    {members.filter(knows).length} / {members.length}
                  </span>
                </div>
                <For each={members.filter((s) => showCatalog() || !future(s))}>
                  {(s) => {
                    const Icon = s.tree === "engineering" ? icons[s.id] : GraduationCap;
                    const selected = () => selection() === s.id;
                    return (
                      <article
                        data-tech={s.tree === "engineering" ? s.id : undefined}
                        data-theory={s.tree === "science" ? s.id : undefined}
                        classList={{
                          known: knows(s),
                          future: !knows(s) && !!requirements(s).length,
                          selected: selected(),
                          queued: order(s) >= 0,
                        }}
                        style={{ "--depth": path(s).length - 1 }}
                      >
                        <Button
                          variant="ghost"
                          class="subject"
                          aria-expanded={selected()}
                          aria-label={t("school.preview", { subject: subjectName(s) })}
                          onClick={() => select(selected() ? null : s.id)}
                        >
                          <span class="subject-icon">
                            <Icon size={18} />
                          </span>
                          <strong>{subjectName(s)}</strong>
                          <Show when={knows(s)}>
                            <Check size={15} />
                          </Show>
                          <Show when={selected()} fallback={<ChevronRight size={15} />}>
                            <ChevronDown size={15} />
                          </Show>
                        </Button>
                        <SubjectDetails course={s} featured={featured() === s.id} expanded={selected()} />
                      </article>
                    );
                  }}
                </For>
              </div>
            )}
          </For>
        </div>
      </Show>
    </>
  );
}

export function Academy(props: { quiet: boolean }) {
  const availableTrials = createMemo(() =>
    skilled(N.Trials) ? branches.filter((branch) => trials[branch].kit.every(([item]) => knownProduct(item))) : [],
  );
  const trialLeft = () => academy().trialUntil - district.state().cycle;
  const [tree, setTree] = createSignal<Tree>(
    !access(entry("engineering")) && access(entry("science")) ? "science" : "engineering",
  );
  return (
    <div class="academy">
      <Show when={scholarshipOffered()}>
        <h2 class="reward">
          <Award size={20} />
          {t("school.perks", { amount: formatMoney(thresholds[academy().perks.length]) })}
        </h2>
        <p>{t("school.pick")}</p>
        <div class="opportunities">
          <For each={offered()}>
            {(p) => (
              <Button onClick={() => district.selectPerk(p)}>
                <strong>{t(`school.perk.${p}`)}</strong>
                <span>{t(`school.effect.${p}`)}</span>
              </Button>
            )}
          </For>
        </div>
      </Show>
      <For each={academy().perks}>
        {(p) => (
          <div class="line">
            <strong>
              <Award size={15} />
              {t(`school.perk.${p}`)}
            </strong>
            <Hint label={t(`school.perk.${p}`)}>{t(`school.effect.${p}`)}</Hint>
          </div>
        )}
      </For>
      <h2>
        <GraduationCap size={21} />
        {t("school.title")}
        <Hint label={t("school.title")}>
          <p>{t("school.tree")}</p>
          <p>
            {t("planner.read", { count: studyGain(district.state(), 8) })}
            <Show when={skilled(N.Library)}> · {t("planner.library", { count: libraryRate() })}</Show>
            <Show when={skilled(N.Teaching)}> · {t("planner.tutor")}</Show>
          </p>
          <Show when={skilled(N.ResearchPlan)}>
            <p>{t("school.automatic")}</p>
          </Show>
        </Hint>
      </h2>
      <div class="line flex-wrap">
        <Radio
          class="flex-wrap"
          options={(["engineering", "science"] as const).map((value) => ({ value, label: t(`school.tree.${value}`) }))}
          value={tree()}
          onChange={setTree}
        />
        <div class="school-balances">
          <strong class="reward" data-balance="engineering">
            {t("school.engineering", { count: formatAmount(academy().engineering) })}
          </strong>
          <strong data-balance="science">{t("school.points", { count: formatAmount(academy().points) })}</strong>
        </div>
      </div>
      <Sources />
      <Show when={tree() === "engineering"}>
        <Show when={availableTrials().length}>
          <div class="study-path field-trials">
            <div class="line flex-wrap">
              <strong>
                <FlaskConical size={16} />
                {t("school.trials")}
                <Hint label={t("school.trials")}>{t("school.trialEffect")}</Hint>
              </strong>
              <Show when={trialLeft() > 0}>
                <small class="reward">{t("school.cooldown", { count: trialLeft() })}</small>
              </Show>
            </div>
            <div class="syllabus">
              <For each={availableTrials()}>
                {(branch) => (
                  <div class="discipline" data-branch={branch}>
                    <Button size="sm" disabled={!district.canTrial(branch)} onClick={() => district.fieldTrial(branch)}>
                      {t("school.runTrial", { branch: t(`school.branch.${branch}`) })}
                    </Button>
                    <small>
                      {trials[branch].kit.map(([item, units]) => t(`bench.${item}`) + " ×" + units).join(" · ")}
                    </small>
                    <small class="met">{trials[branch].trades.map((trade) => t(`bench.${trade}`)).join(" · ")}</small>
                  </div>
                )}
              </For>
            </div>
          </div>
        </Show>
        <Show when={skilled(N.Teaching)}>
          <Seminars quiet={props.quiet || scholarshipOffered() || !!featuredResearch("engineering")} />
        </Show>
      </Show>
      <Show keyed when={tree()}>
        {(current) => <ResearchTree quiet={props.quiet} tree={current} />}
      </Show>
    </div>
  );
}
