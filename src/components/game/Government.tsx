import { BadgeCheck, Banknote, Check, Factory, Gavel, Handshake, HardHat, Landmark, Store, Vote } from "lucide-solid";
import { createMemo, For, Match, Show, Switch } from "solid-js";
import {
  blocs,
  charterTerms,
  civicCharters,
  grantCost,
  issues,
  laws,
  payees,
  pledges,
  services,
} from "../../economy/council";
import { ProgressionNode } from "../../progression/data";
import { Hint } from "../../ui-kit/Hint";
import { t } from "../../i18n/game";
import { online } from "../../partners/online";
import { actor, district, settings } from "../../routes/game/state";
import { Need } from "../../economy/needs";
import { Select } from "../../ui-kit/Select";
import { Panel } from "../../ui-kit/Panel";
import { Button } from "../../ui-kit/Button";
import { Collapse } from "../../ui-kit/Collapse";
import { formatMoney } from "./format";
import { ChallengeProgress } from "./ChallengeProgress";
import "./government.css";

const { council } = district;
const trained = actor.progression.isComplete;
const office = () => district.state().council;
const cyclesLeft = (until: number) => Math.max(0, until - district.state().cycle);
const observing = () => !!online.seat() && !!online.chair() && online.seat() !== online.chair();
const code = () => office().code;
const icons = { labor: HardHat, mainStreet: Store, industry: Factory };
type Bloc = (typeof blocs)[number];
type Law = (typeof laws)[number];
type Level = ReturnType<typeof office>["promised"];
const bloc = (b: Bloc) => t(`council.bloc.${b}`);
const name = (law: Law) => t(`council.bill.${law}`);
const effect = (law: Law, level: Level) => t(`council.effect.${law}.${level}`);
const record = () => t("council.record", { wins: office().wins, bills: office().bills });

function Ballot() {
  const returns = () => council.term() > 1;
  const won = () => office().votes > 50;
  return (
    <>
      <Show when={returns()}>
        <div class="ward-header">
          <h1>{t(won() ? "council.victory" : "council.defeat", { votes: office().votes })}</h1>
          <strong>{record()}</strong>
        </div>
      </Show>
      <Show when={online.seat()}>
        <p class="ward-guide">
          <Gavel size={17} />
          {t("council.shared.open")}
        </p>
      </Show>
      <Show when={office().laborMarket}>
        <PactResult />
      </Show>
      <Show when={trained(ProgressionNode.Treasury) && council.canRestructure()}>
        <div class="ward-deliberation">
          <div>
            <h2>{t("council.aid", { amount: formatMoney(council.settlement()) })}</h2>
            <p>{t("council.conditions")}</p>
          </div>
          <Button size="sm" variant="primary" attention="urgent" onClick={council.restructure}>
            {t("council.accept")}
          </Button>
        </div>
      </Show>
      <div class="article-title">
        <h2>{t("council.pick")}</h2>
        <Hint label={t("council.cover", { term: council.term() })}>
          <p>{returns() ? t(won() ? "council.won" : "council.lost") : t("council.intro")}</p>
          <p>{t("council.guide")}</p>
          <Show when={office().laborMarket && !office().laborMarket?.last}>
            <p>{t("council.pacts.available")}</p>
          </Show>
          <p>{t("council.goal")}</p>
        </Hint>
      </div>
      <div class="ward-tickets">
        <For each={blocs}>
          {(b) => {
            const Icon = icons[b];
            return (
              <article data-bloc={b}>
                <h3>
                  <Icon size={22} />
                  {name(pledges[b])}
                </h3>
                <div class="ward-promise">
                  <p>{effect(pledges[b], council.promise(b))}</p>
                </div>
                <div class="flex items-center gap-2">
                  <Button class="ward-join" onClick={() => council.stand(b)}>
                    {t("council.join", { bloc: bloc(b) })}
                  </Button>
                  <Hint label={bloc(b)}>
                    <p>{t(`council.story.${b}`)}</p>
                    <b>{t(`council.speaker.${b}`)}</b>
                  </Hint>
                </div>
              </article>
            );
          }}
        </For>
      </div>
      <Show when={returns()}>
        <Show when={office().wins >= 3 && !district.state().work.honors.includes(ProgressionNode.Government)}>
          <p>{t("council.reward")}</p>
        </Show>
        <Statutes />
      </Show>
    </>
  );
}

