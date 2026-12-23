import { Apple, Brain, HeartPulse, Moon } from "lucide-solid";
import { createMemo, For, Show } from "solid-js";
import { Dynamic } from "solid-js/web";
import { Need } from "../../economy/needs";
import { t } from "../../i18n/game";
import { ProgressionNode } from "../../progression/data";
import { actor, district, settings, time } from "../../routes/game/state";
import { Button } from "../../ui-kit/Button";
import { formatMoney } from "./format";
import { autosaveIconConfig, autosaveStatusTitle, autosaveTooltipMessage } from "../../settings/autosaveStatus";

const needIcons = { Food: Apple, Health: HeartPulse, Sleep: Moon, Stress: Brain };
export function Footer(props: { onLife: () => void; onSettings: () => void }) {
  const save = settings.autosaveStatus;
  const seconds = createMemo(() => Math.floor(time.time() / 1000));
  const balance = createMemo(() => district.bank.netWorth() + actor.account.netWorth());
  const clock = () => [Math.floor(seconds() / 60), seconds() % 60].map((n) => String(n).padStart(2, "0")).join(":");
  return (
    <footer>
      <time>{clock()}</time>
      <div class="vitals">
        <For each={Object.values(Need)}>
          {(n) => {
            const Icon = needIcons[n];
            const percent = createMemo(() => Math.ceil(actor.needs.needs()[n]));
            const label = () => t(`needs.need.${n}`) + " " + percent() + "%";
            return (
              <Button variant="ghost" size="sm" title={label()} aria-label={label()} onClick={props.onLife}>
                <Icon size={15} class={percent() < 35 ? "text-danger" : percent() < 70 ? "text-warning" : "met"} />
                <span>{percent()}%</span>
              </Button>
            );
          }}
        </For>
      </div>
      <Show when={actor.progression.isComplete(ProgressionNode.Trading) || district.investor()}>
        <span class="worth">{t("account.footer.netWorth", { value: formatMoney(balance()) })}</span>
      </Show>
      <Show when={district.state().charter}>{(charter) => <span class="license">{t(`city.${charter()}`)}</span>}</Show>
      <Button
        class="save-status"
        size="sm"
        variant="ghost"
        title={autosaveTooltipMessage(save().reason)}
        aria-label={t("autosave.status.aria", { status: autosaveStatusTitle(save().reason) })}
        onClick={props.onSettings}
      >
        <Dynamic
          component={autosaveIconConfig[save().variant].Icon}
          size={16}
          class={autosaveIconConfig[save().variant].toneClass}
        />
        <span>
          {t("autosave.status.label")} · {autosaveStatusTitle(save().reason)}
        </span>
      </Button>
    </footer>
  );
}
