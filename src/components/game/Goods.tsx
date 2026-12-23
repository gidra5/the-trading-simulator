import { createSignal, For, Show } from "solid-js";
import { ArrowUpRight, ArrowDownLeft } from "lucide-solid";
import { goods, type Good } from "../../economy/district";
import { t } from "../../i18n/game";
import { actor, district } from "../../routes/game/state";
import { Button } from "../../ui-kit/Button";
import { TextInput } from "../../ui-kit/TextInput";
import { Field } from "../../ui-kit/Field";
import { Panel } from "../../ui-kit/Panel";
import { formatMoney } from "./format";

const { resources } = actor.inventory;
function Route(props: { good: Good }) {
  const g = props.good;
  const rule = () => district.state().routes[g];
  const [reserve, setReserve] = createSignal(rule()?.reserve ?? 12);
  const [floor, setFloor] = createSignal(rule()?.floor ?? 0);
  return (
    <div class="route">
      <Field label={t("city.reserve")}>
        <TextInput
          disabled={!!rule()}
          type="number"
          min={0}
          step={1}
          value={reserve()}
          onInput={(e) => setReserve(e.currentTarget.valueAsNumber)}
        />
      </Field>
      <Field label={t("city.floor")}>
        <TextInput
          disabled={!!rule()}
          type="number"
          min={0}
          step={0.01}
          value={floor()}
          onInput={(e) => setFloor(e.currentTarget.valueAsNumber)}
        />
      </Field>
      <Button
        size="sm"
        active={!!rule()}
        disabled={!(reserve() >= 0 && floor() >= 0)}
        onClick={() => district.setRoute(g, rule() ? null : { reserve: Math.ceil(reserve()), floor: floor() })}
      >
        {t(rule() ? "city.stop" : "city.auto")}
      </Button>
    </div>
  );
}
export function Goods() {
  return (
    <div class="city-page">
      <div class="line">
        <h1>{t("city.goods")}</h1>
        <small>{t("city.storage", { count: district.capacity() })}</small>
      </div>
      <p>{t("city.demand")}</p>
      <Show when={district.depots()}>
        <p>{t("city.routeHint", { count: 4 + Math.min(10, district.company().wins.bridge) })}</p>
      </Show>
      <For each={goods}>
        {(g) => (
          <Show when={district.unlocked(g)}>
            <Panel
              title={t(`resource.${g}`)}
              actions={
                <strong>
                  {Math.floor(resources()[g])} / {district.capacity()}
                </strong>
              }
            >
              <div class="actions">
                <For each={[1, 5]}>
                  {(count) => (
                    <Button
                      size="sm"
                      disabled={resources()[g] < count}
                      onClick={() => district.trade(g, count, "sale")}
                    >
                      <ArrowUpRight size={15} class="met" />
                      {t("city.sell", { count, price: formatMoney(district.quoteTrade(g, count, "sale").price) })}
                    </Button>
                  )}
                </For>
                <For each={[1, 5]}>
                  {(count) => (
                    <Button
                      size="sm"
                      disabled={
                        resources().Money < district.quoteTrade(g, count, "purchase").price ||
                        resources()[g] + count > district.capacity()
                      }
                      onClick={() => district.trade(g, count, "purchase")}
                    >
                      <ArrowDownLeft size={15} />
                      {t("city.buy", { count, price: formatMoney(district.quoteTrade(g, count, "purchase").price) })}
                    </Button>
                  )}
                </For>
              </div>
              <Show when={district.depots()}>
                <Route good={g} />
              </Show>
            </Panel>
          </Show>
        )}
      </For>
      <h2>{t("city.activity")}</h2>
      <For each={district.state().ledger} fallback={<p>{t("city.empty")}</p>}>
        {(entry) => (
          <div class="line">
            <span>
              #{entry.cycle} · {t(`city.ledger.${entry.kind}`)}
            </span>
            <b classList={{ met: entry.amount > 0 }}>{formatMoney(entry.amount)}</b>
          </div>
        )}
      </For>
    </div>
  );
}
