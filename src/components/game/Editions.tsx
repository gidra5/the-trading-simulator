import { BadgePercent, CheckCircle2, Circle, Megaphone } from "lucide-solid";
import { createEffect, createSignal, For, onCleanup, Show } from "solid-js";
import { channels, houseTarget, signatures, type Channel, type Signature } from "../../economy/editions";
import { t } from "../../i18n/game";
import { knownProduct } from "./workshop";
import { ProgressionNode } from "../../progression/data";
import { actor, district } from "../../routes/game/state";
import { Button } from "../../ui-kit/Button";
import { Collapse } from "../../ui-kit/Collapse";
import { Metric } from "../../ui-kit/Metric";
import { Panel } from "../../ui-kit/Panel";
import { Radio } from "../../ui-kit/Radio";
import { Select } from "../../ui-kit/Select";
import { formatMoney } from "./format";

const { editions, lot } = district.fabrication;
const media = () => channels.map((value) => ({ value, label: t(`editions.channel.${value}`) }));
const available = () => signatures.filter(knownProduct);
const products = () =>
  available().map((value) => ({
    value,
    label: t(`editions.name.${value}`) + " · " + t(`bench.${value}`),
  }));
const loyalty = () => t("editions.loyalty", { level: editions.brand().loyalty, bonus: editions.brand().loyalty * 2 });
type EditionProps = {
  prepare: (item: Signature, units: number) => void;
  clearPlan: () => void;
  quiet: boolean;
  onLaunchReady: (ready: boolean) => void;
};

function ReleaseDesk(props: EditionProps) {
  const [open, setOpen] = createSignal(false);
  const [item, setItem] = createSignal<Signature>(available().find((i) => lot(i).units > 0) ?? "bread");
  const [channel, select] = createSignal<Channel>("window");
  const draft = () => editions.preview(item(), channel());
  const offer = () => editions.quote(draft());
  const canLaunch = () => actor.inventory.resources().Money >= offer().cost;
  const stock = () => lot(item()).units;
  const ready = () => open() && stock() >= offer().size && canLaunch();
  const primary = () => !props.quiet && ready();
  createEffect(() => props.onLaunchReady(ready()));
  onCleanup(() => props.onLaunchReady(false));
  const launch = () => {
    editions.launch(item(), channel());
    if (editions.brand().current) props.clearPlan();
  };
  return (
    <Collapse
      class="edition-release"
      title={t("editions.title", { serial: editions.brand().serial + 1 })}
      onOpenChange={setOpen}
    >
      <div class="bench-recipe">
        <Showcase />
        <div class="edition-options">
          <Select
            aria-label={t("editions.pick")}
            options={products()}
            value={item()}
            onChange={(e) => setItem(signatures.find((i) => i === e.currentTarget.value)!)}
          />
          <Radio options={media()} value={channel()} onChange={select} />
        </div>
        <div class="edition-metrics">
          <Metric
            label={t("editions.stock")}
            value={t("editions.ratio", { count: stock(), total: offer().size })}
            detail={stock() ? t("bench.grade", { percent: draft().grade }) : t("editions.estimate")}
          />
          <Metric
            label={t("editions.cost")}
            value={formatMoney(offer().cost)}
            detail={t("editions.visitors", { count: offer().visits })}
          />
          <Metric
            label={t("editions.price")}
            value={formatMoney(offer().price)}
            tone="accent"
            detail={t("editions.interest", { percent: offer().chance })}
          />
        </div>
        <div class="bench-row">
          <small>{t("editions.clearance", { amount: formatMoney(offer().clearance) })}</small>
          <small>{loyalty()}</small>
        </div>
        <div class="bench-row">
          <Show
            when={stock() >= offer().size}
            fallback={
              <Show when={actor.progression.isComplete(ProgressionNode.BatchPlanning)}>
                <Button size="sm" onClick={() => props.prepare(item(), offer().size)}>
                  {t("editions.prepare", { name: t(`bench.${item()}`), count: offer().size })}
                </Button>
              </Show>
            }
          >
            <Button
              size="sm"
              variant={primary() ? "primary" : "secondary"}
              attention={primary() ? "ready" : undefined}
              onClick={launch}
              disabled={!canLaunch()}
            >
              <Megaphone size={15} />
              {t("editions.launch", { count: offer().size, amount: formatMoney(offer().cost) })}
            </Button>
          </Show>
          <small>{t("editions.compare", { amount: formatMoney(draft().regular * offer().size) })}</small>
        </div>
      </div>
    </Collapse>
  );
}

