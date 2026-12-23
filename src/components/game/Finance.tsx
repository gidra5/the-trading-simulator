import { Banknote, Landmark, Scale, TrendingUp } from "lucide-solid";
import { createSignal, For, Show } from "solid-js";
import { policies } from "../../economy/finance";
import { actor, district } from "../../routes/game/state";
import { t } from "../../i18n/game";
import { Button } from "../../ui-kit/Button";
import { formatMoney } from "./format";
const { bank, state } = district;
const finance = () => state().finance;
const money = () => actor.inventory.resources().Money;
export function Finance() {
  const [confirm, setConfirm] = createSignal(false);
  return (
    <div class="academy city-finance">
      <h2>
        <Landmark size={21} />
        {t("bank.title")}
      </h2>
      <div class="tech-lines">
        <article>
          <p>{t("bank.hint")}</p>
          <Button size="sm" disabled={finance().debt > 0} onClick={bank.borrow}>
            {finance().debt ? t("bank.due", { amount: formatMoney(finance().debt) }) : t("bank.loan")}
          </Button>
        </article>
        <article>
          <p>{t("bank.bond")}</p>
          <Button size="sm" disabled={!!finance().bondDue || money() < 500} onClick={bank.buyBond}>
            {finance().bondDue ? t("bank.maturity", { cycles: finance().bondDue - state().cycle }) : t("bank.buyBond")}
          </Button>
        </article>
      </div>
      <Show when={state().deliveries >= 6}>
        <h2>
          <TrendingUp size={21} />
          {t("bank.shares")}
        </h2>
        <p>{t("bank.sharesHint")}</p>
        <For each={state().metro.open}>
          {(b) => (
            <Show when={state().neighbors.firms[b].active}>
              <div class="line flex-wrap">
                <div>
                  <strong>{t(`neighbor.${b}.firm`)}</strong>
                  <small>{t("bank.sharesHeld", { count: finance().holdings[b] })}</small>
                </div>
                <div class="actions">
                  <Button
                    size="sm"
                    disabled={money() < bank.stockPrice(b).ask || finance().holdings[b] === 10}
                    onClick={() => bank.shares(b, "buy")}
                  >
                    {t("bank.buy", { amount: formatMoney(bank.stockPrice(b).ask) })}
                  </Button>
                  <Button size="sm" disabled={!finance().holdings[b]} onClick={() => bank.shares(b, "sell")}>
                    {t("bank.sell", { amount: formatMoney(bank.stockPrice(b).bid) })}
                  </Button>
                </div>
              </div>
            </Show>
          )}
        </For>
        <small>{t("bank.paid", { amount: formatMoney(finance().income) })}</small>
      </Show>
      <Show when={state().stage >= 2}>
        <h2>
          <Banknote size={21} />
          {t("bank.public")}
        </h2>
        <Show
          when={!finance().listed}
          fallback={
            <strong class="met">{t("bank.listed", { amount: formatMoney(finance().shareholderPayments) })}</strong>
          }
        >
          <p>{t("bank.private")}</p>
          <div class="actions">
            <Button
              size="sm"
              variant="primary"
              disabled={!!finance().debt || state().stage < 3}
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
      <Show when={state().metro.open.length > 1}>
        <h2>
          <Scale size={21} />
          {t("bank.ballot")}
        </h2>
        <p>{t("bank.vote")}</p>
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
          <small>{t("bank.tax", { amount: formatMoney(finance().taxes) })}</small>
          <Show when={state().cycle < finance().nextBallot}>
            <small>{t("bank.lock", { count: finance().nextBallot - state().cycle })}</small>
          </Show>
        </div>
      </Show>
    </div>
  );
}
