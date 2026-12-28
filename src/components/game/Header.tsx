import { online } from "../../partners/online";
import { Skyline } from "../../ui-kit/CityPoster";
import { ArrowLeft, ChartColumn, FastForward, Flag, Gauge, Search, Pause, Play, Settings } from "lucide-solid";
import { createMemo, createSignal, For, Show, type Component } from "solid-js";
import { t } from "../../i18n/game";
import { parseSimulationDuration } from "../../simulation/time";
import { Button } from "../../ui-kit/Button";
import { Field } from "../../ui-kit/Field";
import { Popover } from "../../ui-kit/Popover";
import { Radio } from "../../ui-kit/Radio";
import { TextInput } from "../../ui-kit/TextInput";
import { challenges } from "../../economy/campaign";
import { district, settings } from "../../routes/game/state";
import type { TabAttention } from "./attention";
import "./header.css";

type HeaderProps = {
  menu: () => void;
  search: () => void;
  mobile: boolean;
  activeTab: Tab;
  isTimeSkipRunning: boolean;
  onTimeSkip: (durationMs: number) => void;
  tabs: readonly Tab[];
  attention: TabAttention;
  onTabChange: (tab: Tab) => void;
};

const simulationSpeedOptions = [1, 2, 4, 8] as const;

export type Tab =
  | "work"
  | "government"
  | "invest"
  | "neighbors"
  | "company"
  | "market"
  | "account"
  | "goods"
  | "skills"
  | "crafting"
  | "life"
  | "economy"
  | "settings";