function Showcase() {
  const sold = () => editions.brand().soldOut;
  return (
    <Collapse
      class="edition-showcase"
      title={
        <span class="bench-row">
          <strong>{t("editions.showcase")}</strong>
          <b>{t("editions.progress", { count: sold().length, total: signatures.length })}</b>
        </span>
      }
    >
      <p>{t("editions.hint")}</p>
      <ul>
        <For each={available()}>
          {(id) => (
            <li classList={{ met: sold().includes(id) }} title={t(`editions.name.${id}`)}>
              <Show when={sold().includes(id)} fallback={<Circle size={14} />}>
                <CheckCircle2 size={14} aria-label={t("editions.outcome.soldOut")} />
              </Show>
              {t(`bench.${id}`)}
            </li>
          )}
        </For>
      </ul>
      <small classList={{ met: sold().length >= houseTarget }}>
        {sold().length >= houseTarget ? t("editions.house") : t("editions.goal", { count: houseTarget })}
      </small>
    </Collapse>
  );
}

export function Editions(props: EditionProps) {
  return (
    <Show when={editions.brand().current} fallback={<ReleaseDesk {...props} />}>
      {(issue) => {
        const offer = () => editions.quote(issue());
        const soldOut = () => issue().sold === offer().size;
        const remaining = () => offer().visits - issue().visits;
        const outcome = () => (soldOut() ? "soldOut" : issue().sold < offer().size / 2 ? "slump" : "steady");
        const receipts = () => issue().income - offer().cost;
        return (
          <Panel
            class="edition-active"
            bodyClass="bench-recipe"
            title={t("editions.number", { name: t(`editions.name.${issue().item}`), number: editions.brand().serial })}
            actions={<strong class="reward">{t(`editions.channel.${issue().channel}`)}</strong>}
          >
            <Showcase />
            <div class="edition-metrics">
              <Metric
                label={t("editions.sold")}
                tone={soldOut() ? "success" : "neutral"}
                value={t("editions.ratio", { count: issue().sold, total: offer().size })}
                detail={t(`bench.${issue().item}`)}
              />
              <Metric
                label={t("editions.net")}
                value={formatMoney(receipts())}
                detail={t("editions.fee", { amount: formatMoney(offer().cost) })}
              />
              <Show
                when={offer().closed}
                fallback={
                  <Metric
                    label={t("editions.price")}
                    value={formatMoney(offer().price)}
                    tone="accent"
                    detail={t("editions.interest", { percent: offer().chance })}
                  />
                }
              >
                <Metric
                  label={t("editions.cleared")}
                  value={offer().size - issue().sold}
                  detail={t("bench.rate", { price: formatMoney(offer().clearance) })}
                />
              </Show>
            </div>
            <div class="bench-row">
              <Show
                when={offer().closed}
                fallback={
                  <>
                    <b>{t("editions.remaining", { count: remaining() })}</b>
                    <small>{t("editions.clearance", { amount: formatMoney(offer().clearance) })}</small>
                    <Show when={!issue().markedDown} fallback={<small class="met">{t("editions.reduced")}</small>}>
                      <Button size="sm" onClick={editions.markdown}>
                        <BadgePercent size={15} />
                        {t("editions.markdown")}
                      </Button>
                    </Show>
                  </>
                }
              >
                <b>{t(`editions.outcome.${outcome()}`)}</b>
                <Button
                  size="sm"
                  variant={props.quiet ? "secondary" : "primary"}
                  attention={props.quiet ? undefined : "ready"}
                  onClick={editions.archive}
                >
                  {t("editions.archive")}
                </Button>
              </Show>
              <small>{loyalty()}</small>
            </div>
          </Panel>
        );
      }}
    </Show>
  );
}
