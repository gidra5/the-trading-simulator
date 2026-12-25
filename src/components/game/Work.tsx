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
import { createJobs, invitations, jobs, jobSkills, shiftStudy } from "../../economy/jobs";
import { masteryCost } from "../../economy/knowledge";
import { ProgressionNode, practiceCredit, practiceGoal, type CareerPath } from "../../progression/data";
import { t } from "../../i18n/game";
import { actor, district } from "../../routes/game/state";
import { Hint } from "../../ui-kit/Hint";
import { Button } from "../../ui-kit/Button";
import { Select } from "../../ui-kit/Select";
import type { CareerJourney } from "./careerJourney";
import type { Tab } from "./Header";
import "./work.css";
import { formatAmount, formatMoney } from "./format";
import { housingStatus } from "./Household";
import { NightLine } from "./NightLine";

const { state } = district;
const icons = { papers: Newspaper, freight: Box, library: BookOpen };
type WorkProps = { office: ReturnType<typeof createJobs>; journey: CareerJourney };
const title = (path: CareerPath) => t(`progression.node.title.${path}`);
const destination = (tab: Tab | "school") => (tab === "school" ? t("ops.track.school") : t(`tabs.${tab}`));

const { progression } = actor;
const trained = progression.isComplete;
const skillCount = Object.keys(progression.graph).length;
const remainingSkills = () => skillCount - progression.completed().size;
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

export function LearningProgress(props: { journey: CareerJourney }) {
  const next = () => progression.scheduler.nodes()[0];
  const open = () => (next() ? props.journey.openSkill(next()) : props.journey.open("skills"));
  return (
    <Show when={remainingSkills() > 0}>
      <Button class="practice-strip" onClick={open} variant="ghost">
        <span class="shift-progress">
          <Show when={progression.points() < remainingSkills()} fallback={<strong>{t("planner.earned")}</strong>}>
            <strong>
              {t("planner.practice")} {progression.practice()}/{practiceGoal}
            </strong>
            <progress aria-label={t("planner.practice")} max={practiceGoal} value={progression.practice()} />
          </Show>
        </span>
        <span class="practice-plan">
          {progression.points() ? t("planner.cost", { value: progression.points() }) : t("opening.plan")}
          <ArrowRight size={15} aria-hidden="true" />
        </span>
      </Button>
    </Show>
  );
}

function reveal(id: string) {
  queueMicrotask(() => {
    const panel = document.getElementById(id);
    panel?.focus({ preventScroll: true });
    panel?.scrollIntoView({ block: "nearest" });
  });
}

