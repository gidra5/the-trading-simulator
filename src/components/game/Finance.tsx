import { Banknote, Landmark, MailOpen, Scale, Ticket, TrendingDown, TrendingUp } from "lucide-solid";
import { createMemo, createSignal, For, Show } from "solid-js";
import {
  futures,
  investmentTarget,
  optionCycles,
  optionKinds,
  policies,
  principals,
  positionLimit,
  predictionMarkets,
  predictionSides,
  predictionCycles,
} from "../../economy/finance";
import { neighborsByBorough } from "../../economy/neighbors";
import { actor, district } from "../../routes/game/state";
import { Hint } from "../../ui-kit/Hint";
import { t } from "../../i18n/game";
import { ProgressionNode } from "../../progression/data";
import { Button } from "../../ui-kit/Button";
import { Checkbox } from "../../ui-kit/Checkbox";
import { Collapse } from "../../ui-kit/Collapse";
import { clamp, formatNumber } from "../../utils";
import { digits, formatMoney } from "./format";
import { BoardSeat } from "./BoardSeat";
import "./finance.css";

const { bank, state } = district;
const finance = () => state().finance;
const money = () => actor.inventory.resources().Money;
const listed = () => state().metro.open.filter((b) => state().neighbors.firms[b].active);

const trained = actor.progression.isComplete;
const left = (cycle: number) => Math.max(0, cycle - state().cycle);
const disclosureActive = () =>
  trained(ProgressionNode.Directors) &&
  (finance().bulletin?.phase === "hearing" || finance().bulletin?.phase === "sealed");
const canList = () =>
  trained(ProgressionNode.Listing) &&
  !!district.company().name &&
  !finance().listed &&
  !finance().debt &&
  state().stage >= 3 &&
  actor.inventory.circulation.balance("bank") >= bank.offering();

function DisclosureDesk(props: { quiet: boolean }) {
  const office = bank.disclosures;
  return (
    <Show when={office.enabled() && (finance().bulletin || listed().length)}>
      <section class="bank-ticket disclosure-desk">
        <div class="line flex-wrap">
          <h2>
            <MailOpen size={19} />
            {t("bulletin.title")}
            <Hint label={t("bulletin.title")}>
              <p>{t("bulletin.intro")}</p>
              <p>{t("bulletin.empty")}</p>
            </Hint>
          </h2>
          <Show when={finance().bulletin}>
            {(file) => <small>{t("bulletin.standing", { score: file().standing })}</small>}
          </Show>
        </div>
        <Show when={finance().bulletin}>
          {(file) => {
            const name = () => t(`neighbor.${file().borough}.firm`);
            const restriction = () => left(file().release + office.hearingLength + office.penaltyLength);
            return (
              <>
                <div class="line flex-wrap">
                  <strong>
                    {name()} · {t(`bulletin.news.${file().news}`)}
                  </strong>
                  <b classList={{ "text-warning": file().phase === "banned" || file().phase === "hearing" }}>
                    {t(`bulletin.phase.${file().phase}`)}
                  </b>
                </div>
                <p>
                  {t(`bulletin.info.${file().phase}`, {
                    count: left(file().release),
                    chance: office.exposure(file()),
                    risk: office.penaltyLength,
                    cycles: left(file().release + office.hearingLength),
                    stake: formatMoney(office.deposit),
                    loss: formatMoney(office.deposit - office.refund),
                    gain: formatMoney(office.net(file())),
                    award: formatMoney(office.disclosureFee),
                    period: office.effectLength,
                  })}
                </p>
                <Show when={file().phase === "sealed"}>
                  <div class="actions flex-wrap">
                    <Button
                      variant={props.quiet ? "secondary" : "primary"}
                      attention={props.quiet ? undefined : "ready"}
                      size="sm"
                      onClick={() => office.answer(file(), "publish")}
                    >
                      {t("bulletin.publish", { amount: formatMoney(office.disclosureFee) })}
                    </Button>
                    <Button
                      size="sm"
                      disabled={money() < office.deposit}
                      onClick={() => office.answer(file(), "trade")}
                    >
                      {t("bulletin.trade", { amount: formatMoney(office.deposit) })}
                    </Button>
                  </div>
                </Show>
                <Show when={file().entry > 0}>
                  <small>
                    {t("bulletin.position", {
                      entry: formatMoney(file().entry),
                      mark: formatMoney(file().close || bank.stockPrice(file().borough).mark),
                    })}
                  </small>
                </Show>
                <Show when={file().phase === "hearing"}>
                  <Button
                    variant={props.quiet ? "secondary" : "primary"}
                    attention={props.quiet ? undefined : "urgent"}
                    size="sm"
                    onClick={() => office.answer(file(), "confess")}
                  >
                    <Scale size={16} /> {t("bulletin.confess", { amount: formatMoney(office.refund) })}
                  </Button>
                </Show>
                <Show when={file().phase === "banned"}>
                  <small>
                    {restriction() ? t("bulletin.suspended", { count: restriction() }) : t("bulletin.return")}
                  </small>
                </Show>
                <Show when={file().close && !office.ready()}>
                  <small>{t("bulletin.next", { count: left(file().release + office.sessions) })}</small>
                </Show>
              </>
            );
          }}
        </Show>
        <Show when={office.ready()}>
          <Button size="sm" disabled={!office.candidates().length} onClick={office.open}>
            {t("bulletin.open")}
          </Button>
        </Show>
      </section>
    </Show>
  );
}

