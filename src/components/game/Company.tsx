import { For, Match, Show, Switch, createMemo, createSignal, type Signal } from "solid-js";
import { BadgeCheck, Clock3, Landmark, Shuffle } from "lucide-solid";
import {
  companyBenefits,
  profitShares,
  roles,
  wages,
  projects,
  progressBid,
  type Role,
  type Project,
} from "../../economy/company";
import { cycleMs, goods, type Cargo } from "../../economy/district";
import { Resource } from "../../economy/inventory";
import { t } from "../../i18n/game";
import { actor, district, time } from "../../routes/game/state";
import { Button } from "../../ui-kit/Button";
import { Checkbox } from "../../ui-kit/Checkbox";
import { Radio } from "../../ui-kit/Radio";
import { Hint } from "../../ui-kit/Hint";
import { Field } from "../../ui-kit/Field";
import { TextInput } from "../../ui-kit/TextInput";
import { Stock } from "./EconomyBody";
import { subviewAttention } from "./attention";
import { ProgressionNode as N } from "../../progression/data";
import { formatMoney } from "./format";
import "./operations.css";
import "./company.css";

const { company, hired } = district;
const { resources } = actor.inventory;
const portraits = {
  engineer: { background: "#7ab8b7", skin: "#f9ba80", shade: "#c27c55", coat: "#394d69" },
  agent: { background: "#cf875f", skin: "#d88c5f", shade: "#a35640", coat: "#345c5f" },
  dispatcher: { background: "#8b9bc3", skin: "#ad653f", shade: "#743a32", coat: "#9b473b" },
};
function StaffPortrait(props: { role: Role }) {
  const role = props.role;
  const { background, skin, shade, coat } = portraits[role];
  return (
    <svg class="staff-portrait" viewBox="0 0 96 112" aria-hidden="true">
      <path d="M0 0h96v112H0z" fill={background} />
      <circle cx="46" cy="50" r="37" fill="#ffd782" />
      <path d="M0 86h12V63h7V49l12-3 5 41H58V67h10V50h6V38h6v12h6v21h10v45H0" fill="#193b50" opacity=".42" />
      <g fill="#203044">
        <Switch>
          <Match when={role === "engineer"}>
            <path d="M30 36Q8 58 24 74L14 86Q37 92 44 74L56 80Q86 78 69 44Z" />
          </Match>
          <Match when={role === "dispatcher"}>
            <path d="M16 59Q5 53 17 42 13 30 25 26 19 14 33 12 48 3 55 15 71 8 74 25 86 31 80 46 95 59 81 63 89 78 68 80H30Q14 75 16 59" />
          </Match>
          <Match when={role === "agent"}>
            <path d="M23 41Q20 21 41 21 82 20 70 60L48 70 26 62" />
          </Match>
        </Switch>
      </g>
      <path d="M38 61V79L20 89V112H76V89L57 77V58" fill={skin} />
      <path d="M38 61V76L57 82V58" fill={shade} />
      <path d="M28 37Q37 21 61 33L68 45V55Q68 67 52 73L45 74Q31 70 28 59L26 48Z" fill={skin} />
      <path d="M51 31L62 30 68 41V56Q68 70 46 74L41 72Q55 71 58 60L57 42" fill={shade} />
      <path d="M28 51Q18 43 23 56L30 59M67 52Q76 43 72 56L65 60" fill={skin} />
      <path
        d="M32 46l8-2m10-1 9 2m-21 4v3m17-3v3"
        fill="none"
        stroke="#293442"
        stroke-width="2.8"
        stroke-linecap="round"
      />
      <path d="M46 49l-4 9 6 1" stroke="#814439" fill="none" stroke-width="1.5" />
      <path d="M40 63q6 5 13-1" stroke="#713936" stroke-width="2.3" stroke-linecap="round" fill="none" />
      <path d="M5 112Q4 86 33 80l15 19 15-19q27 6 29 32Z" fill={coat} />
      <path d="M36 77l12 16 11-16 7 6-7 14-11-3-10 3-10-14Z" fill="#ffead0" />
      <Switch>
        <Match when={role === "engineer"}>
          <path d="M19 39q0-24 26-24 30 0 32 24Z" fill="#ee9c3d" />
          <path d="M42 14h10v24H42zM16 35h66v6H16z" fill="#ffd46a" />
          <path d="M16 41h66" stroke="#a24331" stroke-width="3" />
          <path d="M30 82v29m36-29v29" stroke="#417b87" stroke-width="9" />
          <path d="M30 94v4m36-4v4" stroke="#efba61" stroke-width="4" />
        </Match>
        <Match when={role === "agent"}>
          <path d="M24 33l4-16q9-6 19-1 12-6 20 2l6 17 13 1v5H12v-5Z" fill="#293d4d" />
          <path d="M25 29h46v6H25" fill="#98604a" />
          <path d="M39 61q8-5 16 0l6 2-1 2-13-3-12 3-1-2Z" fill="#283345" />
          <path d="M45 94h6l3 18H42Z" fill="#e27751" />
          <path d="M72 102h10l-3-6Z" fill="#f3e5b5" />
        </Match>
        <Match when={role === "dispatcher"}>
          <path d="M19 46q9-13 29-8 9 2 17-11l7 20q4-32-31-30-21 2-22 29" fill="#213043" />
          <path d="M18 45Q17 16 43 14M78 52Q77 17 54 14" stroke="#e2bb75" stroke-width="4" fill="none" />
          <path d="M18 43v14m57-14v14" stroke="#e9b86b" stroke-width="10" stroke-linecap="round" />
          <path d="M75 54q0 17-19 13" fill="none" stroke="#192a3c" stroke-width="2.5" />
          <circle cx="55" cy="67" r="3" fill="#1b2b3a" />
          <circle cx="48" cy="97" r="5" fill="#e4b75b" />
        </Match>
      </Switch>
      <rect x="3" y="3" width="90" height="106" fill="none" stroke="#fff1d2" opacity=".55" />
    </svg>
  );
}

