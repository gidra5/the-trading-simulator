import { For, Show, createSignal } from "solid-js";
import { BadgeDollarSign, HardHat } from "lucide-solid";
import { roles, wages, projects, progressBid } from "../../economy/company";
import { cycleMs, goods } from "../../economy/district";
import { t } from "../../i18n/game";
import { actor, district, time } from "../../routes/game/state";
import { Button } from "../../ui-kit/Button";
import { Panel } from "../../ui-kit/Panel";
import { TextInput } from "../../ui-kit/TextInput";
import { Stock } from "./EconomyBody";
import { formatMoney } from "./format";

const { company, hired } = district;
const { resources } = actor.inventory;
export function Company() {
  const [name, setName] = createSignal("");
  return (
    <div class="city-page">
      <Show
        when={company().name}
        fallback={
          <>
            <h1>{t("firm.start")}</h1>
            <p>{t("firm.hint")}</p>
            <form
              class="actions"
              onSubmit={(e) => {
                e.preventDefault();
                district.register(name());
              }}
            >
              <TextInput
                class="max-w-80"
                aria-label={t("firm.name")}
                placeholder={t("firm.name")}
                maxlength={32}
                value={name()}
                onInput={(e) => setName(e.currentTarget.value)}
              />
              <Button variant="primary" type="submit" disabled={!name().trim()}>
                {t("firm.register")}
              </Button>
            </form>
          </>
        }
      >
        <h1>{company().name}</h1>
        <div class="line">
          <strong>
            <HardHat size={17} />
            {t("firm.team")}
          </strong>
          <b>{t("firm.pay", { amount: formatMoney(district.payroll()) })}</b>
        </div>
        <p>{t("firm.payHint")}</p>
        <Show when={company().strikes && !company().staff.length}>
          <small class="text-warning">{t("firm.quit")}</small>
        </Show>
        <div class="career-grid">
          <For each={roles}>
            {(role) => (
              <Panel title={t(`firm.role.${role}`)} bodyClass="grid gap-3">
                <p>{t(`firm.task.${role}`)}</p>
                <Button size="sm" active={hired(role)} onClick={() => district.hire(role)}>
                  {t(hired(role) ? "firm.fire" : "firm.hire", { amount: formatMoney(wages[role]) })}
                </Button>
              </Panel>
            )}
          </For>
        </div>
        <div class="line">
          <strong>
            <BadgeDollarSign size={17} />
            {t("firm.bids")}
          </strong>
          <small>{t("firm.expired", { count: company().failed })}</small>
        </div>
        <p>{t("firm.bidHint")}</p>
        <Show
          when={company().project}
          fallback={
            <div class="career-grid">
              <For each={projects}>
                {(id) => {
                  const offer = () => progressBid(id, company().wins[id]);
                  return (
                    <Show when={id !== "bridge" || district.state().deliveries >= 7}>
                      <Panel title={t(`firm.job.${id}`)} bodyClass="grid gap-3">
                        <small>
                          {t("firm.won", { count: company().wins[id] })} · {(offer().cycles * cycleMs) / 1000}s
                        </small>
                        <Stock cargo={offer().cargo} />
                        <b class="reward">{formatMoney(offer().payment)}</b>
                        <p>{t(`firm.reward.${id}`)}</p>
                        <Button
                          size="sm"
                          disabled={resources().Money < offer().deposit}
                          onClick={() => district.bidFor(id)}
                        >
                          {t("firm.accept", { amount: formatMoney(offer().deposit) })}
                        </Button>
                      </Panel>
                    </Show>
                  );
                }}
              </For>
            </div>
          }
        >
          {(id) => (
            <Panel title={t(`firm.job.${id()}`)} bodyClass="grid gap-3">
              <div class="line">
                <b class="reward">{formatMoney(company().payment)}</b>
                <b>{t("city.time", { seconds: Math.ceil((company().deadline * cycleMs - time.time()) / 1000) })}</b>
              </div>
              <Stock cargo={company().remaining} />
              <Button
                variant="primary"
                disabled={!goods.some((g) => company().remaining[g] && resources()[g] >= 1)}
                onClick={district.supply}
              >
                {t("firm.supply")}
              </Button>
            </Panel>
          )}
        </Show>
      </Show>
    </div>
  );
}