function Statutes() {
  return (
    <Collapse title={t("council.laws")} class="ward-laws">
      <For each={laws}>
        {(law) => (
          <div class="ward-statute">
            <b>{name(law)}</b>
            <p>{effect(law, code()[law])}</p>
          </div>
        )}
      </For>
      <Show when={office().laborMarket}>
        <For each={blocs}>
          {(b) => (
            <Show when={office().laborMarket!.projects[b]}>
              <div class="ward-statute">
                <b>
                  {t(`council.project.${b}`)} × {office().laborMarket!.projects[b]}
                </b>
                <p>{t("council.pacts.each", { effect: t(`council.return.${b}`) })}</p>
              </div>
            </Show>
          )}
        </For>
      </Show>
    </Collapse>
  );
}

function Constituencies() {
  const turnout = createMemo(council.turnout);
  const canLobby = () => actor.inventory.circulation.state().influence >= 2;
  return (
    <div class="ward-groups">
      <For each={blocs}>
        {(b) => {
          const Icon = icons[b];
          return (
            <article data-bloc={b}>
              <h3>
                <Icon size={16} />
                {bloc(b)}
                <b>{office().support[b]}%</b>
              </h3>
              <progress max={100} value={office().support[b]} aria-label={bloc(b)} />
              <div class="ward-turnout">
                <small>{t("council.weight", { n: turnout()[b] })}</small>
                <Show when={office().wins || council.legitimacy(b) !== 50}>
                  <small>{t("council.trust", { count: council.legitimacy(b) })}</small>
                </Show>
              </div>
              <Show when={trained(ProgressionNode.Outreach) && (canLobby() || observing())}>
                <Button
                  class="col-span-full mt-1 w-full"
                  size="sm"
                  disabled={!canLobby()}
                  onClick={() => district.residents.lobby(b)}
                >
                  {t("people.lobby", { bloc: bloc(b) })}
                </Button>
              </Show>
            </article>
          );
        }}
      </For>
    </div>
  );
}

function PactResult() {
  const result = () => office().laborMarket?.last;
  return (
    <Show when={result()} keyed>
      {(r) => (
        <div class="ward-pledge" classList={{ "ward-kept": r.kept }}>
          <b>
            {t(r.kept ? "council.pacts.completed" : "council.pacts.broken", {
              project: t(`council.project.${r.bloc}`),
            })}
          </b>
          <span>{t(r.kept ? `council.return.${r.bloc}` : `council.protest.${r.bloc}`)}</span>
        </div>
      )}
    </Show>
  );
}

function Conditions(props: { sponsor: Bloc }) {
  return (
    <ul class="ward-conditions">
      <For each={council.offer(props.sponsor).terms}>
        {({ law, target, met }) => (
          <li classList={{ "ward-met": met }}>
            <span role="img" aria-label={t(met ? "council.pacts.met" : "council.pacts.unmet")}>
              {met ? "✓" : "○"}
            </span>
            {t(`council.demand.${law}.${target === 1 ? "first" : "next"}`)}
          </li>
        )}
      </For>
    </ul>
  );
}

function PactOptions() {
  return (
    <Collapse title={t("council.pacts.title")} class="ward-laws">
      <p>{t("council.pacts.explain")}</p>
      <div class="ward-pacts">
        <For each={blocs}>
          {(b) => {
            const Icon = icons[b];
            const quote = createMemo(() => council.offer(b));
            const label = () => t("council.pacts.sign", { bloc: bloc(b), cost: formatMoney(quote().cost) });
            return (
              <article data-bloc={b}>
                <h3>
                  <Icon size={18} />
                  {t(`council.project.${b}`)}
                </h3>
                <p>{t(`council.return.${b}`)}</p>
                <Conditions sponsor={b} />
                <Button size="sm" disabled={!!quote().reason} onClick={() => council.sign(b)}>
                  {label()}
                </Button>
                <Show when={quote().reason} keyed>
                  {(reason) => <small>{t(`council.barrier.${reason}`)}</small>}
                </Show>
              </article>
            );
          }}
        </For>
      </div>
      <small>{t("council.pacts.enforce")}</small>
    </Collapse>
  );
}