function Invitation(props: WorkProps) {
  const { office, journey } = props;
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

export function Work(props: WorkProps) {
  const { office, journey } = props;
  const duty = () => state().work.duty;

  return (
    <div class="workplace">
      <Show when={!online.seat() && trained(ProgressionNode.Story) && office.story.visible()}>
        <NightLine guide={office.story} plan={journey.openSkill} />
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
        <LearningProgress journey={journey} />
        <Invitation office={office} journey={journey} />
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
                        variant={job === "papers" ? "primary" : "secondary"}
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
      </div>
      <img class="work-street" src="/first-shift.webp" alt="" draggable={false} />
    </div>
  );
}

function CareerFocus(props: WorkProps) {
  const { journey, office } = props;
  const { focus, licenses, pending } = journey;
  const points = () => district.academy().points;
  const read = (path: CareerPath) => {
    journey.pick(path);
    if (trained(ProgressionNode.Handwork)) journey.open("work");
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
          const training = () => trained(ProgressionNode.Mentoring) && district.canMaster(path);
          const onTraining = () => journey.active() === "skills" && journey.view() === "skills";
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
              <Show
                when={step().invited}
                fallback={
                  <Show when={step().progress === step().goal && !step().deal && !trained(ProgressionNode.Negotiation)}>
                    <Button size="sm" onClick={() => journey.openSkill(ProgressionNode.Negotiation)}>
                      {t("opening.unlock", { title: t("progression.node.title.Negotiation") })}
                    </Button>
                  </Show>
                }
              >
                <Button variant="primary" size="sm" onClick={() => read(path)}>
                  <Mail size={16} />
                  {t("work.read")}
                </Button>
              </Show>
              <Show when={step().unlock}>
                {(node) => (
                  <Button size="sm" onClick={() => journey.openSkill(node())}>
                    {t("opening.unlock", { title: t(`progression.node.title.${node()}`) })}
                  </Button>
                )}
              </Show>
              <Show when={step().next}>
                {(next) => (
                  <Show when={next().tab === "school" ? journey.view() !== "school" : journey.active() !== next().tab}>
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
                  variant={points() >= masteryCost ? "primary" : "secondary"}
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
  const shifts = props.office.progress;
  const pay = () => formatMoney(state().work.income);
  const home = props.office.household;
  const { active, licenses: completed } = props.journey;
  const showRecord = () => active() === "work" || active() === "skills";
  const alternate = () =>
    progression.origin() === ProgressionNode.Handwork ? ProgressionNode.Crafting : ProgressionNode.Handwork;
  const planned = () => progression.scheduler.nodes()[0];
  const showFocus = () => {
    if (props.journey.pending().length) return true;
    if (!showRecord() && active() !== "government") return false;
    if (completed().length > 1 || trained(ProgressionNode.Negotiation)) return true;
    const step = props.journey.step(props.journey.focus());
    return step.progress >= step.goal || (active() === "skills" && step.progress > 0) || step.unlock;
  };
  const goals = createMemo(() =>
    completed().filter(
      (id) =>
        (trained(ProgressionNode.Honors) &&
          (active() === "skills" || (active() === "work" && id === props.journey.focus()))) ||
        (!state().work.honors.includes(id) && props.office.earned[id]() >= props.office.targets[id]),
    ),
  );
  const duty = () => state().work.duty;
  return (
    <div class="work-record">
      <Show
        when={
          remainingSkills() > 0 &&
          (active() === "work" || active() === "crafting") &&
          (planned() || !trained(alternate()))
        }
      >
        <section class="orientation">
          <Button size="sm" onClick={() => props.journey.openSkill(planned() ?? alternate())}>
            {planned()
              ? t("opening.next", { title: t(`progression.node.title.${planned()}`) })
              : t("opening.unlock", { title: t(`progression.node.title.${alternate()}`) })}
          </Button>
          <Hint label={t("planner.points")}>
            {t("opening.how", {
              goal: practiceGoal,
              shift: practiceCredit.Handwork,
              craft: practiceCredit.Crafts,
              sale: practiceCredit.Sales,
            })}
          </Hint>
        </section>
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
        <Invitation office={props.office} journey={props.journey} />
      </Show>
      <Show when={completed().length && showFocus()}>
        <CareerFocus journey={props.journey} office={props.office} />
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
            <Button variant="primary" onClick={props.succeed}>
              {t("work.retire", { grant: formatMoney(50 * district.nextLegacy()) })}
            </Button>
          </Show>
          <For each={goals()}>
            {(id) => {
              const done = () => state().work.honors.includes(id);
              const goal = props.office.targets[id];
              const value = () => Math.min(goal, props.office.earned[id]());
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
                        onClick={() =>
                          trained(ProgressionNode.Honors)
                            ? props.office.award(id)
                            : props.journey.openSkill(ProgressionNode.Honors)
                        }
                      >
                        {trained(ProgressionNode.Honors)
                          ? t("work.collect")
                          : t("opening.unlock", { title: t("progression.node.title.Honors") })}
                      </Button>
                    </Show>
                  </Show>
                </article>
              );
            }}
          </For>
        </section>
      </Show>
      <Show when={active() !== "work" && duty()}>
        {(job) => (
          <section>
            <div class="kicker">
              <BriefcaseBusiness size={16} />
              {t("work.returns")}
            </div>
            <b>
              {t(`work.job.${job()}`)} · {formatMoney(props.office.pay(job()))}
            </b>
            <Button size="sm" onClick={() => props.office.clock(null)}>
              {t("work.leave")}
            </Button>
          </section>
        )}
      </Show>
    </div>
  );
}
