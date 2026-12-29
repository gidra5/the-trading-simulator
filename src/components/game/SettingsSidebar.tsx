import { Hint } from "../../ui-kit/Hint";
import { online } from "../../partners/online";
import { For, Show } from "solid-js";
import { gameSaves } from "../../routes/game/saves";
import { Button } from "../../ui-kit/Button";
import { FamilyAlbum } from "./Family";
import type { Component } from "solid-js";
import { t } from "../../i18n/game";
import { district, settings } from "../../routes/game/state";
import { Panel } from "../../ui-kit/Panel";
import { formatAmount, formatMoney } from "./format";

export const SettingsSidebar: Component = () => (
  <div class="grid gap-3 p-3">
    <Panel title={t("saves.district")}>
      <div class="grid gap-2">
        <SideValue label={t("saves.earned")} value={formatMoney(district.state().earned)} />
        <Show when={district.state().deliveries || Object.keys(district.state().plots).length}>
          <SideValue label={t("saves.delivered")} value={formatAmount(district.state().deliveries)} />
          <SideValue label={t("saves.built")} value={formatAmount(Object.keys(district.state().plots).length)} />
        </Show>
        <SideValue label={t("saves.cycle")} value={formatAmount(district.state().cycle)} />
        <SideValue label={t("saves.worldSeed")} value={String(settings.seed())} />
      </div>
    </Panel>
    <Show when={!online.seat()}>
      <Show when={gameSaves.history().length}>
        <Panel
          title={t("time.rewind")}
          actions={<Hint label={t("time.rewind")}>{t("time.rewindHint")}</Hint>}
          bodyClass="grid gap-3"
        >
          <For each={gameSaves.history()}>
            {(frame) => {
              const cash = frame.actor.inventory.resources.Money;
              return (
                <Button disabled={gameSaves.busy()} onClick={() => void gameSaves.rewind(frame)}>
                  {t("time.return", {
                    cycle: frame.district.cycle,
                    amount: formatMoney(cash - Math.round(cash * 5) / 100),
                  })}
                </Button>
              );
            }}
          </For>
        </Panel>
      </Show>
      <FamilyAlbum />
    </Show>
  </div>
);

const SideValue: Component<{ label: string; value: string }> = (props) => (
  <div class="flex items-center justify-between border-b border-border py-2 last:border-b-0">
    <span class="font-body-secondary-sm-rg text-text-secondary">{props.label}</span>
    <span class="font-mono-primary-sm-rg text-text-primary">{props.value}</span>
  </div>
);