function LaborBoard(props: { impact: number }) {
  const first = () => !office().hearing && !council.working();
  return (
    <>
      <Show when={council.protest()} keyed>
        {(b) => (
          <div class="ward-pledge">
            <b>{t("council.pacts.walkout", { bloc: bloc(b) })}</b>
            <span>{t(`council.protest.${b}`)}</span>
          </div>
        )}
      </Show>
      <Show
        when={office().laborMarket?.pact}
        keyed
        fallback={
          <Show when={trained(ProgressionNode.Outreach) && first()}>
            <PactOptions />
          </Show>
        }
      >
        {(b) => (
          <div class="ward-pledge ward-contract" classList={{ "ward-kept": props.impact > 0 }}>
            <b>{t(`council.project.${b}`)}</b>
            <Conditions sponsor={b} />
            <strong>{t(props.impact > 0 ? "council.pacts.keep" : "council.pacts.risk")}</strong>
          </div>
        )}
      </Show>
    </>
  );
}

function LaborAccounts(props: { report: NonNullable<ReturnType<typeof council.budget>["labor"]> }) {
  const jobs = () => props.report;
  return (
    <Collapse class="ward-jobs" title={t("council.jobs", { n: jobs().employed, total: jobs().workers })}>
      <div class="ward-groups">
        <div data-bloc="labor">
          <b>{t("council.jobs.skilled", { n: jobs().specialists })}</b>
          <p>{t("council.jobs.workers")}</p>
        </div>
        <div data-bloc="mainStreet">
          <b>{t("council.jobs.shops", { n: jobs().shops })}</b>
          <p>{t("council.jobs.owners", { n: jobs().extra })}</p>
        </div>
        <div data-bloc="industry">
          <b>{t("council.jobs.mills", { n: jobs().filled, total: jobs().mills })}</b>
          <p>{t("council.jobs.employers")}</p>
        </div>
      </div>
      <p>{t("council.jobs.costs", { fees: formatMoney(jobs().fees), cost: formatMoney(jobs().relief) })}</p>
    </Collapse>
  );
}

function Grants() {
  const funded = () => office().grant?.term === council.term();
  return (
    <Show when={office().wins}>
      <Show
        when={council.program()}
        keyed
        fallback={
          <Show when={!funded()}>
            <Collapse title={t("council.grants", { amount: formatMoney(grantCost) })} class="ward-laws">
              <p>{t("council.grantTerms")}</p>
              <For each={blocs}>
                {(b) => (
                  <div class="ward-grant" data-bloc={b}>
                    <div>
                      <b>{bloc(b)}</b>
                      <p>{t(`council.benefit.${b}`)}</p>
                    </div>
                    <Button size="sm" disabled={!council.canFund()} onClick={() => council.fund(b)}>
                      {t(`council.grant.${b}`)}
                    </Button>
                  </div>
                )}
              </For>
            </Collapse>
          </Show>
        }
      >
        {(b) => (
          <div class="ward-pledge ward-kept">
            <b>{t(`council.grant.${b}`)}</b>
            <span>{t(`council.benefit.${b}`)}</span>
            <strong>{t("council.remaining", { cycles: cyclesLeft(office().grant!.until) })}</strong>
          </div>
        )}
      </Show>
    </Show>
  );
}

