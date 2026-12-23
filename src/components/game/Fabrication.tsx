import { Cog, FlaskConical, Wheat, Wrench, ArrowRight, Award, Scissors, Factory, Newspaper } from "lucide-solid";
import { Dynamic } from "solid-js/web";
import { createSignal, For, Show } from "solid-js";
import { goods } from "../../economy/district";
import { items, recipes, trades } from "../../economy/fabrication";
import { actor, district } from "../../routes/game/state";
import { t } from "../../i18n/game";
import { Radio } from "../../ui-kit/Radio";
import { Panel } from "../../ui-kit/Panel";
import { Button } from "../../ui-kit/Button";
import { formatMoney } from "./format";
import "./fabrication.css";
const { fabrication: f } = district;
const { resources } = actor.inventory;
const icons = {
  bakery: Wheat,
  laboratory: FlaskConical,
  mill: Scissors,
  foundry: Factory,
  printingHouse: Newspaper,
  railshop: Cog,
};
const options = trades.map((value) => ({ value, label: t(`bench.${value}`) }));
export function Fabrication() {
  const [trade, pick] = createSignal(f.bench().line ? recipes[f.bench().line!].trade : "bakery");
  const tools = () => 2 * (f.bench().tools + 1);
  return (
    <div class="fabrication">
      <div class="article-title">
        <h2>
          <Dynamic component={icons[trade()]} size={20} />
          {t("bench.title")}
        </h2>
        <span>{t("bench.cash", { units: f.bench().sold, amount: formatMoney(f.bench().revenue) })}</span>
      </div>
      <div class="bench-row">
        <Radio options={options} value={trade()} onChange={pick} />
        <b>{t("bench.level", { level: f.bench().tools })}</b>
        <Show when={f.bench().tools < 3}>
          <Button
            size="sm"
            title={t("bench.toolTip", { count: tools() })}
            disabled={resources().Tools < tools()}
            onClick={f.tune}
          >
            <Wrench size={15} />
            {t("bench.tools", { count: tools() })}
          </Button>
        </Show>
      </div>
      <small>{t("bench.training")}</small>
      <div class="bench-row">
        <Show
          when={f.bench().specialty}
          fallback={
            <Show
              when={f.batches(trade()) >= 8}
              fallback={<small>{t("bench.practice", { count: f.batches(trade()) })}</small>}
            >
              <Button size="sm" onClick={() => f.specialize(trade())}>
                <Award size={16} />
                {t("bench.master", { name: t(`bench.${trade()}`) })}
              </Button>
            </Show>
          }
        >
          {(s) => <strong>{t("bench.chosen", { name: t(`bench.${s()}`) })}</strong>}
        </Show>
      </div>
      <div class="bench-grid">
        <For each={items.filter((i) => recipes[i].trade === trade())}>
          {(i) => {
            const r = recipes[i];
            const lot = () => f.lot(i);
            const assigned = () => f.bench().line === i;
            const name = t(`bench.${i}`);
            const cost = () => f.requiredTech(i);
            return (
              <Panel class="bench-card" bodyClass="bench-recipe" title={t("bench.batch", { name, count: lot().units })}>
                <Show
                  when={f.known(i)}
                  fallback={<small>{t("bench.unlock", { name: t(`school.tech.${cost()!}`) })}</small>}
                >
                  <div class="bench-inputs">
                    <For each={goods.filter((g) => r.goods[g])}>
                      {(g) => (
                        <span classList={{ met: resources()[g] >= r.goods[g]! }}>
                          {t(`resource.${g}`)}{" "}
                          <b>
                            {Math.floor(resources()[g])}/{r.goods[g]}
                          </b>
                        </span>
                      )}
                    </For>
                    <For each={items.filter((p) => r.parts[p])}>
                      {(p) => (
                        <span classList={{ met: f.lot(p).units >= r.parts[p]! }}>
                          {t(`bench.${p}`)}{" "}
                          <b>
                            {f.lot(p).units}/{r.parts[p]}
                          </b>
                        </span>
                      )}
                    </For>
                  </div>
                  <div class="bench-row">
                    <Button size="sm" variant="primary" disabled={!f.possible(i)} onClick={() => f.craft(i)}>
                      <ArrowRight size={14} />
                      {t("bench.craft", { units: r.yield })}
                    </Button>
                    <small>{t("bench.hand", { percent: f.grade(i, false) })}</small>
                  </div>
                  <Show when={f.canAutomate() || assigned()}>
                    <Button size="sm" active={assigned()} onClick={() => f.assign(i)}>
                      {t(assigned() ? "bench.off" : "bench.on")}
                    </Button>
                  </Show>
                  <div class="bench-row">
                    <span>{t("bench.rate", { price: formatMoney(f.price(i)) })}</span>
                    <Show when={f.demand() === i}>
                      <b class="reward">{t("bench.deal")}</b>
                    </Show>
                  </div>
                  <Show when={lot().units}>
                    <div class="bench-row">
                      <Button size="sm" onClick={() => f.sell(i)}>
                        {t("bench.sell", { count: lot().units, price: formatMoney(f.price(i) * lot().units) })}
                      </Button>
                      <small>{t("bench.grade", { percent: lot().grade })}</small>
                    </div>
                  </Show>
                </Show>
              </Panel>
            );
          }}
        </For>
      </div>
      <Panel title={t("bench.automatic")}>
        <small>{t(f.canAutomate() ? "bench.autoHelp" : "bench.machine")}</small>
        <Show when={f.bench().line}>
          {(i) => (
            <div class="bench-row">
              <b>{t("bench.active", { product: t(`bench.${i()}`), next: t(`bench.${f.next(i())}`) })}</b>
              <Show when={!f.possible(f.next(i())) || !f.canAutomate()}>
                <span class="text-warning">{t("bench.needs")}</span>
              </Show>
              <Button size="sm" onClick={() => f.assign(i())}>
                {t("bench.off")}
              </Button>
            </div>
          )}
        </Show>
      </Panel>
    </div>
  );
}
