import { online } from "../../partners/online";
import { UsersRound, CloudCheck, CloudOff, Apple, Brain, HeartPulse, Moon } from "lucide-solid";
import { createMemo, For, Show } from "solid-js";
import { Dynamic } from "solid-js/web";
import { Need } from "../../economy/needs";
import { t } from "../../i18n/game";
import { ProgressionNode } from "../../progression/data";
import { actor, district, settings, time } from "../../routes/game/state";
import { Button } from "../../ui-kit/Button";
import { formatMoney } from "./format";
import { Feedback } from "./Feedback";
import { autosaveIconConfig, autosaveStatusTitle, autosaveTooltipMessage } from "../../settings/autosaveStatus";

const needIcons = { Food: Apple, Health: HeartPulse, Sleep: Moon, Stress: Brain };
export function Footer(props: { onLife: () => void; onSettings: () => void; onFeedback: (open: boolean) => void }) {
  const save = settings.autosaveStatus;
  const direct = () => online.transport() === "p2p";
  const tooltip = () =>
    online.error()
      ? t(`partners.error.${online.error()!}`)
      : direct()
        ? t(online.isHost() ? "partners.hosted" : "partners.connected")
        : t("partners.synced");
  const presence = () =>
    direct() && !online.isHost() && online.error() === "offline"
      ? t("partners.disconnected")
      : !direct() && (online.error() === "offline" || online.error() === "rates")
        ? t("partners.sync")
        : t(direct() ? "partners.p2pFooter" : "partners.footer", {
            count: online.room()?.members.filter((m) => m.online).length ?? 1,
          });
  const status = () => (online.seat() ? presence() : t("partners.one"));
  const seconds = createMemo(() => Math.floor(time.time() / 1000));
  const balance = createMemo(() => district.bank.netWorth() + actor.account.netWorth());
  const clock = () => [Math.floor(seconds() / 60), seconds() % 60].map((n) => String(n).padStart(2, "0")).join(":");
  return (
    <footer>
      <time>{clock()}</time>
      <Show
        when={!district.settling() || actor.needs.needs().Stress < 90}
        fallback={
          <small class="settling-clock">
            {district.waiting()
              ? t("guide.wait")
              : district.state().orientation || !district.state().work.duty
                ? t("guide.grace", { seconds: (20 - district.state().orientation) * 6 })
                : t("guide.shift")}
          </small>
        }
      >
        <div class="vitals" title={t("guide.break")}>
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
      </Show>
      <Show when={actor.progression.isComplete(ProgressionNode.Trading) || district.investor()}>
        <span class="worth">{t("account.footer.netWorth", { value: formatMoney(balance()) })}</span>
      </Show>
      <Show when={district.state().charter}>{(charter) => <span class="license">{t(`city.${charter()}`)}</span>}</Show>
      <Feedback onOpenChange={props.onFeedback} />
      <Button
        class="world-status"
        size="sm"
        variant="ghost"
        title={direct() ? tooltip() : status()}
        aria-label={status()}
        onClick={props.onSettings}
      >
        <UsersRound size={16} class={online.seat() ? "met" : ""} />
        <span>{status()}</span>
      </Button>
      <Show
        when={!online.seat()}
        fallback={
          <Button
            variant="ghost"
            size="sm"
            class="save-status"
            title={tooltip()}
            aria-label={tooltip()}
            onClick={props.onSettings}
          >
            <Show when={online.error()} fallback={<CloudCheck size={16} class="met" />}>
              <CloudOff size={16} class="text-warning" />
            </Show>
          </Button>
        }
      >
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
      </Show>
    </footer>
  );
}