const inflation = (issued: number) => Math.min(30, issued / 40);
function Currency() {
  return (
    <Show when={council.incumbent()}>
      <Collapse class="ward-laws" title={t("council.press.title")}>
        <div class="ward-fiscal">
          <div class="line">
            <strong>
              {t("council.press.total", {
                amount: formatMoney(council.printed()),
                inflation: inflation(council.printed()),
              })}
            </strong>
            <Hint label={t("council.press.title")}>{t("council.press.guide")}</Hint>
          </div>
          <Show when={council.canPrint()} fallback={<small>{t("council.press.issued")}</small>}>
            <For each={issues}>
              {(amount) => (
                <div class="ward-grant">
                  <small>
                    {t("council.press.consequence", {
                      support: council.oppositionCost(amount),
                      trust: amount / 20,
                      inflation: inflation(council.printed() + amount),
                    })}
                  </small>
                  <Button size="sm" onClick={() => council.print(amount)}>
                    <Banknote size={16} />
                    {t("council.press.issue", { amount: formatMoney(amount) })}
                  </Button>
                </div>
              )}
            </For>
          </Show>
        </div>
      </Collapse>
    </Show>
  );
}

function PublicServices() {
  const careNeeded = () => actor.needs.underflowedNeeds().some((need) => need === Need.Health || need === Need.Stress);
  const attend = (kind: (typeof services)[number]) => {
    if ((kind === "health" && !careNeeded()) || !council.enroll(kind, "self")) return;
    if (kind === "education") district.study(12);
    else {
      actor.needs.fulfillNeed(Need.Health, 25);
      actor.needs.fulfillNeed(Need.Stress, 12);
    }
  };
  return (
    <Show when={office().wins}>
      <Collapse class="ward-laws" title={t("council.access.title")}>
        <div class="ward-programs">
          <For each={services}>
            {(service) => (
              <Panel
                title={t(`council.access.${service}`)}
                bodyClass="ward-fiscal"
                actions={
                  <Hint label={t(`council.access.${service}`)}>
                    <p>{t(`council.access.benefit.${service}`)}</p>
                    <p>{t("council.access.hint")}</p>
                    <p>{t("council.access.private")}</p>
                  </Hint>
                }
              >
                <Show
                  when={council.serviceOpen(service)}
                  fallback={
                    <Button
                      size="sm"
                      disabled={office().treasury < council.serviceCost(service)}
                      onClick={() => council.commission(service)}
                    >
                      {t(`council.access.open.${service}`, { amount: formatMoney(council.serviceCost(service)) })}
                    </Button>
                  }
                >
                  <b>{t("council.access.slots", { count: council.seats(service) })}</b>
                  <For each={blocs}>
                    {(b) => (
                      <div class="line flex-wrap" data-bloc={b}>
                        <span>{bloc(b)}</span>
                        <Show
                          when={council.served(b, service)}
                          fallback={
                            <Button
                              size="sm"
                              disabled={!council.canEnroll(service, b)}
                              onClick={() => council.enroll(service, b)}
                            >
                              {t(`council.access.assign.${service}`, { bloc: bloc(b) })}
                            </Button>
                          }
                        >
                          <small class="met">
                            {t("council.remaining", {
                              cycles: cyclesLeft(office().publicServices[service].until[b]),
                            })}
                          </small>
                        </Show>
                      </div>
                    )}
                  </For>
                  <Button
                    size="sm"
                    disabled={!council.canEnroll(service, "self") || (service === "health" && !careNeeded())}
                    onClick={() => attend(service)}
                  >
                    {t(`council.access.self.${service}`)}
                  </Button>
                </Show>
              </Panel>
            )}
          </For>
        </div>
        <small>{t("council.access.self")}</small>
      </Collapse>
    </Show>
  );
}

function Coalition() {
  const active = () => office().activeCharter;
  return (
    <Show
      when={active()}
      keyed
      fallback={
        <Collapse class="ward-laws" title={t("council.coalition")}>
          <p>{t("council.coalitionHint")}</p>
          <div class="ward-pacts ward-charters">
            <For each={civicCharters}>
              {(id) => {
                const terms = charterTerms[id];
                return (
                  <article>
                    <h3>{t(`council.charter.${id}`)}</h3>
                    <p>{t(`council.charterEffect.${id}`)}</p>
                    <small>
                      {blocs
                        .filter((b) => terms[b])
                        .map((b) => bloc(b) + " " + (terms[b] > 0 ? "+" : "") + terms[b])
                        .join(" · ")}
                    </small>
                    <Button size="sm" disabled={office().treasury < terms.cost} onClick={() => council.passCharter(id)}>
                      {terms.cost ? t("council.enact", { amount: formatMoney(terms.cost) }) : t("council.enactFree")}
                    </Button>
                  </article>
                );
              }}
            </For>
          </div>
        </Collapse>
      }
    >
      {(id) => (
        <div class="ward-deliberation">
          <BadgeCheck size={22} />
          <div class="flex items-center gap-2">
            <h3>
              {t(`council.charter.${id}`)} · {t("council.inForce")}
            </h3>
            <Hint label={t(`council.charter.${id}`)}>{t(`council.charterEffect.${id}`)}</Hint>
          </div>
        </div>
      )}
    </Show>
  );
}