function Blueprint(props: { project: Project }) {
  return (
    <svg
      class="job-illustration"
      aria-hidden="true"
      viewBox="0 0 220 86"
      fill="none"
      stroke="#bce6e6"
      stroke-width="1.5"
      stroke-linejoin="round"
    >
      <g opacity=".6" stroke-width=".8">
        <path d="M12 9v70m196-70v70M7 17h206M7 73h206" />
        <path d="M110 3v77M20 46h180" stroke-dasharray="4 4" />
      </g>
      <Switch>
        <Match when={props.project === "metro"}>
          <path d="M29 70V45l19-16h124l19 16v25M34 70V48h152v22M37 43h146M56 48v22m19-22v22m69-22v22m18-22v22" />
          <path d="M82 70V35Q110-9 138 35V70Z" fill="#204866" />
          <circle cx="110" cy="33" r="10" />
          <path d="M110 25v8l6 3M85 46h50M98 70V52h24v18m-12-18v18M45 51v14m20-14v14m89-14v14m20-14v14" />
        </Match>
        <Match when={props.project === "bridge"}>
          <path d="M15 57h190M15 62h190M60 71V14h9v57m82 0V14h9v57M8 57q29-10 56-42Q110 82 156 15q25 29 56 42M56 69h17m73 0h19" />
          <path d="M31 46v10m12-16v16m10-26v26m23-26v26m11-15v15m11-10v10m12-6v6m12-10v10m11-15v15m11-26v26m22-27v27m12-15v15m12-10v10" />
        </Match>
        <Match when={props.project === "hospital"}>
          <path d="M35 70V35h44V18h62v17h44v35M79 68V35m62 0v34M99 70V53h22v17m-11-17v17M74 18h72m-114 17h46m64 0h46" />
          <path d="M107 24h6v6h6v6h-6v6h-6v-6h-6v-6h6Z" fill="#9ad6dd" />
          <path
            d="M42 43h31m-31 10h31m-31 10h31m74-20h31m-31 10h31m-31 10h31"
            stroke-width="5"
            stroke-dasharray="6 6"
          />
        </Match>
      </Switch>
    </svg>
  );
}