export const Header: Component<HeaderProps> = (props) => {
  const [isSpeedOpen, setIsSpeedOpen] = createSignal(false);
  const [timeSkipInput, setTimeSkipInput] = createSignal("30s");
  const tabs = createMemo(() =>
    props.tabs.map((value) => ({
      value,
      label: t(`tabs.${value}`),
      get badge() {
        return props.attention(value);
      },
      get description() {
        return props.attention(value)?.reason;
      },
    })),
  );
  const timeSkipDuration = createMemo(() => {
    const ms = parseSimulationDuration(timeSkipInput());
    return ms && ms <= 120_000 ? ms : null;
  });
  const speedLabel = createMemo(() =>
    settings.isSimulationPaused() ? t("header.paused") : `${settings.simulationSpeed()}x`,
  );
  const challenge = createMemo(() => challenges[district.state().campaign.mode]);
  const showChallenge = () => {
    const heading = document.getElementById("challenge-heading");
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: "center" });
  };
  const submitTimeSkip = (): void => {
    const duration = timeSkipDuration();
    if (duration === null) return;

    setIsSpeedOpen(false);
    props.onTimeSkip(duration);
  };

  return (
    <header class="topbar">
      <Button class="brand" variant="ghost" aria-label={t("home.menu")} onClick={props.menu}>
        <Skyline />
        <span>{t("app.title")}</span>
      </Button>
      <Show when={!props.mobile && props.tabs.length}>
        <nav class="navigation" aria-label={t("app.title")} data-count={props.tabs.length}>
          <Radio options={tabs()} value={props.activeTab} onChange={props.onTabChange} />
        </nav>
      </Show>
      <div class="game-tools flex items-center justify-end gap-1">
        <Show
          when={props.tabs.length}
          fallback={
            <Show when={props.activeTab === "settings"}>
              <Button size="sm" onClick={() => props.onTabChange("work")}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("opening.back")}
              </Button>
            </Show>
          }
        >
          <Show when={props.activeTab !== "settings" && challenge()}>
            {(goal) => (
              <Button class="challenge-shortcut" variant="icon" aria-label={t("home.locate")} onClick={showChallenge}>
                <Flag size={17} aria-hidden="true" />
                <Show when={!district.state().campaign.finish && district.state().cycle <= goal().cycles}>
                  <span>{goal().cycles - district.state().cycle}</span>
                </Show>
              </Button>
            )}
          </Show>
          <Button
            variant="icon"
            aria-label={t("find.title")}
            aria-keyshortcuts="/"
            title={t("find.shortcut")}
            onClick={props.search}
          >
            <Search size={18} />
          </Button>
          <Show when={!online.seat()}>
            <Button
              variant="icon"
              aria-label={t(settings.isSimulationPaused() ? "header.resume" : "header.pause")}
              title={t(settings.isSimulationPaused() ? "header.resume" : "header.pause")}
              onClick={() => settings.setIsSimulationPaused(!settings.isSimulationPaused())}
            >
              <Show when={settings.isSimulationPaused()} fallback={<Pause size={17} />}>
                <Play size={17} />
              </Show>
            </Button>
            <div
              class="speed-controls"
              onFocusOut={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsSpeedOpen(false);
              }}
            >
              <Popover
                open={isSpeedOpen()}
                trigger={
                  <Button
                    aria-expanded={isSpeedOpen()}
                    aria-label={t("header.speed")}
                    title={t("header.speed")}
                    variant="ghost"
                    class="px-2! py-1!"
                    onClick={() => setIsSpeedOpen((open) => !open)}
                  >
                    <Gauge aria-hidden="true" class="h-4 w-4" strokeWidth={1.8} />
                    <span>{speedLabel()}</span>
                  </Button>
                }
                onOpenChange={setIsSpeedOpen}
              >
                <div class="flex flex-col gap-3">
                  <span class="font-body-primary-xs-semi text-text-secondary uppercase">{t("header.speed")}</span>
                  <div class="grid grid-cols-4 gap-2">
                    <For each={simulationSpeedOptions}>
                      {(speed) => (
                        <Button
                          aria-pressed={settings.simulationSpeed() === speed}
                          active={settings.simulationSpeed() === speed}
                          disabled={props.isTimeSkipRunning}
                          size="sm"
                          variant={
                            !props.isTimeSkipRunning && settings.simulationSpeed() === speed ? "primary" : "ghost"
                          }
                          onClick={() => {
                            settings.setSimulationSpeed(speed);
                            setIsSpeedOpen(false);
                          }}
                        >
                          {speed}x
                        </Button>
                      )}
                    </For>
                  </div>
                  <form
                    class="grid gap-2 pt-3"
                    onSubmit={(event) => {
                      event.preventDefault();
                      submitTimeSkip();
                    }}
                  >
                    <Field label={t("header.timeSkip.duration")}>
                      <TextInput
                        disabled={props.isTimeSkipRunning}
                        inputMode="text"
                        placeholder={t("header.timeSkip.placeholder")}
                        value={timeSkipInput()}
                        onInput={(event) => setTimeSkipInput(event.currentTarget.value)}
                      />
                    </Field>
                    <Show when={timeSkipInput().trim() !== "" && timeSkipDuration() === null}>
                      <span class="font-body-primary-xs-rg text-danger">{t("header.timeSkip.invalid")}</span>
                    </Show>
                    <Button disabled={props.isTimeSkipRunning || timeSkipDuration() === null} size="sm" type="submit">
                      <FastForward aria-hidden="true" class="h-4 w-4" strokeWidth={1.8} />
                      <span>{t("header.timeSkip.submit")}</span>
                    </Button>
                  </form>
                </div>
              </Popover>
            </div>
          </Show>
          <Show when={props.tabs.includes("market")}>
            <Button
              active={props.activeTab === "account"}
              aria-label={t("header.account")}
              title={t("header.account")}
              variant="icon"
              onClick={() => props.onTabChange("account")}
            >
              <ChartColumn aria-hidden="true" class="h-5 w-5" strokeWidth={1.8} />
            </Button>
          </Show>
        </Show>
        <Button
          active={props.activeTab === "settings"}
          aria-label={t("header.settings")}
          title={t("header.settings")}
          variant="icon"
          onClick={() => props.onTabChange("settings")}
        >
          <Settings aria-hidden="true" class="h-5 w-5" strokeWidth={1.8} />
        </Button>
      </div>
    </header>
  );
};
