import { studyGain } from "../../economy/campaign";
import { online } from "../../partners/online";
import { ContractShift } from "../../partners/Contracts";
import {
  ArrowRight,
  Mail,
  BadgeCheck,
  BookOpen,
  Box,
  BriefcaseBusiness,
  Sprout,
  Clock3,
  Newspaper,
  Star,
} from "lucide-solid";
import { createMemo, For, Show } from "solid-js";
import { invitations, jobs, jobSkills, shiftStudy, type Job } from "../../economy/jobs";
import { masteryCost } from "../../economy/knowledge";
import { Resource } from "../../economy/inventory";
import { ProgressionNode, type CareerPath } from "../../progression/data";
import { t } from "../../i18n/game";
import { actor, district, economy } from "../../routes/game/state";
import { Hint } from "../../ui-kit/Hint";
import { Button } from "../../ui-kit/Button";
import { Select } from "../../ui-kit/Select";
import {
  councilPrimary,
  featuredResearch,
  honorReady,
  readySeminars,
  scholarshipOffered,
  subviewAttention,
} from "./attention";
import type { Tab } from "./Header";
import "./work.css";
import { formatAmount, formatMoney } from "./format";
import { housingStatus } from "./Household";
import { FocusCard, type Focus } from "./FocusCard";
import { LearningProgress } from "./SkillRequirements";
import { NightLine } from "./NightLine";

const { state } = district;
const icons = { papers: Newspaper, freight: Box, library: BookOpen };
const { office } = economy;
const title = (path: CareerPath) => t(`progression.node.title.${path}`);
const destination = (tab: Tab | "school") => (tab === "school" ? t("ops.track.school") : t(`tabs.${tab}`));

const { progression } = actor;
const trained = progression.isComplete;
const firstTrades = [ProgressionNode.Handwork, ProgressionNode.Crafting] as const;
type FirstSkill = (typeof firstTrades)[number];

export function FirstTrade(props: { choose: (node: FirstSkill) => void }) {
  return (
    <div class="first-trade">
      <div class="morning">
        <img src="/first-shift.webp" alt="" draggable={false} />
        <div>
          <div class="first-question">
            <h1>{t("opening.title")}</h1>
            <Hint label={t("opening.title")}>
              <For each={firstTrades}>
                {(node) => (
                  <p>
                    <strong>{t(`opening.pick.${node}`)}</strong>
                    <br />
                    {t(`opening.offer.${node}`)}
                  </p>
                )}
              </For>
              <p>{t("opening.change")}</p>
            </Hint>
          </div>
        </div>
      </div>
      <div class="first-offers">
        <For each={firstTrades}>
          {(node) => {
            const Icon = node === ProgressionNode.Handwork ? Newspaper : Sprout;
            return (
              <Button
                class="first-offer"
                data-trade={node}
                aria-label={t(`opening.pick.${node}`)}
                aria-describedby={`offer-${node}`}
                onClick={() => props.choose(node)}
              >
                <span class="field-stamp">
                  <Icon size={24} aria-hidden="true" />
                </span>
                <span>
                  <b>{t(`opening.pick.${node}`)}</b>
                  <small id={`offer-${node}`}>
                    {t(node === ProgressionNode.Handwork ? "work.job.papers" : "economy.needs.make.Food")}
                  </small>
                </span>
                <ArrowRight size={20} aria-hidden="true" />
              </Button>
            );
          }}
        </For>
      </div>
    </div>
  );
}

function reveal(id: string) {
  queueMicrotask(() => {
    const panel = document.getElementById(id);
    panel?.focus({ preventScroll: true });
    panel?.scrollIntoView({ block: "nearest" });
  });
}

