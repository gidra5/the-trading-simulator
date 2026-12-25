import { BadgeCheck } from "lucide-solid";
import { For, Show } from "solid-js";
import { directives } from "../../economy/finance";
import type { Borough } from "../../economy/metropolis";
import { Hint } from "../../ui-kit/Hint";
import { t } from "../../i18n/game";
import { district } from "../../routes/game/state";
import { Select } from "../../ui-kit/Select";

export function BoardSeat(props: { borough: Borough }) {
  const current = () => district.state().finance.directives[props.borough];
  return (
    <Show when={district.bank.boardSeat(props.borough)}>
      <div class="flex flex-wrap items-center gap-3 rounded border border-solid border-border bg-surface-secondary p-3">
        <strong class="met inline-flex items-center gap-1">
          <BadgeCheck size={17} /> {t("bank.board")}
        </strong>
        <Select
          aria-label={t("bank.directive", { firm: t(`neighbor.${props.borough}.firm`) })}
          options={directives.map((value) => ({ value, label: t(`bank.directive.${value}`) }))}
          value={current()}
          onChange={(e) =>
            district.bank.setDirective(props.borough, e.currentTarget.value as (typeof directives)[number])
          }
        />
        <Hint label={t("bank.directive", { firm: t(`neighbor.${props.borough}.firm`) })}>
          <For each={directives}>
            {(id) => (
              <p>
                <b>{t(`bank.directive.${id}`)}</b> · {t(`bank.policyHint.${id}`)}
              </p>
            )}
          </For>
        </Hint>
      </div>
    </Show>
  );
}
