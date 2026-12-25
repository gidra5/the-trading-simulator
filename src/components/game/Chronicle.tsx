import { For, Show, createMemo } from "solid-js";
import { district } from "../../routes/game/state";
import { t } from "../../i18n/game";
import { Panel } from "../../ui-kit/Panel";
import { Sparkline } from "../../ui-kit/Sparkline";
import { themeColors } from "../../ui-kit/theme";
import { formatAmount, formatMoney } from "./format";

const history = () => district.state().chronicle;
const colors = {
  revenue: themeColors.accent.primary,
  index: themeColors.success,
  population: themeColors.accent.secondary,
  prosperity: themeColors.success,
};
const headline = (m: ReturnType<typeof history>["milestones"][number]) => {
  if (m.kind === "event")
    return t("chronicle.event", { title: t(`civic.${m.event}`), decision: t(`civic.${m.event}.${m.choice}`) });
  if (m.kind === "wonder") return t("chronicle.wonder", { name: t(`wonder.${m.wonder}`), stage: m.stage });
  if (m.kind === "landmark") return t("chronicle.landmark", { name: t(`borough.landmark.${m.area}`), stage: m.stage });
  return t(`chronicle.${m.kind}`, m);
};

export function Chronicle() {
  const samples = createMemo(() => history().samples);
  return (
    <Show when={samples().length || history().milestones.length}>
      <Panel
        title={t("chronicle.title")}
        class="chronicle"
        bodyClass="grid gap-3"
        actions={
          <Show when={samples().length}>
            <small class="text-text-secondary">{t("chronicle.period", { n: samples().length })}</small>
          </Show>
        }
      >
        <Show when={samples().length}>
          <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
            <For each={["revenue", "index", "population", "prosperity"] as const}>
              {(metric) => {
                const values = createMemo(() => samples().map((s) => s[metric]));
                const latest = () => values().at(-1)!;
                return (
                  <figure class="m-0 rounded-md bg-surface-secondary p-3">
                    <figcaption class="flex flex-wrap items-center justify-between gap-1">
                      <small>{t(`chronicle.${metric}`)}</small>
                      <strong style={{ color: colors[metric] }}>
                        {metric === "revenue"
                          ? formatMoney(latest())
                          : metric === "prosperity"
                            ? latest().toFixed(1)
                            : formatAmount(latest())}
                      </strong>
                    </figcaption>
                    <Sparkline values={values()} label={t(`chronicle.${metric}`)} color={colors[metric]} />
                  </figure>
                );
              }}
            </For>
          </div>
        </Show>
        <Show when={history().milestones.length}>
          <h3 class="font-title-primary-base-rg">{t("chronicle.timeline")}</h3>
          <ol class="m-0 max-h-48 list-none overflow-y-auto p-0">
            <For each={history().milestones}>
              {(m) => (
                <li class="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border py-2">
                  <small class="text-accent-primary">{t("chronicle.stamp", m)}</small>
                  <span class="font-body-primary-sm-rg">{headline(m)}</span>
                </li>
              )}
            </For>
          </ol>
        </Show>
      </Panel>
    </Show>
  );
}
