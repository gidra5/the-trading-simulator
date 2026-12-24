import { studyGain } from "../../economy/campaign";
import { online } from "../../partners/online";
import { ContractShift } from "../../partners/Contracts";
import { Mail, BadgeCheck, BookOpen, Box, BriefcaseBusiness, Check, Clock3, Newspaper, Star } from "lucide-solid";
import { createMemo, For, Show } from "solid-js";
import { createJobs, invitations, jobs, requiredShifts, shiftStudy } from "../../economy/jobs";
import { careerPaths, ProgressionNode } from "../../progression/data";
import { t } from "../../i18n/game";
import { actor, district } from "../../routes/game/state";
import { Button } from "../../ui-kit/Button";
import "./work.css";
import { formatMoney } from "./format";
import { housingStatus } from "./Household";
import { NightLine } from "./NightLine";

const { state } = district;
const icons = { papers: Newspaper, freight: Box, library: BookOpen };
type WorkProps = { office: ReturnType<typeof createJobs>; career: () => void };
const earned = () => careerPaths.filter(actor.progression.isComplete);

export function Work(props: WorkProps) {
  const office = props.office;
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
          <Show when={shifts() >= 10 && earned().length < careerPaths.length}>
            <Button class="career-shortcut" size="sm" onClick={props.career}>
              {t(earned().length ? "work.more" : "work.choose")}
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
        <Show keyed when={careerPaths.find(office.invited)}>
          {(id) => (
            <section class="work-invite">
              <h3>
                <Mail size={18} />
                {t(`mail.from.${id}`)}
              </h3>
              <p>{t(`mail.story.${id}`)}</p>
              <small>{t("mail.choose")}</small>
              <div>
                <Button size="sm" onClick={() => office.reply(id, "partner")}>
                  {t("mail.partner")}
                </Button>
                <b>{t(`mail.effect.${id}`)}</b>
                <Button size="sm" variant="secondary" onClick={() => office.reply(id, "cash")}>
                  {t("mail.cash", { amount: formatMoney(invitations[id].check) })}
                </Button>
              </div>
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

export function TimeCard(props: WorkProps & { inCareer: boolean; succeed: () => void }) {
  const shifts = props.office.progress;
  const pay = () => formatMoney(state().work.income);
  const home = props.office.household;
  const completed = createMemo(earned);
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
  const guidance = () => {
    const first = completed()[0];
    if (!first) return t(`guide.${step()}`);
    if (first === ProgressionNode.Government) {
      const session = state().council;
      if (session.due) return t("council.guide.wait");
      if (session.hearing === 3) return t("council.guide.vote");
      if (session.ticket) return t("council.guide.hearing");
      if (session.wins) return t("council.guide.second");
    }
    return t(`guide.${first}`);
  };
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
      <Show when={!district.employed() && !district.builder() && district.settling()}>
        <section class="orientation" aria-live="polite">
          <div class="kicker">
            <Clock3 size={16} />
            {t(duty() ? "guide.auto" : "guide.safe")}
          </div>
          <p>{guidance()}</p>
        </section>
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
                      <Show when={state().work.deals[id]}>
                        {(choice) => (
                          <small class="seal">
                            {choice() === "partner"
                              ? t(`mail.effect.${id}`)
                              : t("mail.paid", { amount: formatMoney(invitations[id].check) })}
                          </small>
                        )}
                      </Show>
                      <Show when={district.canMaster(id)}>
                        <small>{t("mastery.training")}</small>
                      </Show>
                      <Show when={district.academy().mastery[id]}>
                        {(track) => <small class="seal">{t(`mastery.${track()}.${id}`)}</small>}
                      </Show>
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
