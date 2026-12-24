import { Flag } from "lucide-solid";
import { Show } from "solid-js";
import { challenges } from "../../economy/campaign";
import { t } from "../../i18n/game";
import { district } from "../../routes/game/state";
import { Panel } from "../../ui-kit/Panel";
import { formatMoney } from "./format";

const { state } = district;
const progress = () => {
  const {
    campaign: { mode },
    deliveries,
    stage,
    council,
  } = state();
  if (mode === "classic" || mode === "builder") return;
  const { target } = challenges[mode];
  return t(`home.progress.${mode}`, {
    target,
    sent: deliveries,
    stage,
    wins: council.wins,
    average: Math.floor(district.prosperity()),
    goal: mode === "commons" ? challenges.commons.prosperity : formatMoney(target),
    worth: formatMoney(district.netWorth()),
  });
};

export function ChallengeProgress() {
  const campaign = () => state().campaign;
  return (
    <Show when={challenges[campaign().mode]}>
      {(goal) => (
        <Panel class="challenge-progress" bodyClass="grid gap-1">
          <div class="kicker">
            <Flag size={15} />
            {t(`home.mode.${campaign().mode}`)}
          </div>
          <Show when={!campaign().finish && state().cycle <= goal().cycles}>
            <b>{progress()}</b>
          </Show>
          <span classList={{ met: !!campaign().finish }}>
            {campaign().finish
              ? t("home.won", { cycles: campaign().finish, prize: formatMoney(goal().prize) })
              : state().cycle > goal().cycles
                ? t("home.lost")
                : t("home.remaining", { cycles: goal().cycles - state().cycle, prize: formatMoney(goal().prize) })}
          </span>
        </Panel>
      )}
    </Show>
  );
}