function CityAccounts() {
  const ledger = createMemo(() => council.budget(code()));
  const debt = () => office().bond;
  return (
    <div class="ward-ledger">
      <h3>
        <Landmark size={18} />
        {t("council.budget")}
        <Hint label={t("council.budget")}>
          <p>{t(observing() ? "council.shared.budget" : "council.ledger")}</p>
          <p>{t("council.transfers.help")}</p>
        </Hint>
      </h3>
      <div class="ward-numbers">
        <div>
          <small>{t("council.revenue")}</small>
          <b>{formatMoney(ledger().revenue)}</b>
        </div>
        <div>
          <small>{t("council.outlay")}</small>
          <b>{formatMoney(ledger().costs)}</b>
        </div>
        <div>
          <small>{t("council.net")}</small>
          <b>{formatMoney(ledger().balance)}</b>
        </div>
      </div>
      <div class="grid gap-1" classList={{ "col-span-full": observing() }}>
        <p>
          <strong>
            {t("council.taxSplit", {
              households: formatMoney(ledger().receipts.households),
              industry: formatMoney(ledger().receipts.industry),
            })}
          </strong>
        </p>
      </div>
      <Show when={!observing() && trained(ProgressionNode.Treasury)}>
        <div class="line flex-wrap">
          <Button size="sm" disabled={!council.canBond()} onClick={council.bond}>
            <Banknote size={18} />
            {debt() ? t("council.redeem", { amount: formatMoney(debt()) }) : t("council.issue")}
          </Button>
        </div>
        <Show when={!debt() && !council.canBond()}>
          <small class="text-warning">{t("council.creditDry")}</small>
        </Show>
      </Show>
      <div class="ward-credit">
        <h3>
          {t("council.rating")} <b>{t(`council.rating.${council.creditRating()}`)}</b>
          <Hint label={t("council.rating")}>{t("council.inflation", { rate: inflation(council.printed()) })}</Hint>
        </h3>
        <strong>{t("council.face", { amount: formatMoney(council.bondCost()) })}</strong>
        <small>{t("hint.inflation", { rate: inflation(council.printed()) })}</small>
      </div>
      <Show when={trained(ProgressionNode.Services) && office().wins}>
        <div class="ward-grant col-span-full">
          <div class="grid gap-1">
            <h3>
              <HardHat size={17} />
              {t("council.publicJobs")}
              <Hint label={t("council.publicJobs")}>{t("council.jobsHint")}</Hint>
            </h3>
          </div>
          <Select
            aria-label={t("council.publicJobs")}
            disabled={observing()}
            options={Array.from({ length: 7 }, (_, n) => ({
              value: String(n),
              label: t("council.positions", { count: n, amount: formatMoney(n * 2) }),
            }))}
            value={String(office().publicJobs)}
            onChange={(e) => council.setPublicJobs(Number(e.currentTarget.value))}
          />
        </div>
      </Show>
      <Show when={council.unpaid()}>
        <small class="text-warning">{t("council.unpaid", { amount: formatMoney(council.unpaid()) })}</small>
      </Show>
      <Show when={!council.clinicsFunded() && code().services}>
        <small class="text-warning">{t("council.clinicPause")}</small>
      </Show>
      <Collapse title={t("council.transfers")} class="ward-transfers">
        <div class="ward-accounts">
          <For each={payees}>
            {(id) => (
              <div>
                <b>{t(`council.recipient.${id}`)}</b>
                <span class="met">{t("council.received", { amount: formatMoney(ledger().receipts[id]) })}</span>
                <span>{t("council.owed", { amount: formatMoney(ledger().expenses[id]) })}</span>
                <Show when={office().arrears[id]}>
                  <span class="text-warning">{t("council.late", { amount: formatMoney(office().arrears[id]) })}</span>
                </Show>
              </div>
            )}
          </For>
        </div>
      </Collapse>
      <Show when={ledger().labor}>{(report) => <LaborAccounts report={report()} />}</Show>
    </div>
  );
}