const suggestions = ["junction", "pioneer", "orchard", "crown", "liberty", "union"] as const;
type DeskProps = { quiet: boolean };
function Registration(props: DeskProps) {
  const [name, setName] = createSignal("");
  const primary = () => !props.quiet && !!name().trim();
  let option = 0;
  const suggest = () => setName(t(`ops.name.${suggestions[option++ % suggestions.length]}`));
  return (
    <form
      class="registration"
      onSubmit={(event) => {
        event.preventDefault();
        district.register(name());
      }}
    >
      <div class="emboss">
        <Landmark size={32} aria-hidden="true" />
      </div>
      <h2>
        {t("ops.registerTitle")}
        <Hint label={t("ops.registerTitle")}>{t("crew.intro")}</Hint>
      </h2>
      <div class="register-actions">
        <Field label={t("firm.name")}>
          <TextInput
            placeholder={t("ops.example")}
            maxlength={32}
            autocomplete="off"
            value={name()}
            onInput={(e) => setName(e.currentTarget.value)}
          />
        </Field>
        <Button type="button" aria-label={t("ops.suggest")} title={t("ops.suggest")} onClick={suggest}>
          <Shuffle size={17} aria-hidden="true" />
        </Button>
      </div>
      <Button
        variant={primary() ? "primary" : "secondary"}
        type="submit"
        disabled={!name().trim()}
        attention={primary() ? "ready" : undefined}
      >
        {t("firm.register")}
      </Button>
    </form>
  );
}

function Benefits() {
  return (
    <div class="grid gap-3">
      <div class="article-title">
        <h2>{t("firm.benefits")}</h2>
      </div>
      <div class="staff-directory">
        <For each={companyBenefits}>
          {(benefit) => (
            <div class="staff-file benefit" classList={{ onShift: company().benefits.includes(benefit) }}>
              <label>
                <Checkbox
                  checked={company().benefits.includes(benefit)}
                  aria-label={t(`firm.benefit.${benefit}`)}
                  onChange={() => district.toggleBenefit(benefit)}
                />
                <div class="staff-details">
                  <h3>{t(`firm.benefit.${benefit}`)}</h3>
                  <small>{t(`firm.fee.${benefit}`)}</small>
                </div>
              </label>
              <Hint label={t(`firm.benefit.${benefit}`)}>{t(`firm.benefitHint.${benefit}`)}</Hint>
            </div>
          )}
        </For>
        <div class="staff-file sharing" classList={{ onShift: company().profitShare > 0 }}>
          <div class="staff-details">
            <h3>
              {t("firm.sharing")} <Hint label={t("firm.sharing")}>{t("firm.sharingHint")}</Hint>
            </h3>
          </div>
          <Radio
            options={profitShares.map((rate) => ({ value: String(rate), label: t(`firm.share.${rate}`) }))}
            value={String(company().profitShare)}
            onChange={(value) => district.setProfitShare(Number(value) as (typeof profitShares)[number])}
          />
        </div>
      </div>
    </div>
  );
}

function Staff() {
  const payroll = district.payroll;
  const runway = () => Math.floor(resources().Money / payroll());
  return (
    <div class="payroll">
      <div class="article-title">
        <h2>
          {t("firm.team")} <Hint label={t("firm.team")}>{t("firm.payHint")}</Hint>
        </h2>
        <Show when={payroll()}>
          <b classList={{ reward: true, "text-warning": resources().Money < payroll() }}>
            {t("firm.pay", { amount: formatMoney(payroll()) })}
          </b>
        </Show>
      </div>
      <div class="staff-directory">
        <For each={roles}>
          {(role) => {
            const wage = () => (wages[role] + (district.perk("union") ? 3 : 0)) * district.council.wageFactor();
            return (
              <div class="staff-file" classList={{ onShift: hired(role) }}>
                <StaffPortrait role={role} />
                <div class="staff-details">
                  <h3>
                    {t(`firm.role.${role}`)}
                    <Hint label={t(`firm.role.${role}`)}>
                      {role === "dispatcher" && district.perk("union") ? t("ops.union") : t(`firm.task.${role}`)}
                    </Hint>
                  </h3>
                </div>
                <div class="staff-control">
                  <Show when={hired(role)}>
                    <span class="met">
                      <BadgeCheck size={14} aria-hidden="true" />
                      {t("ops.duty", { amount: formatMoney(wage()) })}
                    </span>
                  </Show>
                  <Button size="sm" onClick={() => district.hire(role)}>
                    {t(hired(role) ? "firm.fire" : "firm.hire", { amount: formatMoney(wage()) })}
                  </Button>
                </div>
              </div>
            );
          }}
        </For>
      </div>
      <div class="staff-foot">
        <Show when={payroll()}>
          <b classList={{ met: runway() >= 4, "text-warning": runway() < 4 }}>
            {runway() > 0 ? t("ops.budget", { count: runway() }) : t("ops.budgetRisk")}
          </b>
        </Show>
        <Show when={company().strikes && !company().staff.length}>
          <small class="text-warning">{t("firm.quit")}</small>
        </Show>
      </div>
    </div>
  );
}