function OptionDesk() {
  const positions = () => (finance().lastOption ? [...finance().options, finance().lastOption!] : finance().options);
  return (
    <div class="bank-options">
      <h2>
        <Ticket size={21} />
        {t("bank.options")}
        <Hint label={t("bank.options")}>{t("bank.optionTerms", { cycles: optionCycles })}</Hint>
      </h2>

      <div class="bank-positions">
        <For each={positions()}>
          {(option) => {
            const active = () => option.close === null;
            const value = () => bank.optionValue(option);
            return (
              <section class="bank-ticket">
                <div class="line flex-wrap">
                  <strong>
                    {t(`neighbor.${option.borough}.firm`)} · {t(`bank.kind.${option.kind}`)}
                  </strong>
                  <b>
                    {active()
                      ? t("bank.expiry", { left: left(option.due), due: option.due })
                      : t("bank.settled", { amount: formatMoney(value().payout), due: option.due })}
                  </b>
                </div>
                <div class="bank-prices">
                  <div>
                    <small>{t("bank.premium")}</small>
                    <b>{formatMoney(option.premium)}</b>
                  </div>
                  <div>
                    <small>{t("bank.strike")}</small>
                    <b>{formatMoney(option.strike)}</b>
                  </div>
                  <div>
                    <small>{active() ? t("bank.current") : t("bank.close")}</small>
                    <b>{formatMoney(value().price)}</b>
                  </div>
                  <div>
                    <small>{active() ? t("bank.projected") : t("bank.realized")}</small>
                    <b class={value().net < 0 ? "text-warning" : "met"}>{formatMoney(value().net)}</b>
                  </div>
                </div>
                <Show when={active()}>
                  <progress
                    aria-label={t("bank.options")}
                    max={optionCycles}
                    value={clamp(optionCycles - left(option.due), 0, optionCycles)}
                  />
                </Show>
              </section>
            );
          }}
        </For>
      </div>
      <Show when={finance().options.length < positionLimit}>
        <small class="text-text-secondary">
          {t("bank.expiry", { left: optionCycles, due: state().cycle + optionCycles })}
        </small>
        <For each={listed()}>
          {(b) => {
            const quote = () => bank.optionTerms(b);
            return (
              <div class="bank-issuer">
                <div>
                  <strong>{t(`neighbor.${b}.firm`)}</strong>
                  <span>
                    {t("bank.strike")} · {formatMoney(quote().strike)}
                  </span>
                </div>
                <div class="bank-sides">
                  <For each={optionKinds}>
                    {(kind) => (
                      <Button
                        size="sm"
                        disabled={bank.disclosures.blocked(b) || money() < quote().premium}
                        onClick={() => bank.buyOption(b, kind)}
                      >
                        {kind === "call" ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
                        {t(`bank.kind.${kind}`)} · {formatMoney(quote().premium)}
                      </Button>
                    )}
                  </For>
                </div>
              </div>
            );
          }}
        </For>
      </Show>
    </div>
  );
}

function FuturesDesk() {
  const positions = () => (finance().lastFuture ? [...finance().futures, finance().lastFuture!] : finance().futures);
  return (
    <div class="bank-options">
      <h2>
        <TrendingUp size={21} />
        {t("bank.futures")}
        <Hint label={t("bank.futures")}>
          {t("bank.futureTerms", { amount: formatMoney(futures.margin), cycles: futures.cycles })}
        </Hint>
      </h2>
      <small class="text-text-secondary">
        {t("bank.expiry", { left: futures.cycles, due: state().cycle + futures.cycles })}
      </small>
      <div class="bank-positions">
        <For each={positions()}>
          {(future) => {
            const active = () => future.close === null;
            const value = () => bank.futureValue(future);
            return (
              <section class="bank-ticket">
                <div class="line flex-wrap">
                  <strong>
                    {t(`neighbor.${future.borough}.firm`)} · {t(`bank.side.${future.side}`)}
                  </strong>
                  <b>
                    {active()
                      ? t("bank.expiry", { left: left(future.due), due: future.due })
                      : t("bank.settled", { amount: formatMoney(value().payout), due: future.due })}
                  </b>
                </div>
                <div class="bank-prices">
                  <div>
                    <small>{t("bank.margin")}</small>
                    <b>{formatMoney(futures.margin)}</b>
                  </div>
                  <div>
                    <small>{t("bank.entry")}</small>
                    <b>{formatMoney(future.entry)}</b>
                  </div>
                  <div>
                    <small>{t(active() ? "bank.current" : "bank.close")}</small>
                    <b>{formatMoney(value().price)}</b>
                  </div>
                  <div>
                    <small>{t(active() ? "bank.projected" : "bank.realized")}</small>
                    <b class={value().net < 0 ? "text-warning" : "met"}>{formatMoney(value().net)}</b>
                  </div>
                </div>
                <Show
                  when={active()}
                  fallback={
                    <Show when={!value().payout}>
                      <small>{t("bank.marginCall")}</small>
                    </Show>
                  }
                >
                  <Button size="sm" onClick={() => bank.closeFuture(future.id)}>
                    {t("bank.exitFuture", { amount: formatMoney(value().payout) })}
                  </Button>
                </Show>
              </section>
            );
          }}
        </For>
      </div>
      <Show when={finance().futures.length < positionLimit}>
        <For each={listed()}>
          {(b) => (
            <div class="bank-issuer">
              <div>
                <strong>{t(`neighbor.${b}.firm`)}</strong>
                <span>
                  {t("bank.entry")} · {formatMoney(bank.stockPrice(b).mark)}
                </span>
              </div>
              <div class="bank-sides">
                <For each={futures.sides}>
                  {(side) => (
                    <Button
                      size="sm"
                      disabled={bank.disclosures.blocked(b) || money() < futures.margin}
                      onClick={() => bank.openFuture(b, side)}
                    >
                      {t(`bank.side.${side}`)} · {formatMoney(futures.margin)}
                    </Button>
                  )}
                </For>
              </div>
            </div>
          )}
        </For>
      </Show>
    </div>
  );
}

function InvestmentDesk(props: { quiet: boolean }) {
  const [stake, choose] = createSignal<(typeof principals)[number]>(principals[0]);
  const active = () => finance().venture?.sold === null;
  const canDeposit = () => money() >= stake() && finance().savings + stake() <= 50;
  const depositPrimary = () => !props.quiet && !disclosureActive() && !canList() && !finance().savings && canDeposit();
  const preferredFirm = createMemo(() => {
    if (props.quiet || disclosureActive() || canList() || depositPrimary() || active() || money() < stake()) return;
    const { firms } = state().neighbors;
    return listed()
      .filter((b) => firms[b].stock > 0 && !bank.disclosures.blocked(b))
      .sort((a, b) => firms[b].stock - firms[a].stock)[0];
  });
  const payout = (won: boolean) => formatMoney(bank.proceeds(active() ? finance().venture!.stake : stake(), won));
  const transactions = createMemo(() =>
    state()
      .ledger.filter((e) => ["bond", "maturity", "equity", "dividend"].includes(e.kind))
      .slice(0, 5),
  );
  return (
    <>
      <header class="line gap-2">
        <h2>{t("bank.title")}</h2>
        <Hint label={t("bank.title")}>
          <p>{t("bank.intro")}</p>
          <p>
            <b>{t("bank.gain")}</b> · {t("bank.gainHint")}
          </p>
        </Hint>
      </header>
      <Show when={bank.invested() || bank.stockValue() || finance().income}>
        <div class="bank-balances">
          <div>
            <small>{t("bank.onDeposit")}</small>
            <b>{formatMoney(bank.invested())}</b>
          </div>
          <div>
            <small>{t("bank.valued")}</small>
            <b>{formatMoney(bank.stockValue())}</b>
          </div>
          <div>
            <small>{t("bank.gain")}</small>
            <b class={bank.profit() < 0 ? "text-warning" : "met"}>{formatMoney(bank.profit())}</b>
          </div>
        </div>
      </Show>
      <Show when={finance().income}>
        <div class="line flex-wrap">
          <strong>{t("bank.paid", { amount: formatMoney(finance().income) })}</strong>
          <Show when={finance().income < investmentTarget && !state().work.honors.includes(ProgressionNode.Investment)}>
            <small>{t("bank.toHonor", { amount: formatMoney(investmentTarget - finance().income) })}</small>
          </Show>
        </div>
      </Show>
      <div class="bank-stake">
        <h2>{t("bank.amount")}</h2>
        <div class="actions">
          <For each={principals}>
            {(amount) => (
              <Button
                size="sm"
                variant="secondary"
                active={stake() === amount}
                aria-pressed={stake() === amount}
                onClick={() => choose(amount)}
              >
                {formatMoney(amount)}
              </Button>
            )}
          </For>
        </div>
      </div>
      <Show when={money() < stake() && !finance().savings && !active()}>
        <small class="bank-short">{t("bank.short", { amount: formatMoney(stake() - money()) })}</small>
      </Show>
      <div class="bank-instruments">
        <article class="bank-certificate">
          <div class="bank-seal">
            <span>{t("bank.fixed")}</span>
            {bank.savingsRate()}%
          </div>
          <h3>
            {t("bank.passbook")}
            <Hint label={t("bank.passbook")}>
              <p>{t("bank.fixedTerms", { amount: formatMoney(bank.redemption(stake())) })}</p>
              <Show when={finance().renewSavings}>
                <p>{t("bank.stopRenew")}</p>
              </Show>
            </Hint>
          </h3>
          <Show when={!finance().savings}>
            <p>{t("bank.redeem", { amount: formatMoney(bank.redemption(stake())), left: 12 })}</p>
          </Show>
          <Show when={finance().savings}>
            <div class="bank-running">
              <b>
                {t(finance().renewSavings ? "bank.nextInterest" : "bank.redeem", {
                  amount: formatMoney(
                    bank.redemption(finance().savings) - (finance().renewSavings ? finance().savings : 0),
                  ),
                  left: left(finance().savingsDue),
                })}
              </b>
              <progress
                aria-label={t("bank.passbook")}
                max="12"
                value={clamp(12 - left(finance().savingsDue), 0, 12)}
              />
              <Show when={trained(ProgressionNode.Credit)}>
                <label class="bank-renew">
                  <Checkbox checked={finance().renewSavings} onChange={(e) => bank.renew(e.currentTarget.checked)} />
                  <span>{t("bank.renew", { amount: formatMoney(finance().savings) })}</span>
                </label>
              </Show>
              <Show when={finance().savings + stake() <= 50}>
                <span>{t("bank.topUp", { amount: formatMoney(bank.redemption(finance().savings + stake())) })}</span>
              </Show>
            </div>
          </Show>
          <Show when={finance().savings + stake() > 50}>
            <p>
              {finance().savings === 50
                ? t("bank.max")
                : t("bank.cap", { amount: formatMoney(50 - finance().savings) })}
            </p>
          </Show>
          <Button
            size="sm"
            variant={depositPrimary() ? "primary" : "secondary"}
            disabled={!canDeposit()}
            onClick={() => bank.save(stake())}
          >
            {t("bank.deposit", { amount: formatMoney(stake()) })}
          </Button>
        </article>
        <Show when={trained(ProgressionNode.Venture) && (listed().length || finance().venture)}>
          <article class="bank-notes">
            <small>{t("bank.risk")}</small>
            <h3>
              {t("bank.note")}
              <Hint label={t("bank.note")}>{t("bank.rules", { win: payout(true), loss: payout(false) })}</Hint>
            </h3>
            <div
              class="line flex-wrap"
              aria-label={t("bank.rules", { win: payout(true), loss: payout(false) })}
              role="group"
            >
              <b class="met inline-flex items-center gap-1">
                <TrendingUp size={16} aria-hidden="true" />
                {payout(true)}
              </b>
              <b class="text-warning inline-flex items-center gap-1">
                <TrendingDown size={16} aria-hidden="true" />
                {payout(false)}
              </b>
            </div>
            <Show when={finance().venture}>
              {(note) => {
                const units = () => note().sold ?? state().neighbors.firms[note().borough].sold - note().baseline;
                const issuer = () => t(`neighbor.${note().borough}.firm`);
                return (
                  <Show
                    when={active()}
                    fallback={
                      <p role="status" class="bank-result">
                        {t("bank.result", {
                          name: issuer(),
                          sold: units(),
                          target: note().target,
                          stake: formatMoney(note().stake),
                          amount: formatMoney(bank.proceeds(note().stake, units() >= note().target)),
                        })}
                      </p>
                    }
                  >
                    <div class="bank-running">
                      <strong>{issuer()}</strong>
                      <span>{t("bank.booked", { amount: formatMoney(note().stake), cycles: left(note().due) })}</span>
                      <progress
                        aria-label={t("bank.note")}
                        value={Math.min(units(), note().target)}
                        max={note().target}
                      />
                      <b>{t("bank.progress", { sold: units(), target: note().target })}</b>
                    </div>
                  </Show>
                );
              }}
            </Show>
            <Show when={!active()}>
              <For each={listed()}>
                {(b) => {
                  const firm = () => state().neighbors.firms[b];
                  return (
                    <div class="bank-issuer">
                      <div>
                        <strong>{t(`neighbor.${b}.firm`)}</strong>
                        <span>
                          {t("bank.target", {
                            units: bank.salesTarget(b),
                            good: t(`resource.${neighborsByBorough[b].output}`),
                          })}
                        </span>
                        <small>{t("bank.activity", { ready: firm().stock, sold: firm().sold })}</small>
                      </div>
                      <Button
                        variant={preferredFirm() === b ? "primary" : "secondary"}
                        size="sm"
                        disabled={bank.disclosures.blocked(b) || money() < stake()}
                        onClick={() => bank.back(b, stake())}
                      >
                        {t("bank.back", { amount: formatMoney(stake()) })}
                      </Button>
                    </div>
                  );
                }}
              </For>
            </Show>
          </article>
        </Show>
      </div>
      <Show when={transactions().length}>
        <Collapse class="bank-statement" title={t("bank.statements")}>
          <For each={transactions()}>
            {(entry) => (
              <div class="line">
                <span>{t(`city.ledger.${entry.kind}`)}</span>
                <b class={entry.amount > 0 ? "met" : ""}>{formatMoney(entry.amount)}</b>
              </div>
            )}
          </For>
        </Collapse>
      </Show>
    </>
  );
}
export function Finance(props: { quiet: boolean }) {
  return (
    <>
      <Show when={district.investor()}>
        <InvestmentDesk quiet={props.quiet} />
      </Show>
      <Show when={trained(ProgressionNode.Directors)}>
        <DisclosureDesk quiet={props.quiet} />
      </Show>
      <Show when={district.investor() && !district.company().name} fallback={<Markets quiet={props.quiet} />}>
        <Collapse
          class="bank-statement"
          title={t("bank.more")}
          open={
            !!(
              bank.exposure().count ||
              finance().lastFuture ||
              finance().lastOption ||
              finance().predictions.length ||
              finance().lastPrediction ||
              finance().bondDue ||
              bank.stockValue()
            )
          }
        >
          <Markets quiet={props.quiet} />
        </Collapse>
      </Show>
    </>
  );
}

function PredictionDesk() {
  const [stake, choose] = createSignal<(typeof principals)[number]>(principals[0]);
  const question = (market: (typeof predictionMarkets)[number], target: number) =>
    t(`prediction.market.${market}`, {
      target: market === "indexAbove" ? formatNumber(target, digits) : String(Math.round(target)),
    });
  const contracts = () =>
    finance().lastPrediction ? [...finance().predictions, finance().lastPrediction!] : finance().predictions;
  return (
    <div class="bank-options">
      <h2>
        <Ticket size={21} />
        {t("prediction.title")}
        <Hint label={t("prediction.title")}>{t("prediction.hint", { cycles: predictionCycles })}</Hint>
      </h2>
      <small class="text-text-secondary">
        {t("bank.expiry", { left: predictionCycles, due: state().cycle + predictionCycles })}
      </small>
      <div class="bank-positions">
        <For each={contracts()}>
          {(p) => (
            <section class="bank-ticket">
              <strong>{question(p.market, p.target)}</strong>
              <div class="line flex-wrap">
                <span>
                  {t(`prediction.side.${p.side}`)} · {formatMoney(p.stake)} · {bank.odds(p.market, p.side).toFixed(2)}×
                </span>
                <b>
                  {p.outcome === null
                    ? t("bank.expiry", { due: p.due, left: left(p.due) })
                    : t("bank.settled", {
                        due: p.due,
                        amount: formatMoney(p.outcome === (p.side === "yes") ? bank.predictionPayout(p) : 0),
                      })}
                </b>
              </div>
            </section>
          )}
        </For>
      </div>
      <Show when={finance().predictions.length < 2}>
        <div class="actions flex-wrap" role="group" aria-label={t("bank.amount")}>
          <For each={principals}>
            {(amount) => (
              <Button
                size="sm"
                active={stake() === amount}
                aria-pressed={stake() === amount}
                aria-label={t("prediction.stake", { amount: formatMoney(amount) })}
                onClick={() => choose(amount)}
              >
                {formatMoney(amount)}
              </Button>
            )}
          </For>
        </div>
        <For each={predictionMarkets}>
          {(market) => (
            <div class="bank-issuer">
              <strong>{question(market, bank.predictionTarget(market))}</strong>
              <div class="bank-sides">
                <For each={predictionSides}>
                  {(side) => (
                    <Button size="sm" disabled={money() < stake()} onClick={() => bank.predict(market, side, stake())}>
                      {t(`prediction.side.${side}`)} · {bank.odds(market, side).toFixed(2)}×
                    </Button>
                  )}
                </For>
              </div>
            </div>
          )}
        </For>
      </Show>
    </div>
  );
}

function Markets(props: { quiet: boolean }) {
  const [confirm, setConfirm] = createSignal(false);
  return (
    <div class="academy city-finance">
      <h2>
        <Landmark size={21} />
        {district.investor() ? t("bank.bonds") : t("bank.title")}
      </h2>
      <div class="tech-lines">
        <Show when={district.company().name && trained(ProgressionNode.Credit)}>
          <article>
            <div class="line">
              <strong>{t("bank.company")}</strong>
              <Hint label={t("bank.company")}>{t("bank.hint", { amount: formatMoney(bank.loanTotal()) })}</Hint>
            </div>
            <Show when={!finance().debt}>
              <p>{t("hint.loan", { amount: formatMoney(bank.loanTotal()) })}</p>
            </Show>
            <Button size="sm" disabled={finance().debt > 0} onClick={bank.borrow}>
              {finance().debt ? t("bank.due", { amount: formatMoney(finance().debt) }) : t("bank.loan")}
            </Button>
          </article>
        </Show>
        <article>
          <Show when={!finance().bondDue}>
            <p>{t("bank.maturity", { amount: formatMoney(bank.bondTerms()), cycles: 40 })}</p>
          </Show>
          <Button size="sm" disabled={!!finance().bondDue || money() < 500} onClick={bank.buyBond}>
            {finance().bondDue
              ? t("bank.maturity", {
                  amount: formatMoney(finance().bondPayout),
                  cycles: left(finance().bondDue),
                })
              : t("bank.buyBond")}
          </Button>
        </article>
      </div>
      <Show when={listed().length && trained(ProgressionNode.Equity)}>
        <h2>
          <TrendingUp size={21} />
          {t("bank.shares")}
          <Hint label={t("bank.shares")}>{t("bank.sharesHint")}</Hint>
        </h2>
        <For each={state().metro.open}>
          {(b) => (
            <Show when={state().neighbors.firms[b].active}>
              <div class="line flex-wrap">
                <div>
                  <strong>{t(`neighbor.${b}.firm`)}</strong>
                  <Show when={finance().holdings[b]}>
                    <small> · {t("bank.sharesHeld", { count: finance().holdings[b] })}</small>
                    <small class="block">
                      {t("bank.shareBasis", {
                        cost: formatMoney(bank.averageCost(b)),
                        gain: formatMoney(bank.stockPrice(b).bid - bank.averageCost(b)),
                      })}
                    </small>
                  </Show>
                </div>
                <div class="actions">
                  <Button
                    size="sm"
                    disabled={
                      bank.disclosures.blocked(b) || money() < bank.stockPrice(b).ask || finance().holdings[b] === 10
                    }
                    onClick={() => bank.shares(b, "buy")}
                  >
                    {t("bank.buy", { amount: formatMoney(bank.stockPrice(b).ask) })}
                  </Button>
                  <Button size="sm" disabled={!finance().holdings[b]} onClick={() => bank.shares(b, "sell")}>
                    {t("bank.sell", { amount: formatMoney(bank.stockPrice(b).bid) })}
                  </Button>
                </div>
              </div>
              <Show when={trained(ProgressionNode.Directors)}>
                <BoardSeat borough={b} />
              </Show>
            </Show>
          )}
        </For>
        <Show when={!district.investor()}>
          <small>{t("bank.paid", { amount: formatMoney(finance().income) })}</small>
        </Show>
        <Show when={district.investor()}>
          <Show when={bank.exposure().count}>
            <div class="bank-balances">
              <div>
                <small>{t("bank.active")}</small>
                <b>
                  {bank.exposure().count} / {positionLimit * 2}
                </b>
              </div>
              <div>
                <small>{t("bank.locked")}</small>
                <b>{formatMoney(bank.exposure().margin)}</b>
              </div>
              <div>
                <small>{t("exchange.unrealized")}</small>
                <b class={bank.exposure().net < 0 ? "text-warning" : "met"}>{formatMoney(bank.exposure().net)}</b>
              </div>
            </div>
          </Show>
          <Show when={trained(ProgressionNode.Options)}>
            <OptionDesk />
          </Show>
          <Show when={trained(ProgressionNode.Futures)}>
            <FuturesDesk />
          </Show>
        </Show>
      </Show>
      <Show when={trained(ProgressionNode.Prediction)}>
        <PredictionDesk />
      </Show>
      <Show when={trained(ProgressionNode.Listing) && district.company().name && state().stage >= 2}>
        <h2>
          <Banknote size={21} />
          {t("bank.public")}
          <Hint label={t("bank.public")}>{t("bank.private")}</Hint>
        </h2>
        <Show
          when={!finance().listed}
          fallback={
            <strong class="met">{t("bank.listed", { amount: formatMoney(finance().shareholderPayments) })}</strong>
          }
        >
          <Show when={confirm() || !!finance().debt || state().stage < 3}>
            <p>{t("bank.private")}</p>
          </Show>
          <div class="actions">
            <Button
              size="sm"
              variant={!props.quiet && !disclosureActive() && canList() ? "primary" : "secondary"}
              disabled={!canList()}
              onClick={() => (confirm() ? bank.list() : setConfirm(true))}
            >
              {confirm() ? t("bank.confirm") : t("bank.list", { amount: formatMoney(bank.offering()) })}
            </Button>
            <Show when={confirm()}>
              <Button size="sm" onClick={() => setConfirm(false)}>
                {t("city.cancel")}
              </Button>
            </Show>
          </div>
        </Show>
      </Show>
      <Show when={trained(ProgressionNode.Listing) && district.company().name && state().metro.open.length > 1}>
        <h2>
          <Scale size={21} />
          {t("bank.ballot")}
          <Hint label={t("bank.ballot")}>{t("bank.vote")}</Hint>
        </h2>
        <div class="opportunities">
          <For each={policies}>
            {(policy) => (
              <Button
                active={finance().policy === policy}
                disabled={state().cycle < finance().nextBallot}
                onClick={() => bank.vote(policy)}
              >
                <strong>{t(`bank.policy.${policy}`)}</strong>
                <span>{t(`bank.effect.${policy}`)}</span>
              </Button>
            )}
          </For>
        </div>
        <div class="line">
          <small>{t("bank.tax", { rate: Math.round(bank.rate() * 100), amount: formatMoney(finance().taxes) })}</small>
          <Show when={state().cycle < finance().nextBallot}>
            <small>{t("bank.lock", { count: left(finance().nextBallot) })}</small>
          </Show>
        </div>
      </Show>
    </div>
  );
}