function Bill(props: { issue: Law; level: Level; pact: number }) {
  const draft = createMemo(() => council.preview(props.issue, props.level));
  const price = () => draft().price;
  const canPass = () => price() <= office().favor;
  const direction = () => t(props.level > code()[props.issue] ? "council.up" : "council.down");
  const pledge = () => pledges[office().ticket!] === props.issue && props.level === office().promised;
  return (
    <article class="ward-bill" classList={{ "ward-endorsed": pledge() }}>
      <div>
        <h3>
          {direction()} · {name(props.issue)}
        </h3>
        <p>{effect(props.issue, props.level)}</p>
        <small>
          {t("council.seats", { supporters: draft().allies.map(bloc).join(" + ") || t("council.pacts.none") })}
        </small>
        <Show when={draft().pact && draft().pact !== props.pact}>
          <strong class="ward-pact-impact" classList={{ "ward-met": draft().pact > 0 }}>
            {t(draft().pact > 0 ? "council.pacts.keep" : "council.pacts.risk")}
          </strong>
        </Show>
        <div class="ward-estimate">
          <b>{t("council.vote", { n: draft().votes })}</b>
          <span>
            {formatMoney(draft().balance)} · {t("council.net")}
          </span>
        </div>
      </div>
      <Button
        size="sm"
        variant={pledge() && canPass() ? "primary" : "secondary"}
        attention={pledge() && canPass() ? "ready" : undefined}
        disabled={!canPass()}
        aria-label={t("council.action", { law: name(props.issue) }) + " · " + direction()}
        onClick={() => council.move(props.issue, props.level)}
      >
        <Gavel size={15} />
        {t("council.action", { law: name(props.issue) })}
        <span>
          · {price() ? t(price() === 1 ? "council.cost" : "council.costs", { n: price() }) : t("council.free")}
        </span>
      </Button>
    </article>
  );
}

function Hearing(props: { pact: number }) {
  const hearing = () => office().hearing as 0 | 1 | 2;
  const levels = [2, 1, 0] as const;
  return (
    <>
      <div class="article-title">
        <h2>{t(`council.docket.${hearing()}`)}</h2>
        <span class="inline-flex items-center gap-2">
          <b>{t("council.reading", { n: hearing() + 1 })}</b>
          <Hint label={t(`council.docket.${hearing()}`)}>
            <p>{t("council.rule")}</p>
            <p>{t("council.guide")}</p>
          </Hint>
        </span>
      </div>
      <Show when={trained(ProgressionNode.Legislation)}>
        <div class="ward-bills">
          <For each={council.choices()}>
            {(issue) => (
              <For each={levels.filter((n) => Math.abs(n - code()[issue]) === 1)}>
                {(level) => <Bill issue={issue} level={level} pact={props.pact} />}
              </For>
            )}
          </For>
        </div>
      </Show>
      <div class="ward-meeting">
        <Button size="sm" onClick={() => council.move("forum", 0)}>
          <Handshake size={17} />
          {t("council.forum")}
        </Button>
        <Hint label={t("council.forum")}>{t("council.forumHint")}</Hint>
      </div>
      <CityAccounts />
      <Show when={trained(ProgressionNode.Legislation)}>
        <Coalition />
      </Show>
      <Show when={trained(ProgressionNode.Outreach)}>
        <Grants />
      </Show>
      <Show when={trained(ProgressionNode.Treasury)}>
        <Currency />
      </Show>
      <Show when={trained(ProgressionNode.Services)}>
        <PublicServices />
      </Show>
    </>
  );
}