// The job board and time card share one primary action, even when both are visible.
export function createWorkRecord(focus: Focus) {
  const { journey } = focus;
  const { active, licenses, pending } = journey;
  const started = () =>
    office.progress() > 0 ||
    progression.metrics().Crafts > 0 ||
    licenses().length > 1 ||
    trained(ProgressionNode.Entrepreneur);
  const showRecord = () => active() === "work" || active() === "skills";
  const showFocus = () =>
    !!pending().length ||
    ((showRecord() || active() === "government") && (licenses().length > 1 || trained(ProgressionNode.Negotiation)));
  const goals = createMemo(() =>
    trained(ProgressionNode.Honors)
      ? licenses().filter(
          (id) => active() === "skills" || (active() === "work" && id === journey.focus()) || honorReady(id),
        )
      : [],
  );
  const claimable = createMemo(() => goals().find(honorReady));
  const suggested = (tab: Tab | "school") => {
    const action = started() && focus.action();
    return action && (action.kind === "tab" ? action.tab === tab : action.kind === "school" && tab === "school");
  };
  const showRead = () =>
    pending().includes(journey.focus()) && (!suggested("work") || journey.focus() !== pending()[0]);
  const training = () => trained(ProgressionNode.Mentoring) && district.canMaster(journey.focus());
  const onTraining = () => active() === "skills" && journey.view() === "skills";
  const showStory = () =>
    active() === "work" && !online.seat() && trained(ProgressionNode.Story) && office.story.visible();
  const primary = createMemo(() => {
    if (!["work", "skills", "government"].includes(active()) || (started() && focus.direct())) return;
    if (
      active() === "skills" &&
      (subviewAttention.licenses() ||
        scholarshipOffered() ||
        economy.canApprentice() ||
        (journey.view() === "school" && (readySeminars() > 0 || !!featuredResearch())))
    )
      return;
    if (active() === "government" && councilPrimary()) return;
    if (pending().length && (active() === "work" || !trained(ProgressionNode.Handwork))) return "invitation";
    if (showStory() && office.story.available() && (office.story.canAid() || office.story.canSignOff())) return "story";
    if (claimable()) return claimable();
    if (showFocus() && licenses().length) {
      if (showRead()) return "read";
      if (training() && !onTraining() && district.academy().points >= masteryCost) return "mastery";
    }
    return "shift";
  });
  return {
    focus,
    started,
    showRecord,
    showFocus,
    goals,
    suggested,
    showRead,
    training,
    onTraining,
    showStory,
    primary,
  };
}

type WorkProps = { record: ReturnType<typeof createWorkRecord> };

function Invitation(props: WorkProps) {
  const {
    focus: { journey },
    primary,
  } = props.record;
  const letter = () => journey.pending().find((id) => id === journey.focus()) ?? journey.pending()[0];
  return (
    <Show keyed when={letter()}>
      {(id) => (
        <section class="work-invite" id="career-letter" tabIndex={-1} aria-labelledby="career-sender">
          <h3 id="career-sender">
            <Mail size={18} />
            {t(`mail.from.${id}`)}
            <Hint label={t(`mail.from.${id}`)}>{t(`mail.story.${id}`)}</Hint>
          </h3>
          <Show when={journey.pending().length > 1}>
            <Select
              aria-label={t("work.letters")}
              value={id}
              options={journey.pending().map((value) => ({ value, label: title(value) }))}
              onChange={(event) => journey.pick(event.currentTarget.value as CareerPath)}
            />
          </Show>
          <div>
            <Button
              size="sm"
              variant={primary() === "invitation" ? "primary" : "secondary"}
              attention={primary() === "invitation" ? "ready" : undefined}
              onClick={() => {
                journey.pick(id);
                office.reply(id, "partner");
              }}
            >
              {t("mail.partner")}
            </Button>
            <b>
              {t("mail.duration")} · {t(`mail.effect.${id}`)}
            </b>
            <Button
              size="sm"
              variant="secondary"
              disabled={actor.inventory.circulation.balance("employers") < invitations[id].check}
              onClick={() => {
                journey.pick(id);
                office.reply(id, "cash");
              }}
            >
              {t("mail.cash", { amount: formatMoney(invitations[id].check) })}
            </Button>
          </div>
          <Show when={actor.inventory.circulation.balance("employers") < invitations[id].check}>
            <small>{t("work.checkWait")}</small>
          </Show>
        </section>
      )}
    </Show>
  );
}