function ContractCrew(props: DeskProps) {
  const { crew } = district;
  const contracts = ["dispatcher", "agent", "engineer"] as const;
  const best = createMemo(
    () =>
      contracts
        .filter(crew.canAssign)
        .map((role) => {
          const { priority, payment, cost } = crew.quote(role);
          return { role, priority, profit: payment - cost };
        })
        .sort((a, b) => Number(b.priority) - Number(a.priority) || b.profit - a.profit)[0]?.role,
  );
  const next = () => (crew.completed() < 4 ? 4 : 10);
  return (
    <div class="crew-hall">
      <div class="article-title">
        <h2>
          {t("crew.title")}
          <Hint label={t("crew.title")}>
            <p>{t("crew.info")}</p>
            <p>{t("crew.again")}</p>
            <p>{t("crew.net", { amount: formatMoney(company().crew.net) })}</p>
          </Hint>
        </h2>
        <b class="reward">{t("crew.places", { active: crew.active(), capacity: crew.capacity() })}</b>
      </div>

      <div class="staff-directory">
        <For each={contracts}>
          {(role) => {
            const current = () => company().crew.bookings[role];
            const primary = () => !props.quiet && role === best();
            const offer = () => current() ?? crew.quote(role);
            const seconds = createMemo(() => Math.max(0, Math.ceil((offer().due * cycleMs - time.time()) / 1000)));
            const duration = () => ((offer().due - offer().start) * cycleMs) / 1000;
            return (
              <article class="staff-file" classList={{ onShift: !!current() }}>
                <StaffPortrait role={role} />
                <div class="staff-details">
                  <small>{t(`crew.name.${role}`)}</small>
                  <h3>
                    {t(`crew.task.${role}`)}{" "}
                    <Show when={offer().priority}>
                      <em>{t("crew.rush")}</em>
                    </Show>
                  </h3>
                  <Show when={!current()}>
                    <p>{t("crew.pay", { amount: formatMoney(offer().payment), seconds: duration() })}</p>
                  </Show>
                  <Show when={company().crew.completed[role]}>
                    <small class="met">
                      {t("crew.experience", { amount: Math.min(5, company().crew.completed[role]) * 10 })}
                    </small>
                  </Show>
                </div>
                <div class="staff-control">
                  <Show
                    when={current()}
                    fallback={
                      <Button
                        size="sm"
                        variant={primary() ? "primary" : "secondary"}
                        attention={primary() ? "ready" : undefined}
                        disabled={!crew.canAssign(role)}
                        onClick={() => crew.assign(role)}
                      >
                        {crew.active() === crew.capacity()
                          ? t("crew.pause")
                          : offer().cost
                            ? t("crew.start", { cost: formatMoney(offer().cost) })
                            : t("crew.free")}
                      </Button>
                    }
                  >
                    <span class="met">
                      <Clock3 size={15} aria-hidden="true" />
                      {t("crew.work", { amount: formatMoney(offer().payment), seconds: seconds() })}
                    </span>
                    <progress
                      aria-label={t(`crew.task.${role}`)}
                      value={Math.max(0, duration() - seconds())}
                      max={duration()}
                    />
                  </Show>
                </div>
              </article>
            );
          }}
        </For>
      </div>
      <div class="staff-foot">
        <span>
          {crew.capacity() === 3
            ? t("crew.max", { count: crew.completed() })
            : t("crew.unlock", { count: crew.completed(), next: next() })}
        </span>
      </div>
    </div>
  );
}

