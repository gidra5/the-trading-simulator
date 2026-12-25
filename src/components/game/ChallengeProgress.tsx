import { Hint } from "../../ui-kit/Hint";
import { Flag, RotateCcw } from "lucide-solid";
import { createMemo, Show } from "solid-js";
import { t } from "../../i18n/game";
import { game } from "../../routes/game/state";
import { Button } from "../../ui-kit/Button";
import { Panel } from "../../ui-kit/Panel";
import { challengeGuide } from "./challengeGuide";
import { bestFinish } from "./challengeRecords";
import "./challenge.css";

export function ChallengeProgress() {
  const guide = createMemo(() => challengeGuide(game));
  return (
    <Show when={guide()}>
      {(run) => (
        <Panel
          class={`challenge-progress challenge-${run().outcome ?? (run().urgent ? "urgent" : "active")}`}
          bodyClass="challenge-body"
        >
          <div class="challenge-heading" id="challenge-heading" tabIndex={-1} aria-describedby="challenge-status">
            <div class="kicker">
              <Flag size={14} aria-hidden="true" />
              {t(`home.mode.${run().mode}`)}
              <Hint label={t(`home.mode.${run().mode}`)}>
                <p class="challenge-step">{run().step}</p>
              </Hint>
            </div>
            <span>
              {t(run().outcome ? "home.cycle" : "home.deadline", { cycle: run().cycle, deadline: run().deadline })}
            </span>
          </div>
          <b>{run().outcome ? t("home.live", { progress: run().progress }) : run().progress}</b>
          <div class="challenge-status" id="challenge-status">
            {run().status}
          </div>
          <div class="challenge-actions">
            <Show when={bestFinish(run().mode, game.settings.seed())}>
              {(cycle) => <span>{t("home.best", { cycle: cycle() })}</span>}
            </Show>
            <Show when={run().outcome}>
              <Button size="sm" onClick={() => window.dispatchEvent(new Event("retry-challenge"))}>
                <RotateCcw size={14} aria-hidden="true" />
                {t("home.retry")}
              </Button>
            </Show>
          </div>
        </Panel>
      )}
    </Show>
  );
}