export function Work(props: WorkProps & { bestJob: Job | undefined; onLearn: (node: ProgressionNode) => void }) {
  const {
    focus: { journey },
    primary,
    showStory,
  } = props.record;
  const duty = () => state().work.duty;
  const foodPrice = () => district.quoteTrade(Resource.Food, 1, "sale").price;
  const food = () => actor.inventory.resources().Food;

  return (
    <div class="workplace">
      <Show when={showStory()}>
        <NightLine guide={office.story} quiet={primary() !== "story"} />
      </Show>
      <div class="job-board">
        <Show when={district.employed() || journey.licenses().length > 1 || trained(ProgressionNode.Freight)}>
          <div class="line">
            <h2>{t(district.employed() ? "deals.myShift" : "work.board")}</h2>
            <Show when={journey.licenses().length > 1}>
              <Button class="career-shortcut" size="sm" onClick={() => reveal("career-focus")}>
                {t("work.focus")}
              </Button>
            </Show>
          </div>
        </Show>
        <LearningProgress
          journey={journey}
          branch={ProgressionNode.Handwork}
          quiet={props.record.started()}
          onLearn={props.onLearn}
        />
        <Invitation record={props.record} />
        <Show when={!district.employed()} fallback={<ContractShift />}>
          <For each={jobs}>
            {(job) => {
              const Icon = icons[job];
              const ongoing = () => duty() === job;
              const bonus = () => office.premium() === job;
              return (
                <Show when={trained(jobSkills[job])}>
                  <article data-job={job} classList={{ working: ongoing() }}>
                    <div class="field-stamp">
                      <Icon size={28} />
                    </div>
                    <div class="job-description">
                      <h3>
                        {t(`work.job.${job}`)}
                        <Show when={bonus()}>
                          <span>
                            <Star size={12} />
                            {t("work.offer")}
                          </span>
                        </Show>
                        <Hint label={t(`work.job.${job}`)}>
                          {t(`work.hint.${job}`, { points: studyGain(district.state(), shiftStudy(job, district)) })}
                        </Hint>
                      </h3>
                    </div>
                    <div class="job-actions">
                      <Show when={trained(ProgressionNode.Duty)}>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-pressed={ongoing()}
                          disabled={!ongoing() && !office.canWork(job)}
                          onClick={() => office.clock(ongoing() ? null : job)}
                        >
                          <Clock3 size={15} />
                          {t(ongoing() ? "work.leave" : "work.duty")}
                        </Button>
                      </Show>
                      <Button
                        variant={primary() === "shift" && job === props.bestJob ? "primary" : "secondary"}
                        disabled={!office.canWork(job)}
                        onClick={() => office.shift(job)}
                      >
                        {t("work.shift")} <b>{t("work.gain", { amount: formatMoney(office.pay(job)) })}</b>
                      </Button>
                    </div>
                  </article>
                </Show>
              );
            }}
          </For>
          <Show when={trained(ProgressionNode.Duty)}>
            <div class="work-status">
              <BriefcaseBusiness size={19} />
              <b>{duty() ? t("work.clocked", { job: t(`work.job.${duty()!}`) }) : t("work.auto")}</b>
              <Hint label={t("work.auto")}>{t("work.time")}</Hint>
            </div>
          </Show>
        </Show>
        <div class="shift-sale">
          <b>
            {t("resource.Food")} · {formatAmount(food())}
          </b>
          <Button
            class="cash-sale"
            size="sm"
            aria-label={t("ops.sellDirect", { item: t("resource.Food"), price: formatMoney(foodPrice()) })}
            disabled={food() < 1 || actor.inventory.circulation.balance("wholesale") < foodPrice()}
            onClick={() => district.trade(Resource.Food, 1, "sale")}
          >
            {t("city.sell", { count: 1, price: formatMoney(foodPrice()) })}
          </Button>
        </div>
      </div>
      <img class="work-street" src="/first-shift.webp" alt="" draggable={false} />
    </div>
  );
}

