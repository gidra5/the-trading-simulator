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
  Check,
  Clock3,
  Newspaper,
  Star,
} from "lucide-solid";
import { createMemo, For, Show } from "solid-js";
import { createJobs, invitations, jobs, requiredShifts, shiftStudy } from "../../economy/jobs";
import { masteryCost } from "../../economy/knowledge";
import { careerPaths, ProgressionNode, type CareerPath } from "../../progression/data";
import { t } from "../../i18n/game";
import { actor, district } from "../../routes/game/state";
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
type WorkProps = { office: ReturnType<typeof createJobs>; career: () => void; journey: CareerJourney };
const title = (path: CareerPath) => t(`progression.node.title.${path}`);
const destination = (tab: Tab | "school") => (tab === "school" ? t("ops.track.school") : t(`tabs.${tab}`));

function reveal(id: string) {
  queueMicrotask(() => {
    const panel = document.getElementById(id);
    panel?.focus({ preventScroll: true });
    panel?.scrollIntoView({ block: "nearest" });
  });
}

export function Work(props: WorkProps) {
  const { office, journey } = props;
  const earned = journey.licenses;
  const letter = () => journey.pending().find((id) => id === journey.focus()) ?? journey.pending()[0];
  const shifts = office.progress;
  const duty = () => state().work.duty;
  const milestone = () =>
    shifts() < requiredShifts.freight ? "freight" : shifts() < requiredShifts.library ? "library" : "license";
  const goals = { ...requiredShifts, license: 10 };
  const target = () => goals[milestone()];
  const stamp = () => state().work.income;
  return (
    <div class="workplace">
      <div class="morning">
        <img src="/first-shift.webp" alt="" draggable={false} />
        <div>
          <div class="kicker">{t("work.street")}</div>
          <h1>{t(shifts() >= 10 ? "work.day" : "work.title")}</h1>
          <p>{t(shifts() >= 10 ? "work.later" : "work.intro")}</p>
        </div>
      </div>
      <Show when={!online.seat() && office.story.visible()}>
        <NightLine guide={office.story} />
      </Show>
      <div class="job-board">
        <div class="line">
          <h2>{t(district.employed() ? "deals.myShift" : "work.board")}</h2>
          <Show when={shifts() >= 10}>
            <Button
              class="career-shortcut"
              size="sm"
              onClick={() => (earned().length ? reveal("career-focus") : props.career())}
            >
              {t(earned().length ? "work.focus" : "work.choose")}
            </Button>
          </Show>
        </div>
        <Show when={!earned().length}>
          <div class="shift-progress" aria-live="polite">
            <div class="line">
              <strong>{t(`work.unlock.${milestone()}`)}</strong>
              <span>{t("work.shifts", { count: Math.min(shifts(), target()), goal: target() })}</span>
            </div>
            <progress max={target()} value={shifts()} aria-label={t(`work.unlock.${milestone()}`)} />
          </div>
        </Show>
        <Show keyed when={letter()}>
          {(id) => (
            <section class="work-invite" id="career-letter" tabIndex={-1} aria-labelledby="career-sender">
              <h3 id="career-sender">
                <Mail size={18} />
                {t(`mail.from.${id}`)}
              </h3>
              <Show when={journey.pending().length > 1}>
                <Select
                  aria-label={t("work.letters")}
                  value={id}
                  options={journey.pending().map((value) => ({ value, label: title(value) }))}
                  onChange={(event) => journey.pick(event.currentTarget.value as CareerPath)}
                />
              </Show>
              <p>{t(`mail.story.${id}`)}</p>
              <small>{t("mail.choose")}</small>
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
                <b>{t(`mail.effect.${id}`)}</b>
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
        <Show when={!district.employed()} fallback={<ContractShift />}>
          <For each={jobs}>
            {(job) => {
              const Icon = icons[job];
              const ongoing = () => duty() === job;
              const bonus = () => office.premium() === job;
              return (
                <Show when={shifts() >= requiredShifts[job]}>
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
                      </h3>
                      <p>{t(`work.hint.${job}`, { points: studyGain(district.state(), shiftStudy(job, district)) })}</p>
                    </div>
                    <div class="job-actions">
                      <Show when={shifts() >= 3}>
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
          <Show when={shifts() >= 3}>
            <div class="work-status">
              <BriefcaseBusiness size={19} />
              <div>
                <b>{duty() ? t("work.clocked", { job: t(`work.job.${duty()!}`) }) : t("work.auto")}</b>
                <p>{t(duty() ? "work.time" : "work.note")}</p>
              </div>
              <span class="wages-total">{formatMoney(stamp())}</span>
            </div>
          </Show>
        </Show>
      </div>
    </div>
  );
}

function CareerFocus(props: Pick<WorkProps, "journey" | "office">) {
  const { journey, office } = props;
  const { focus, licenses, pending } = journey;
  const points = () => district.academy().points;
  const read = (path: CareerPath) => {
    journey.pick(path);
    journey.open("work");
    reveal("career-letter");
  };
  const options = createMemo(() =>
    licenses().map((value) => ({
      value,
      label: office.invited(value) ? t("work.unread", { name: title(value) }) : title(value),
    })),
  );
  return (
    <section class="career-focus" id="career-focus" tabIndex={-1} aria-label={t("work.focus")}>
      <div class="kicker">
        <BriefcaseBusiness size={16} />
        {t("work.focus")}
      </div>
      <Show when={licenses().length > 1} fallback={<h3>{title(focus())}</h3>}>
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
          const training = () => district.canMaster(path);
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
                        <br />
                        {t(`mail.effect.${path}`)}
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
              <Show when={step().invited}>
                <Button variant="primary" size="sm" onClick={() => read(path)}>
                  <Mail size={16} />
                  {t("work.read")}
                </Button>
              </Show>
              <Show when={step().next}>
                {(next) => (
                  <>
                    <p>{next().hint}</p>
                    <Show
                      when={next().tab === "school" ? journey.view() !== "school" : journey.active() !== next().tab}
                    >
                      <Button size="sm" onClick={() => journey.open(next().tab)}>
                        {t("work.visit", { place: destination(next().tab) })}
                        <ArrowRight size={15} />
                      </Button>
                    </Show>
                  </>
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

export function TimeCard(props: WorkProps & { inCareer: boolean; succeed: () => void }) {
  const shifts = props.office.progress;
  const pay = () => formatMoney(state().work.income);
  const home = props.office.household;
  const completed = props.journey.licenses;
  const step = () =>
    shifts() >= 10
      ? "choose"
      : shifts() >= 6
        ? "study"
        : shifts() >= 3
          ? "steady"
          : shifts() === 0
            ? "intro"
            : "papers";
  const shortfall = () =>
    Math.min(
      ...careerPaths.filter((key) => !completed().includes(key)).map((key) => actor.progression.price(key).Money!),
    ) - actor.inventory.resources().Money;
  const duty = () => state().work.duty;
  return (
    <div class="work-record">
      <section class="time-card">
        <header>
          <span>{t("work.timecard")}</span>
          <Clock3 size={20} />
        </header>
        <strong>
          {t(shifts() === 1 ? "work.recordSingle" : "work.record", { name: state().campaign.name, shifts: shifts() })}
        </strong>
        <Show when={!completed().length}>
          <div class="punches" aria-hidden="true">
            <For each={Array.from({ length: 10 }, (_, i) => i)}>
              {(i) => <i classList={{ punched: shifts() > i }}>{shifts() > i ? <Check size={18} /> : i + 1}</i>}
            </For>
          </div>
        </Show>
        <div class="line">
          <span>{t("work.paid")}</span>
          <b>{pay()}</b>
        </div>
        <Show when={shifts() >= 6}>
          <div class="line">
            <span>{t("work.study")}</span>
            <b>{district.academy().points}</b>
          </div>
        </Show>
        <Show when={home.visible()}>
          <small class="home-notice">
            <Show when={home.read().house} fallback={t("house.offer")}>
              {home.remaining() ? housingStatus() : t("house.empty")}
            </Show>
          </small>
        </Show>
      </section>
      <Show when={!completed().length && !district.employed() && district.settling()}>
        <section class="orientation" aria-live="polite">
          <div class="kicker">
            <Clock3 size={16} />
            {t(duty() ? "guide.auto" : "guide.safe")}
          </div>
          <p>{t(`guide.${step()}`)}</p>
        </section>
      </Show>
      <Show when={completed().length}>
        <CareerFocus journey={props.journey} office={props.office} />
      </Show>
      <Show when={completed().length || shifts() >= 10}>
        <section>
          <div class="kicker">
            <BadgeCheck size={18} />
            {t(completed().length ? "work.stamps" : "work.training")}
          </div>
          <Show when={shifts() >= 10} fallback={<p>{t("work.first")}</p>}>
            <Show when={completed().length} fallback={<p>{t("work.ready")}</p>}>
              <p>{t(online.seat() ? "deals.career" : district.builder() ? "work.practice" : "work.mission")}</p>
              <Show when={!online.seat() && !district.builder() && state().work.honors.length}>
                <Button variant="primary" onClick={props.succeed}>
                  {t("work.retire", { grant: formatMoney(50 * district.nextLegacy()) })}
                </Button>
              </Show>
              <For each={completed()}>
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
                        <small>{t(`work.honor.${id}`)}</small>
                        <Show
                          when={value() === goal}
                          fallback={<progress value={value()} max={goal} aria-label={t(`work.honor.${id}`)} />}
                        >
                          <Button size="sm" onClick={() => props.office.award(id)}>
                            {t("work.collect")}
                          </Button>
                        </Show>
                      </Show>
                    </article>
                  );
                }}
              </For>
            </Show>
            <Show when={completed().length < careerPaths.length && !props.inCareer}>
              <Show when={shortfall() > 0}>
                <small>{t("work.short", { amount: formatMoney(shortfall()) })}</small>
              </Show>
              <Button variant={completed().length ? "secondary" : "primary"} onClick={props.career}>
                {t(completed().length ? "work.more" : "work.choose")}
              </Button>
            </Show>
          </Show>
        </section>
      </Show>
      <Show when={duty()}>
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
