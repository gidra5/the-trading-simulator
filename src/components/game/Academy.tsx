import { studyGain } from "../../economy/campaign";
import {
  Award,
  BookOpen,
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
import { ProgressionNode } from "../../progression/data";
import { district, actor } from "../../routes/game/state";
import { branches, trials, program, research, techs, thresholds, type Technology } from "../../economy/knowledge";
import { boroughs } from "../../economy/metropolis";
import { Collapse } from "../../ui-kit/Collapse";
import { Hint } from "../../ui-kit/Hint";
import { shiftStudy } from "../../economy/jobs";
import { t } from "../../i18n/game";
import { ProgressionGraph, type GraphNode } from "../../ui-kit/ProgressionGraph";
import { Radio } from "../../ui-kit/Radio";
import { Button } from "../../ui-kit/Button";
import { featuredResearch, readySeminars, scholarshipOffered } from "./attention";
import { formatMoney } from "./format";
import { knownProduct } from "./workshop";
import "./academy.css";

const { academy, learned, offered } = district;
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
const children = (id: Technology) => techs.filter((k) => research[k].prior === id);
const descend = (id: Technology): Technology[] => [id, ...children(id).flatMap(descend)];
const name = (id: Technology) => t(`school.tech.${id}`);
const ready = (id: Technology) => {
  const prior = research[id].prior;
  return learned(id) || !prior || learned(prior);
};
const line = (path: Technology[]) => path.map(name).join(" → ");
const total = (path: Technology[]) => path.reduce((n, k) => n + research[k].points, 0);
const libraryRate = () => studyGain(district.state(), shiftStudy("library", district));
const shiftsNeeded = (price: number) => Math.ceil((price - academy().points) / libraryRate());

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
        class="study-path"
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

const planned = () => academy().plan;
const researchNodes = () =>
  branches.flatMap((root) =>
    descend(root).map((tech): GraphNode<Technology> => {
      const { points, prior } = research[tech];
      const planIndex = planned().indexOf(tech);
      const status = learned(tech)
        ? "complete"
        : planIndex >= 0
          ? "planned"
          : !ready(tech)
            ? "inaccessible"
            : academy().points >= points
              ? "available"
              : "accessible";
      return {
        id: tech,
        title: name(tech),
        group: t(`school.branch.${root}`),
        status,
        badge: planIndex >= 0 ? `#${planIndex + 1}` : undefined,
        requires: prior ? [prior] : [],
        cost: t("school.pts", { points }),
        progress: ready(tech) && points > academy().points ? academy().points / points : undefined,
      };
    }),
  );

function SubjectDetails(props: { tech: Technology; expanded: boolean; featured: boolean }) {
  const tech = props.tech;
  const { points, prior } = research[tech];
  const queued = () => planned().includes(tech);
  const price = () => total(program(tech, academy().tech));
  return (
    <>
      <Show when={props.expanded}>
        <p>{t(`school.benefit.${tech}`)}</p>
        <div class="research-path">
          <small>{line(program(tech, []))}</small>
          <Show when={!learned(tech)}>
            <small>
              {t("school.cost", { points: price() })}
              <Show when={skilled(ProgressionNode.Library) && price() > academy().points}>
                {" "}
                · {t("school.distance", { count: shiftsNeeded(price()) })}
              </Show>
            </small>
          </Show>
          <Show when={skilled(ProgressionNode.ResearchPlan) && !learned(tech) && !queued()}>
            <Button size="sm" onClick={() => district.planResearch(tech)}>
              <ListEnd size={16} />
              {t(planned().length ? "school.replace" : "school.plan", { points: price() })}
            </Button>
          </Show>
          <Show when={children(tech).length}>
            <small>
              {t("school.unlocks")} · {children(tech).map(name).join(", ")}
            </small>
          </Show>
        </div>
      </Show>
      <Show
        when={!learned(tech)}
        fallback={
          <Show when={skilled(ProgressionNode.Publishing) && learned("library")}>
            <Show
              when={!academy().books.includes(tech)}
              fallback={
                <small>
                  <BookMarked size={14} />
                  {t("school.printed")}
                </small>
              }
            >
              <Button
                size="sm"
                disabled={academy().points < district.bookCost()}
                onClick={() => district.publish(tech)}
              >
                {t("school.book", { cost: district.bookCost() })}
              </Button>
            </Show>
          </Show>
        }
      >
        <div class="course-price">
          <Show
            when={ready(tech)}
            fallback={
              <small>
                <LockKeyhole size={13} />
                {t("school.need", { name: name(prior!) })}
              </small>
            }
          >
            <Button
              size="sm"
              variant={props.featured ? "primary" : "secondary"}
              attention={props.featured ? "ready" : undefined}
              disabled={academy().points < points}
              onClick={() => district.learn(tech)}
            >
              {t("school.buy", { count: points })}
            </Button>
          </Show>
          <Show when={queued()}>
            <small>
              <ListEnd size={14} />
              {t("school.queued")}
            </small>
          </Show>
        </div>
        <Show when={ready(tech) && academy().points < points}>
          <progress aria-label={name(tech)} max={points} value={academy().points} />
        </Show>
      </Show>
    </>
  );
}

function ResearchTree(props: { quiet: boolean }) {
  const [showCatalog, setCatalog] = createSignal(false);
  const [selection, select] = createSignal<Technology | null>(null);
  const future = createMemo(() => techs.filter((k) => !ready(k) && !academy().plan.includes(k)).length);
  const [view, setView] = createSignal<"list" | "graph">("list");
  const featured = createMemo(() => !props.quiet && featuredResearch());
  const inspected = () => selection() ?? planned()[0] ?? featuredResearch() ?? branches[0];
  return (
    <>
      <Show when={skilled(ProgressionNode.ResearchPlan) && planned().length}>
        <div class="curriculum" aria-live="polite">
          <div>
            <strong>
              <ListEnd size={17} />
              {t("school.active")} · {t("school.cost", { points: total(planned()) })}
            </strong>
            <p>{line(planned())}</p>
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
        <Show when={view() === "list" && future()}>
          <Button size="sm" aria-expanded={showCatalog()} onClick={() => setCatalog(!showCatalog())}>
            {showCatalog() ? t("school.collapse") : t("school.expand", { count: future() })}
          </Button>
        </Show>
      </div>
      <Show when={view() === "graph"}>
        <ProgressionGraph
          label={t("school.title")}
          nodes={researchNodes()}
          selectedId={inspected()}
          onSelect={select}
        />
        <Show keyed when={inspected()}>
          {(tech) => (
            <article class="study-path subject-inspector" data-tech={tech}>
              <h3>
                {name(tech)} · {t("school.points", { count: research[tech].points })}
              </h3>
              <SubjectDetails tech={tech} featured={featured() === tech} expanded={true} />
            </article>
          )}
        </Show>
      </Show>
      <Show when={view() === "list"}>
        <div class="tech-lines syllabus">
          <For each={branches}>
            {(root) => {
              const branch = descend(root);
              return (
                <div class="discipline" data-branch={root}>
                  <div class="branch-heading">
                    <strong>{t(`school.branch.${root}`)}</strong>
                    <span>
                      {branch.filter(learned).length} / {branch.length}
                    </span>
                  </div>
                  <For each={branch.filter((k) => showCatalog() || ready(k) || planned().includes(k))}>
                    {(tech) => {
                      const Icon = icons[tech];
                      const depth = program(tech, []).length - 1;
                      const selected = () => selection() === tech;
                      const queued = () => planned().includes(tech);
                      return (
                        <article
                          data-tech={tech}
                          classList={{
                            known: learned(tech),
                            future: !ready(tech),
                            selected: selected(),
                            queued: queued(),
                          }}
                          style={{ "--depth": depth }}
                        >
                          <Button
                            variant="ghost"
                            class="subject"
                            aria-expanded={selected()}
                            aria-label={t("school.preview", { subject: name(tech) })}
                            onClick={() => select(selected() ? null : tech)}
                          >
                            <span class="subject-icon">
                              <Icon size={18} />
                            </span>
                            <strong>{name(tech)}</strong>
                            <Show when={learned(tech)}>
                              <Check size={15} />
                            </Show>
                            <Show when={selected()} fallback={<ChevronRight size={15} />}>
                              <ChevronDown size={15} />
                            </Show>
                          </Button>
                          <SubjectDetails tech={tech} featured={featured() === tech} expanded={selected()} />
                        </article>
                      );
                    }}
                  </For>
                </div>
              );
            }}
          </For>
        </div>
      </Show>
    </>
  );
}

export function Academy(props: { quiet: boolean }) {
  const availableTrials = createMemo(() =>
    skilled(ProgressionNode.Trials)
      ? branches.filter((branch) => trials[branch].kit.every(([item]) => knownProduct(item)))
      : [],
  );
  const trialLeft = () => academy().trialUntil - district.state().cycle;
  const tutorLeft = () => academy().tutorUntil - district.state().cycle;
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
      <Show when={district.science()}>
        <h2>
          <GraduationCap size={21} />
          {t("school.title")}
          <Hint label={t("school.title")}>
            <p>{t("ops.study")}</p>
            <p>
              {t("planner.read", { count: studyGain(district.state(), 8) })}
              <Show when={skilled(ProgressionNode.Library)}> · {t("planner.library", { count: libraryRate() })}</Show>
              <Show when={skilled(ProgressionNode.Teaching)}> · {t("planner.tutor")}</Show>
            </p>
            <Show when={skilled(ProgressionNode.ResearchPlan)}>
              <p>
                {t("school.tree")} {t("school.automatic")}
              </p>
            </Show>
          </Hint>
          <small>{t("school.catalog", { current: academy().tech.length, total: techs.length })}</small>
        </h2>
        <div class="line flex-wrap">
          <strong class="reward">{t("school.points", { count: academy().points })}</strong>
          <Show when={skilled(ProgressionNode.Teaching)}>
            <Button
              size="sm"
              disabled={tutorLeft() > 0 || actor.inventory.resources().Money < 250}
              onClick={district.tutor}
            >
              {tutorLeft() > 0 ? t("school.session", { count: tutorLeft() }) : t("school.tutor")}
            </Button>
          </Show>
        </div>
        <Show when={skilled(ProgressionNode.Publishing)}>
          <div class="study-path line flex-wrap">
            <strong>
              <BookOpen size={16} />
              {t("school.path")}
              <Hint label={t("school.path")}>
                <Show
                  when={learned("library")}
                  fallback={
                    <p>
                      {learned("apprentices") ? t("school.press", { cost: district.bookCost() }) : t("school.first")}
                    </p>
                  }
                >
                  <p>{t("school.library", { amount: formatMoney(district.royaltyRate()) })}</p>
                </Show>
              </Hint>
            </strong>
          </div>
        </Show>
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
        <Show when={skilled(ProgressionNode.Teaching)}>
          <Seminars quiet={props.quiet || scholarshipOffered() || !!featuredResearch()} />
        </Show>
        <ResearchTree quiet={props.quiet} />
      </Show>
    </div>
  );
}