function CareerFocus(props: WorkProps) {
  const {
    focus: { journey },
    primary,
    suggested,
    showRead,
    training,
    onTraining,
  } = props.record;
  const { focus, licenses, pending } = journey;
  const points = () => district.academy().points;
  const read = (path: CareerPath) => {
    if (trained(ProgressionNode.Handwork)) journey.open("work");
    journey.pick(path);
    reveal("career-letter");
  };
  const options = createMemo(() =>
    licenses().map((value) => ({
      value,
      label: pending().includes(value) ? t("work.unread", { name: title(value) }) : title(value),
    })),
  );
  return (
    <section class="career-focus" id="career-focus" tabIndex={-1} aria-label={t("work.focus")}>
      <div class="kicker">
        <BriefcaseBusiness size={16} />
        {licenses().length > 1 ? t("work.focus") : title(focus())}
        <Show when={journey.step(focus()).next}>{(next) => <Hint label={title(focus())}>{next().hint}</Hint>}</Show>
      </div>
      <Show when={licenses().length > 1}>
        <Select
          aria-label={t("work.focus")}
          value={focus()}
          options={options()}
          onChange={(event) => journey.pick(event.currentTarget.value as CareerPath)}
        />
      </Show>
      <Show keyed when={focus()}>
        {(path) => {
          const step = createMemo(() => journey.step(path));
          const sender = () => t(`mail.from.${path}`);
          return (
            <>
              <Show
                when={!step().deal}
                fallback={
                  <small class="seal">
                    {step().deal === "partner" ? (
                      <span>
                        {t("work.partner", { name: sender() })}
                        <Hint label={sender()}>{t(`mail.effect.${path}`)}</Hint>
                      </span>
                    ) : (
                      t("mail.paid", { amount: formatMoney(invitations[path].check) })
                    )}
                  </small>
                }
              >
                <div class="career-letter-progress">
                  <b>{t("work.letter", { name: sender() })}</b>
                  <div>
                    <small>{t(`work.metric.${path}`)}</small>
                    <strong>
                      {step().progress} / {step().goal}
                    </strong>
                  </div>
                  <progress value={step().progress} max={step().goal} aria-label={t(`work.metric.${path}`)} />
                </div>
              </Show>
              <Show when={showRead()}>
                <Button
                  size="sm"
                  variant={primary() === "read" ? "primary" : "secondary"}
                  attention={primary() === "read" ? "ready" : undefined}
                  onClick={() => read(path)}
                >
                  <Mail size={16} />
                  {t("work.read")}
                </Button>
              </Show>
              <Show when={step().next}>
                {(next) => (
                  <Show
                    when={
                      !suggested(next().tab) &&
                      (next().tab === "school" ? journey.view() !== "school" : journey.active() !== next().tab)
                    }
                  >
                    <Button size="sm" onClick={() => journey.open(next().tab)}>
                      {t("work.visit", { place: destination(next().tab) })}
                      <ArrowRight size={15} />
                    </Button>
                  </Show>
                )}
              </Show>
              <Show when={training() && !onTraining()}>
                <Button
                  size="sm"
                  variant={primary() === "mastery" ? "primary" : "secondary"}
                  attention={primary() === "mastery" ? "ready" : undefined}
                  onClick={() => journey.open("training")}
                >
                  <BookOpen size={16} />
                  {points() >= masteryCost
                    ? t("work.specialize", { cost: masteryCost })
                    : t("work.trainingProgress", { points: formatAmount(points()), cost: masteryCost })}
                </Button>
              </Show>
              <Show when={district.academy().mastery[path]}>
                {(track) => (
                  <small class="seal">
                    <BadgeCheck size={16} />
                    {t(`mastery.${track()}.${path}`)}
                  </small>
                )}
              </Show>
              <Show
                when={
                  trained(jobSkills.library) &&
                  office.canWork("library") &&
                  ((training() && points() < masteryCost) || (path === ProgressionNode.Science && step().next))
                }
              >
                <Button size="sm" onClick={() => office.shift("library")}>
                  {t("work.studyShift", { points: studyGain(state(), shiftStudy("library", district)) })}
                </Button>
              </Show>
              <Show when={pending().length && !step().invited}>
                <Button size="sm" onClick={() => read(pending()[0])}>
                  <Mail size={16} />
                  {t("work.unread", { name: title(pending()[0]) })}
                </Button>
              </Show>
            </>
          );
        }}
      </Show>
    </section>
  );
}

