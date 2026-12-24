import { CloudRain, CloudSun, Snowflake, Sun, Wind } from "lucide-solid";
import { For, Show, createSignal } from "solid-js";
import { Dynamic } from "solid-js/web";
import type { forecast } from "../economy/weather";
import { t } from "../i18n/game";
import { Button } from "./Button";
import { Popover } from "./Popover";

type Conditions = ReturnType<typeof forecast>;
const icons = { clear: CloudSun, showers: CloudRain, wind: Wind, heat: Sun, snow: Snowflake };
export function Forecast(props: { conditions: Conditions }) {
  const [open, setOpen] = createSignal(false);
  const c = () => props.conditions;
  return (
    <Popover
      open={open()}
      onOpenChange={setOpen}
      align="start"
      placement="top"
      class="map-forecast"
      contentClass="map-weather-report"
      trigger={
        <Button
          size="sm"
          variant="ghost"
          aria-expanded={open()}
          title={t("weather.forecast")}
          onClick={() => setOpen(!open())}
        >
          <Dynamic component={icons[c().sky]} size={18} />
          <span class="map-season">{t(`weather.${c().season}`)} · </span>
          {t(`weather.${c().sky}`)}
        </Button>
      }
    >
      <strong>
        {t(`weather.${c().season}`)} · {t(`weather.${c().sky}`)}
      </strong>
      <p>{t(`weather.season.${c().season}`)}</p>
      <p>{t(`weather.rule.${c().sky}`)}</p>
      <b>
        <Dynamic component={icons[c().next]} size={16} />
        {t(c().remaining === 1 ? "weather.nextOne" : "weather.next", {
          sky: t(`weather.${c().next}`),
          cycles: c().remaining,
        })}
      </b>
    </Popover>
  );
}

const glints = Array.from({ length: 34 }, (_, i) => i);
export function Atmosphere(props: { sky: Conditions["sky"]; paused: boolean }) {
  const precipitation = () => props.sky === "showers" || props.sky === "snow";
  return (
    <svg
      class="map-sky"
      classList={{ stopped: props.paused }}
      viewBox="0 0 1000 500"
      preserveAspectRatio="none"
      aria-hidden="true"
      data-sky={props.sky}
    >
      <Show when={precipitation() || props.sky === "wind"}>
        <For each={glints}>
          {(i) => (
            <g transform={`translate(${(i * 137) % 1000} ${(i * 91) % 500})`}>
              <path
                class="drift"
                style={{ "animation-delay": `-${i * 0.47}s` }}
                d={
                  props.sky === "snow"
                    ? "M0 0h.1M201 62h.1m-310-10h.1"
                    : props.sky === "wind"
                      ? "M0 0q25 5 54 0m4 0h6"
                      : "M0 0l-4 14M124 38l-2 8M-186-39l-4 12"
                }
              />
            </g>
          )}
        </For>
      </Show>
    </svg>
  );
}