function Deliberation() {
  const left = () => cyclesLeft(office().due);
  const last = () => office().last!;
  return (
    <article class="ward-deliberation" aria-live="polite">
      <BadgeCheck size={32} />
      <div>
        <h2>{last() === "forum" ? t("council.delay") : t("council.passed", { law: name(last() as Law) })}</h2>
        <p>{t(observing() ? "council.shared.wait" : "council.wait", { cycles: left() })}</p>
        <progress
          value={Math.max(0, 3 - left())}
          max={3}
          aria-label={t("council.reading", { n: office().hearing + 1 })}
        />
      </div>
      <Show when={!online.seat() && settings.isSimulationPaused()}>
        <Button size="sm" onClick={() => settings.setIsSimulationPaused(false)}>
          {t("council.resume")}
        </Button>
      </Show>
    </article>
  );
}

function Chamber(props: { ticket: Bloc }) {
  const poll = createMemo(council.forecast);
  const kept = () => council.promiseKept(code());
  return (
    <>
      <div class="ward-header">
        <div>
          <h1>{t("council.office", { term: council.term() })}</h1>
          <small>{t("council.rival", { bloc: bloc(council.opposition()) })}</small>
        </div>
        <div class="ward-numbers">
          <div>
            <small>{t("council.electorate")}</small>
            <b>{poll().votes}%</b>
          </div>
          <div>
            <small>{t("council.treasury")}</small>
            <b>{formatMoney(office().treasury)}</b>
          </div>
          <div>
            <small>{t("council.favors")}</small>
            <b>{office().favor} / 3</b>
          </div>
        </div>
      </div>
      <Show when={online.chair()} keyed>
        {(seat) => (
          <p class="ward-guide" role="status">
            <Gavel size={17} />
            <span>
              {observing()
                ? t("council.shared.gallery", {
                    name: online.peers().find((p) => p.seat === seat)?.name ?? t(`partners.seat.${seat}`),
                  })
                : t("council.shared.chair")}
            </span>
          </p>
        )}
      </Show>
      <Show when={poll().deficit}>
        <strong class="text-warning">{t("council.deficit", { points: poll().deficit })}</strong>
      </Show>
      <div class="ward-pledge" classList={{ "ward-kept": kept() }}>
        <b>{t(observing() ? "council.shared.pledge" : "council.pledge")}</b>
        <span>{effect(pledges[props.ticket], office().promised)}</span>
        <strong>
          <Show when={kept()}>
            <Check size={16} />
          </Show>
          {t(kept() ? "council.kept" : "council.open")}
        </strong>
      </div>
      <Constituencies />
      <Show when={office().wins || poll().standing}>
        <small>{t("council.standing", { points: poll().standing })}</small>
      </Show>
      <Show
        when={!observing()}
        fallback={
          <>
            <Show
              when={council.working()}
              fallback={
                <h3>
                  {office().hearing < 3 ? t("council.reading", { n: office().hearing + 1 }) : t("council.election")}
                </h3>
              }
            >
              <Deliberation />
            </Show>
            <CityAccounts />
          </>
        }
      >
        <Show when={office().laborMarket}>
          <LaborBoard impact={poll().pact} />
        </Show>
        <Switch>
          <Match when={council.working()}>
            <Deliberation />
          </Match>
          <Match when={office().hearing < 3}>
            <Hearing pact={poll().pact} />
          </Match>
          <Match when={office().hearing === 3}>
            <div class="article-title">
              <h2>{t("council.election")}</h2>
              <span class="inline-flex items-center gap-2">
                <b>{record()}</b>
                <Hint label={t("council.election")}>
                  <p>{t("council.electionText")}</p>
                  <p>{t("council.turnout")}</p>
                </Hint>
              </span>
            </div>
            <Button class="ward-count" variant="primary" attention="ready" onClick={council.election}>
              <Vote size={18} />
              {t("council.count")}
            </Button>
          </Match>
        </Switch>
      </Show>
      <Statutes />
    </>
  );
}

export function Government() {
  return (
    <div class="city-page operations city-hall">
      <ChallengeProgress />
      <Show when={office().ticket} keyed fallback={<Ballot />}>
        {(ticket) => <Chamber ticket={ticket} />}
      </Show>
    </div>
  );
}