function WorkSite(props: DeskProps & { project: Project }) {
  const count = (cargo: Cargo) => goods.reduce((sum, g) => sum + (cargo[g] ?? 0), 0);
  const total = () => count(progressBid(props.project, company().wins[props.project]).cargo);
  const supplied = () => total() - count(company().remaining);
  const delivery = createMemo(district.projectDelivery);
  const canSend = () => delivery().load > 0 && !delivery().awaitingFreight;
  const primary = () => !props.quiet && canSend();
  const seconds = createMemo(() => Math.max(0, Math.ceil((company().deadline * cycleMs - time.time()) / 1000)));
  return (
    <div class="active-contract">
      <Blueprint project={props.project} />
      <div class="project-body">
        <div class="project-timing">
          <h3>{t(`firm.job.${props.project}`)}</h3>
          <span classList={{ "text-warning": seconds() <= 18 }}>
            <Clock3 size={15} aria-hidden="true" />
            {t("city.time", { seconds: seconds() })}
          </span>
        </div>
        <b class="reward">
          {t("ops.payment", { price: formatMoney(company().payment), deposit: formatMoney(company().deposit) })}
        </b>
        <div class="cargo-progress">
          <i style={{ width: (supplied() / total()) * 100 + "%" }} />
          <span style={{ width: (delivery().load / total()) * 100 + "%" }} />
        </div>
        <small>{t("ops.shipments", { supplied: supplied(), total: total(), load: delivery().load })}</small>
        <Stock cargo={company().remaining} />
        <Button
          variant={primary() ? "primary" : "secondary"}
          attention={primary() ? (seconds() <= 18 ? "urgent" : "ready") : undefined}
          disabled={!canSend()}
          onClick={district.supply}
        >
          {t("firm.supply")}
        </Button>
        <Show when={delivery().awaitingFreight}>
          <small>{t("firm.freightWait")}</small>
        </Show>
      </div>
    </div>
  );
}

function Projects(props: DeskProps) {
  return (
    <div class="city-works">
      <div class="article-title">
        <h2>
          {t("firm.bids")} <Hint label={t("firm.bids")}>{t("firm.bidHint")}</Hint>
        </h2>
        <Show when={company().failed}>
          <small>{t("firm.expired", { count: company().failed })}</small>
        </Show>
      </div>
      <small class="text-warning">{t("firm.bidRisk")}</small>
      <Show
        when={company().project}
        fallback={
          <div class="civic-blueprints">
            <For each={projects}>
              {(id) => {
                const offer = createMemo(() => progressBid(id, company().wins[id]));
                return (
                  <Show when={id !== "bridge" || district.unlocked(Resource.Engines)}>
                    <article class="project-offer">
                      <Blueprint project={id} />
                      <div class="project-body">
                        <h3>
                          {t(`firm.job.${id}`)} <Hint label={t(`firm.job.${id}`)}>{t(`firm.reward.${id}`)}</Hint>
                        </h3>
                        <div class="project-timing">
                          <small>
                            <Show when={company().wins[id]}>{t("firm.won", { count: company().wins[id] })} · </Show>
                            {(offer().cycles * cycleMs) / 1000}s
                          </small>
                          <b class="reward">{formatMoney(offer().payment)}</b>
                        </div>
                        <Stock cargo={offer().cargo} />

                        <Button
                          size="sm"
                          disabled={resources().Money < offer().deposit}
                          onClick={() => district.bidFor(id)}
                        >
                          {t("firm.accept", { amount: formatMoney(offer().deposit) })}
                        </Button>
                      </div>
                    </article>
                  </Show>
                );
              }}
            </For>
          </div>
        }
      >
        {(id) => <WorkSite project={id()} quiet={props.quiet} />}
      </Show>
    </div>
  );
}

export type CompanyDesk = "office" | "crew";

export function Company(props: DeskProps & { view: Signal<CompanyDesk> }) {
  const [view, setView] = props.view;
  const trained = actor.progression.isComplete;
  const choices = createMemo(() =>
    (["crew", "office"] as const).map((value) => ({
      value,
      label: t(`ops.desk.${value}`),
      get badge() {
        return subviewAttention[value]();
      },
      get description() {
        return this.badge?.reason;
      },
    })),
  );
  return (
    <div class="city-page operations company-page">
      <Show when={company().name} fallback={<Registration quiet={props.quiet} />}>
        <div class="course-picker">
          <h2 class="min-w-0 break-words">{company().name}</h2>
          <Show when={trained(N.Hiring)}>
            <Radio options={choices()} value={view()} onChange={setView} />
          </Show>
        </div>
        <Show when={trained(N.Hiring) && view() === "office"} fallback={<ContractCrew quiet={props.quiet} />}>
          <Staff />
          <Show when={trained(N.Benefits)}>
            <Benefits />
          </Show>
          <Show when={trained(N.Projects)}>
            <Projects quiet={props.quiet} />
          </Show>
        </Show>
      </Show>
    </div>
  );
}