export function TimeCard(props: WorkProps & { succeed: () => void }) {
  const { focus, started, showRecord, showFocus, goals, primary } = props.record;
  const { active, licenses: completed } = focus.journey;
  const shifts = office.progress;
  const pay = () => formatMoney(state().work.income);
  const home = office.household;
  const duty = () => state().work.duty;
  return (
    <div class="work-record">
      <Show when={started()}>
        <FocusCard focus={focus} />
      </Show>
      <Show when={showRecord() && trained(ProgressionNode.Handwork) && shifts() > 0}>
        <section class="time-card">
          <header>
            <span>{t("work.timecard")}</span>
            <Clock3 size={20} />
          </header>
          <strong>
            {t(shifts() === 1 ? "work.recordSingle" : "work.record", { name: state().campaign.name, shifts: shifts() })}
          </strong>
          <div class="line">
            <span>{t("work.paid")}</span>
            <b>{pay()}</b>
          </div>
          <Show when={trained(ProgressionNode.Science) || trained(ProgressionNode.Library)}>
            <div class="line">
              <span>{t("work.study")}</span>
              <b>{district.academy().points}</b>
            </div>
          </Show>
          <Show when={trained(ProgressionNode.Housing) && home.read().house}>
            <small class="home-notice">{home.remaining() ? housingStatus() : t("house.empty")}</small>
          </Show>
        </section>
      </Show>
      <Show when={!trained(ProgressionNode.Handwork)}>
        <Invitation record={props.record} />
      </Show>
      <Show when={completed().length && showFocus()}>
        <CareerFocus record={props.record} />
      </Show>
      <Show when={goals().length}>
        <section>
          <div class="kicker">
            <BadgeCheck size={18} />
            {t("work.stamps")}
            <Hint label={t("work.stamps")}>
              <p>{t(online.seat() ? "deals.career" : district.builder() ? "work.practice" : "work.mission")}</p>
              <For each={goals()}>
                {(id) => (
                  <p>
                    <strong>{title(id)}</strong>
                    <br />
                    {t(`work.honor.${id}`)}
                  </p>
                )}
              </For>
            </Hint>
          </div>
          <Show when={!online.seat() && !district.builder() && state().work.honors.length}>
            <Button onClick={props.succeed}>
              {t("work.retire", { grant: formatMoney(50 * district.nextLegacy()) })}
            </Button>
          </Show>
          <For each={goals()}>
            {(id) => {
              const done = () => state().work.honors.includes(id);
              const honorPrimary = () => primary() === id;
              const goal = office.targets[id];
              const value = () => Math.min(goal, office.earned[id]());
              return (
                <article class="career-goal" data-honor={id}>
                  <div class="line">
                    <strong>{t(`progression.node.title.${id}`)}</strong>
                    <Show
                      when={done()}
                      fallback={
                        <span>
                          {value()} / {goal}
                        </span>
                      }
                    >
                      <span class="seal">
                        <BadgeCheck size={16} />
                        {t("work.master")}
                      </span>
                    </Show>
                  </div>
                  <Show when={!done()}>
                    <Show
                      when={value() === goal}
                      fallback={<progress value={value()} max={goal} aria-label={t(`work.honor.${id}`)} />}
                    >
                      <Button
                        size="sm"
                        variant={honorPrimary() ? "primary" : "secondary"}
                        attention={honorPrimary() ? "ready" : undefined}
                        onClick={() => office.award(id)}
                      >
                        {t("work.collect")}
                      </Button>
                    </Show>
                  </Show>
                </article>
              );
            }}
          </For>
        </section>
      </Show>
      <Show when={active() !== "work" && trained(ProgressionNode.Duty) && duty()}>
        {(job) => (
          <section>
            <div class="kicker">
              <BriefcaseBusiness size={16} />
              {t("work.returns")}
            </div>
            <b>
              {t(`work.job.${job()}`)} · {formatMoney(office.pay(job()))}
            </b>
            <Button size="sm" onClick={() => office.clock(null)}>
              {t("work.leave")}
            </Button>
          </section>
        )}
      </Show>
    </div>
  );
}
