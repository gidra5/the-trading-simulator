import { createEffect, createMemo, createSignal, For, onCleanup, Show } from "solid-js";
import { ArrowRight, Store, Handshake, Wheat, GraduationCap } from "lucide-solid";
import { blocs } from "../../economy/council";
import { Checkbox } from "../../ui-kit/Checkbox";
import { accounts, classes, comfortGoods, tierGoods, families, sectors } from "../../economy/circulation";
import { goods, type Good } from "../../economy/district";
import { lifestyleTier, privateProviders, staples } from "../../economy/residents";
import { t } from "../../i18n/game";
import { online } from "../../partners/online";
import { ProgressionNode as N } from "../../progression/data";
import { actor, district } from "../../routes/game/state";
import { Button } from "../../ui-kit/Button";
import { Hint } from "../../ui-kit/Hint";
import { Metric } from "../../ui-kit/Metric";
import { Panel } from "../../ui-kit/Panel";
import { Field } from "../../ui-kit/Field";
import { Select } from "../../ui-kit/Select";
import { Radio } from "../../ui-kit/Radio";
import { subviewAttention } from "./attention";
import { formatAmount, formatMoney } from "./format";
import { knownProduct } from "./workshop";
import "./residents.css";

const trained = actor.progression.isComplete;
const { inventory } = actor;
const { resources, circulation: c } = inventory;
const street = district.residents;
const cycle = () => district.state().cycle;
const till = () => c.state().stand;
const family = (i: number) => c.state().residents[i];
const broker = () => Math.max(0, actor.account.portfolio().Money);
const pages = ["market", "ledger", "ledgerBook"] as const;
function Storefront() {
  const providers = createMemo(() => privateProviders(district.state().plots));
  return (
    <Panel
      class="grocery"
      title={
        <span>
          <Store size={17} />
          {t("people.shop")}
          <Hint label={t("people.shop")}>
            <p>{t("people.intro")}</p>
            <p>{t("people.terms")}</p>
          </Hint>
        </span>
      }
      actions={
        <Show when={till().sales}>
          <b class="reward">{t("people.sold", { count: till().sales, cash: formatMoney(till().revenue) })}</b>
        </Show>
      }
    >
      <div class="retail-controls">
        <For each={staples}>
          {(g) => (
            <Field label={t(`resource.${g}`)}>
              <Select
                value={String(till()[g])}
                onChange={(e) => street.post(g, +e.currentTarget.value)}
                options={Array.from({ length: g === "Food" ? 21 : 51 }, (_, i) => ({
                  label: i ? formatMoney(i) : t("people.off"),
                  value: String(i),
                }))}
              />
              <small>{t("people.yard", { amount: formatMoney(street.price(g)) })}</small>
            </Field>
          )}
        </For>
        <Field label={t("people.keep")}>
          <Select
            value={String(till().reserve)}
            onChange={(e) => street.post("reserve", +e.currentTarget.value)}
            options={[0, 1, 3, 6, 12, 24, 36, 48, 60, 80, 100].map((n) => ({ label: String(n), value: String(n) }))}
          />
        </Field>
      </div>
      <div class="retail-extras">
        <Show when={trained(N.Engineering)}>
          <div>
            <label class="flex cursor-pointer items-center gap-2">
              <Checkbox checked={till().craftRetail} onChange={(e) => street.craftRetail(e.currentTarget.checked)} />
              <b>{t("people.craftRetail", { count: till().crafted })}</b>
            </label>
            <Show when={till().craftRetail}>
              <div class="retail-catalog">
                <For each={Object.keys(tierGoods) as (keyof typeof tierGoods)[]}>
                  {(tier) => {
                    const products = createMemo(() => tierGoods[tier].filter(knownProduct));
                    return (
                      <Show when={products().length}>
                        <small>
                          <b>
                            {t(`people.tier.${tier}`)} · {t(`people.range.${tier}`)}
                          </b>{" "}
                          {products()
                            .map((item) => t(`bench.${item}`))
                            .join(" · ")}
                        </small>
                      </Show>
                    );
                  }}
                </For>
              </div>
            </Show>
          </div>
        </Show>
        <For each={["clinic", "college"] as const}>
          {(kind) => (
            <div>
              <b classList={{ reward: providers()[kind] }}>
                {t(`building.${kind}`)} · {t(providers()[kind] ? "people.active" : "people.openProvider")}
              </b>
              <small>
                {t(`people.private.${kind}`, { count: kind === "clinic" ? till().visits : till().tuition })}
              </small>
            </div>
          )}
        </For>
      </div>
    </Panel>
  );
}
function Households(props: { trace: (id: string) => void }) {
  return (
    <>
      <div class="article-title">
        <h2>{t("people.market")}</h2>
        <small>{t("people.live", { count: 4 - (cycle() % 4) })}</small>
      </div>
      <div class="resident-grid">
        <For each={families}>
          {(id, index) => {
            const h = () => family(index()),
              name = () => t(`people.owner.${id}`),
              group = classes[index()];
            return (
              <article class="resident-line" data-class={group}>
                <header>
                  <span>{t(`council.bloc.${group}`)}</span>
                  <b>{formatMoney(h().cash)}</b>
                </header>
                <div>
                  <h3>{name()}</h3>
                  <Show when={h().skilled}>
                    <GraduationCap size={17} aria-label={t("people.school")} />
                  </Show>
                  <Show when={h().short}>
                    <strong class="text-warning">{t("people.short")}</strong>
                  </Show>
                </div>
                <Show when={h().income || h().spent}>
                  <div class="home-budget">
                    {t("people.funds", { earned: formatMoney(h().income), spent: formatMoney(h().spent) })}
                  </div>
                </Show>
                <div class="comfort">
                  <b class="lifestyle">{t(`people.tier.${lifestyleTier(h().prosperity)}`)}</b>
                  <meter min={0} max={100} value={h().prosperity} aria-label={t("people.prosperity")} />
                  <b>{h().prosperity}</b>
                </div>
                <footer>
                  <small>{t("people.fridge", { food: h().food, meals: h().meals, care: h().visits })}</small>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={t("people.trace", { name: name() })}
                    onClick={() => props.trace(id)}
                  >
                    <ArrowRight size={16} />
                  </Button>
                </footer>
              </article>
            );
          }}
        </For>
      </div>
    </>
  );
}
type UnionProps = { inspect: (i: number) => void; quiet: boolean };
function Union(props: UnionProps) {
  const remaining = () => c.state().relief - cycle();
  const canSettle = () => trained(N.Labor) && resources().Money >= street.settlement();
  const settlePrimary = () => canSettle() && !props.quiet;
  return (
    <Panel
      class="labor-office"
      title={
        <span>
          <Handshake size={18} />
          {t("people.union")}
          <Hint label={t("people.union")}>
            <p>{t("people.termsWork")}</p>
            <Show when={trained(N.Outreach)}>
              <p>{t("people.lobbyHint")}</p>
            </Show>
            <Show when={trained(N.Labor)}>
              <p>
                <strong>{t("people.deal")}</strong> {t("people.benefits")}
              </p>
              <p>
                <strong>{t("people.help")}</strong> {t("people.helpHint")}
              </p>
            </Show>
          </Hint>
        </span>
      }
      actions={<b class="reward">{t("people.voice", { amount: c.state().influence, count: c.state().walkouts })}</b>}
    >
      <Show when={subviewAttention.households()}>
        <p class="text-warning">{t("people.strike")}</p>
        <div class="line flex-wrap">
          <Show when={trained(N.Labor)}>
            <Button
              variant={settlePrimary() ? "primary" : "secondary"}
              attention={settlePrimary() ? "urgent" : undefined}
              disabled={!canSettle()}
              onClick={street.settleStrike}
            >
              {t("people.settle", { cost: street.settlement() })}
            </Button>
          </Show>
          <Button
            variant={!canSettle() && !props.quiet ? "primary" : "secondary"}
            onClick={() => props.inspect(c.strike()!)}
          >
            {t("people.inspect")}
          </Button>
        </div>
      </Show>
      <Show when={trained(N.Outreach)}>
        <div class="line flex-wrap">
          <For each={blocs}>
            {(b) => (
              <Button size="sm" disabled={c.state().influence < 2} onClick={() => street.lobby(b)}>
                {t("people.lobby", { bloc: t(`council.bloc.${b}`) })}
              </Button>
            )}
          </For>
        </div>
      </Show>
      <Show when={trained(N.Labor)}>
        <div class="labor-actions">
          <div>
            <Button size="sm" disabled={street.negotiated() || c.state().influence < 4} onClick={street.bargain}>
              <Handshake size={16} />
              {street.negotiated()
                ? t("people.dealActive", { cycles: Math.max(0, c.state().bargaining - cycle()) })
                : t("people.deal")}
            </Button>
          </div>
          <div>
            <Button size="sm" disabled={remaining() > 0 || resources().Food < families.length} onClick={street.relief}>
              <Wheat size={16} />
              {remaining() > 0 ? t("people.helpDone", { cycles: remaining() }) : t("people.help")}
            </Button>
          </div>
        </div>
      </Show>
    </Panel>
  );
}
function Holdings() {
  const totals = createMemo(() =>
    accounts(c.state(), district.state(), resources().Money + online.otherMoney(), broker()),
  );
  const firms = () =>
    Object.values(district.state().neighbors.firms).reduce(
      (a, b) => a + b.cash,
      district.state().neighbors.invoice?.held ?? 0,
    );
  return (
    <>
      <div class="money-summary">
        <Metric label={t("people.cash")} value={formatMoney(totals().issued)} tone="accent" />
        <Metric label={t("people.issues")} value={formatMoney(c.printed())} />
        <Metric
          label={t("people.total")}
          value={formatMoney(totals().held)}
          tone={Math.abs(totals().issued - totals().held) < 0.00001 ? "success" : "warning"}
        />
      </div>
      <Panel
        title={t("people.holdings")}
        actions={
          <Hint label={t("people.holdings")}>
            <p>{t("people.audit")}</p>
            <p>{t("people.overview")}</p>
          </Hint>
        }
      >
        <div class="cash-holders">
          <For each={sectors}>
            {(id) => (
              <div>
                <span>{t(`people.owner.${id}`)}</span>
                <b>{formatMoney(c.balance(id))}</b>
              </div>
            )}
          </For>
          <div>
            {t("people.owner.treasury")}
            <b>{formatMoney(district.state().council.treasury)}</b>
          </div>
          <div>
            {t("people.owner.neighbors")}
            <b>{formatMoney(firms())}</b>
          </div>
          <div>
            {t("people.owner.wallet")}
            <b>{formatMoney(resources().Money)}</b>
          </div>
          <div>
            {t("people.owner.broker")}
            <b>{formatMoney(broker())}</b>
          </div>
          <Show when={online.seat()}>
            <div>
              {t("people.otherFounders")}
              <b>{formatMoney(online.otherMoney())}</b>
            </div>
          </Show>
          <For each={families}>
            {(id, index) => (
              <div>
                {t(`people.owner.${id}`)}
                <b>{formatMoney(family(index()).cash)}</b>
              </div>
            )}
          </For>
        </div>
      </Panel>
      <Panel>
        <div class="city-supplies">
          <div>
            <span></span>
            <b>{t("people.inventory")}</b>
            <b>{t("people.orders")}</b>
            <b>{t("people.unmet")}</b>
          </div>
          <For each={goods}>
            {(g) => (
              <div>
                <span>{t(`resource.${g}`)}</span>
                <b>{c.available(g)}</b>
                <b>{c.state().delivery[g]}</b>
                <b classList={{ "text-warning": !!c.state().shortage[g] }}>{c.state().shortage[g]}</b>
              </div>
            )}
          </For>
        </div>
      </Panel>
    </>
  );
}
export function Residents(props: UnionProps & { onPrimary: (active: boolean) => void }) {
  const [view, pick] = createSignal<(typeof pages)[number]>("market");
  createEffect(() => props.onPrimary(view() === "market" && !!subviewAttention.households()));
  onCleanup(() => props.onPrimary(false));
  const options = createMemo(() =>
    pages.map((value) => ({
      value,
      label: t(`people.${value}`),
      get badge() {
        return value === "market" ? subviewAttention.households() : null;
      },
      get description() {
        return this.badge?.reason;
      },
    })),
  );
  const [focus, filter] = createSignal("");
  const trace = (id: string) => {
    filter(id);
    pick("ledgerBook");
  };
  const owner = (id: ReturnType<typeof c.state>["history"][number]["from"]) =>
    online.seat() && (id === "wallet" || id === "broker") ? t(`people.shared.${id}`) : t(`people.owner.${id}`);
  const isGood = (item: string): item is Good => goods.some((g) => g === item);
  const itemName = (item: Good | (typeof comfortGoods)[number]) =>
    isGood(item) ? t(`resource.${item}`) : t(`bench.${item}`);
  const visible = createMemo(() => c.state().history.filter((e) => !focus() || focus() === e.to || focus() === e.from));
  return (
    <div class="residents">
      <Radio options={options()} value={view()} onChange={pick} />
      <Show when={view() === "market"}>
        <Storefront />
        <Households trace={trace} />
        <Show when={trained(N.Outreach) || trained(N.Labor)}>
          <Union inspect={props.inspect} quiet={props.quiet} />
        </Show>
      </Show>
      <Show when={view() === "ledger"}>
        <Holdings />
      </Show>
      <Show when={view() === "ledgerBook"}>
        <div class="article-title">
          <Select
            aria-label={t("people.history")}
            value={focus()}
            onChange={(e) => filter(e.currentTarget.value)}
            options={[
              { label: t("people.all"), value: "" },
              ...(
                [...families, ...sectors, "wallet", "broker", "neighbors", "treasury", "land", "factory"] as const
              ).map((value) => ({ value, label: owner(value) })),
            ]}
          />
        </div>
        <div class="receipts">
          <For each={visible()} fallback={<p>{t("people.empty")}</p>}>
            {(e) => (
              <div>
                <small>#{e.cycle}</small>
                <span>{owner(e.from)}</span>
                <ArrowRight size={14} />
                <span>{owner(e.to)}</span>
                <b classList={{ reward: e.item === "Money" }}>
                  {e.item === "Money" ? formatMoney(e.amount) : formatAmount(e.amount) + " " + itemName(e.item)}
                </b>
              </div>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}
