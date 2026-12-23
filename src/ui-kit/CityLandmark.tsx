import { For, Match, Show, Switch } from "solid-js";
import type { Borough } from "../economy/metropolis";
import { t } from "../i18n/game";

function ExchangeTower(props: { stage: number }) {
  return (
    <g class="exchange-tower">
      <path d="M-65 0L0-33 89-3 18 35Z" fill="#24354a" opacity=".38" />
      <path d="M-64-39L0-71 64-39 0-7Z" fill="#ffe5a0" />
      <For each={[-1, 1]}>
        {(side) => (
          <g transform={`matrix(${side} -.5 0 1 0 32)`}>
            <path d="M0 0H64V-39H0Z" fill={side < 0 ? "#edbe68" : "#b97c42"} />
            <path d="M0-2H64M0-34H64" stroke="#fff1ba" stroke-width="4" />
            <path d="M6-17H61" stroke="#183848" stroke-width="24" stroke-dasharray="7 5" />
            <path d="M6-24H61" stroke="#ffd781" stroke-width="5" stroke-dasharray="7 5" />
          </g>
        )}
      </For>
      <Show when={props.stage >= 2}>
        <path d="M-42-126L0-147 42-126 0-105Z" fill="#ffdf91" />
        <For each={[-1, 1]}>
          {(side) => (
            <g transform={`matrix(${side} -.5 0 1 0 -18)`}>
              <path d="M0 0H42V-87H0Z" fill={side < 0 ? "#458588" : "#163f54"} />
              <path d="M4-46H41" stroke="#183646" stroke-width="72" stroke-dasharray="6 4" />
              <path d="M4-46H41" stroke="#ffdf87" stroke-width="65" stroke-dasharray="2 8" />
              <path d="M0-4H42M0-83H42" stroke="#efa842" stroke-width="7" />
              <path d="M0-7H42M0-87H42M1-87V0" stroke="#fff2b6" stroke-width="3" />
            </g>
          )}
        </For>
        <path d="M0-42L13-28 0-14-13-28Z" fill="#133d4c" stroke="#ffc65c" stroke-width="3" />
        <path d="M-6-27L0-33 6-27M0-32V-22" fill="none" stroke="#ffde8a" stroke-width="3" />
      </Show>
      <Show when={props.stage === 3}>
        <path d="M-28-126V-149L-17-155V-165L0-177 17-165V-155L28-149V-126L0-112Z" fill="#ffde83" />
        <path d="M0-112V-177L17-165V-155L28-149V-126Z" fill="#cf8030" />
        <path d="M-19-130V-146M-9-125V-158M9-125V-158M19-130V-146" stroke="#265061" stroke-width="5" />
        <path d="M0-135V-191" stroke="#fff6c1" stroke-width="4" />
        <path
          d="M0-202L3-192 13-190 3-187 0-177-3-187-13-190-3-192Z"
          fill="#ffeb8c"
          stroke="#fff8d3"
          stroke-width="2"
        />
      </Show>
    </g>
  );
}

function GrandTerminal(props: { stage: number }) {
  return (
    <g>
      <path d="M-83 2L5-35 88 1 2 44Z" fill="#80693f" opacity=".5" />
      <path d="M-72-9L-8-43 71-5 7 28Z" fill="#a5a17b" stroke="#ffe0a6" stroke-width="5" />
      <For each={[-1, 1]}>
        {(side) => (
          <g transform={`matrix(${side} -.5 0 1 7 32)`}>
            <path d="M0 0H67V-32H0Z" fill={side < 0 ? "#f9c269" : "#bb7443"} />
            <path
              d="M6-4V-17Q11-33 17-17V-4M25-4V-17Q31-33 36-17V-4M44-4V-17Q50-33 55-17V-4"
              fill="var(--glass,#344c57)"
            />
            <path d="M0-29H70M0-2H67" stroke="#fff1bc" stroke-width="4" />
          </g>
        )}
      </For>
      <Show when={props.stage >= 2}>
        <path d="M-64-36Q-33-120 10 0L72-30Q25-140-5-67Z" fill="#7aa7a0" stroke="#ecd29b" stroke-width="4" />
        <path d="M-63-35Q-32-115 8 0Z" fill="var(--glass,#285164)" stroke="#ebac57" stroke-width="6" />
        <path
          d="M-54-30L-52-54M-41-25L-40-64M-28-19L-28-61M-15-13L-16-50M-3-7L-4-31M-53-48L-9-26"
          fill="none"
          stroke="#ffe5ae"
          stroke-width="3"
        />
        <path
          d="M24-7Q-12-114-49-43M40-15Q3-120-34-51M55-23Q18-128-20-58M69-30Q32-136-6-65"
          fill="none"
          stroke="#d6e0c3"
          stroke-width="4"
        />
      </Show>
      <Show when={props.stage === 3}>
        <path d="M20 24V-78L42-91 63-80V4L32 19Z" fill="#edb665" />
        <path d="M42 14V-67L63-80V3Z" fill="#9d593c" />
        <path d="M16-80L41-124 67-80 42-66Z" fill="#356766" />
        <path d="M16-80L41-124 42-66Z" fill="#69a091" />
        <path d="M16-80L42-66 67-80M21-28L42-18 64-29M41-119V-140" fill="none" stroke="#ffe09b" stroke-width="4" />
        <circle cx="36" cy="-49" r="15" fill="#ffefc0" stroke="#4f3b35" stroke-width="3" />
        <path d="M36-61V-49L44-45" stroke="#5c3833" stroke-width="3" fill="none" />
        <path d="M25 14V-13L36-7V9Z" fill="#334853" />
        <circle cx="41" cy="-140" r="4" fill="#ffda5c" />
      </Show>
    </g>
  );
}

function ConcertHall(props: { stage: number }) {
  return (
    <g>
      <path d="M-75-3L3-42 80-1 0 40Z" fill="#bf975d" />
      <path d="M-67-35L0-69 67-35 0 0Z" fill="#dd9c65" stroke="#fcdfa3" stroke-width="3" />
      <For each={[-1, 1]}>
        {(side) => (
          <g transform={`matrix(${side} -.5 0 1 0 32)`}>
            <path d="M0 0H66V-33H0Z" fill={side < 0 ? "#e9844e" : "#ae4939"} />
            <path d="M7-17H63" stroke="var(--glass,#233d50)" stroke-width="24" stroke-dasharray="9 5" />
            <path d="M0-30H69M0-4H67" stroke="#ffe4ac" stroke-width="5" />
          </g>
        )}
      </For>
      <Show when={props.stage >= 2}>
        <path d="M-62-32L-45-84 7-111 58-78 62-34 0-5Z" fill="#fbca80" />
        <path d="M0-5L0-67 58-78 62-34Z" fill="#cb7844" />
        <path d="M-56-35L-45-78 0-64 0-9Z" fill="#324960" />
        <path
          d="M-49-32L-39-79M-32-25L-27-73M-16-17L-13-68M11-13V-60M27-21V-66M43-29V-72"
          stroke="#ffedb9"
          stroke-width="6"
        />
        <path d="M-57-79L0-54 66-84 7-112Z" fill="#845455" stroke="#ffd394" stroke-width="5" />
        <path d="M-68-33L-33-34 7 2Z" fill="#ad3541" stroke="#ffe9aa" stroke-width="4" />
        <path d="M-55-26L-3-1" stroke="#fffcd0" stroke-width="4" stroke-dasharray="3 4" />
      </Show>
      <Show when={props.stage === 3}>
        <path d="M-40-79V-103Q0-167 40-103V-79Q2-56-40-79Z" fill="#9a3744" />
        <ellipse cy="-100" rx="40" ry="17" fill="#8d3436" />
        <path d="M-41-100Q0-178 41-100Q0-78-41-100Z" fill="#d95c49" />
        <path
          d="M-41-100Q0-78 41-100M-26-94Q-17-130 0-138Q18-133 27-93M0-89V-150"
          stroke="#ffd98b"
          stroke-width="4"
          fill="none"
        />
        <path d="M-28-79V-94M-14-73V-89M0-70V-87M14-73V-89M28-79V-94" stroke="#ffe7b0" stroke-width="5" />
        <circle cy="-152" r="5" fill="#ffdb7c" />
        <path d="M-42-55V-82L-16-75V-51M-42-75L-16-68" fill="none" stroke="#ffcc5e" stroke-width="4" />
        <ellipse cx="-46" cy="-56" rx="7" ry="5" fill="#ffcc5e" />
        <ellipse cx="-20" cy="-51" rx="7" ry="5" fill="#ffcc5e" />
      </Show>
    </g>
  );
}

function CrownTower(props: { stage: number }) {
  return (
    <g>
      <path d="M-73 1L0-36 88 7 0 38Z" fill="#384e66" opacity=".45" />
      <For
        each={[
          [65, 32, 49],
          [45, -26, 74],
          [31, -107, 46],
        ].slice(0, props.stage)}
      >
        {([w, b, h]) => (
          <g transform={`translate(0 ${b})`}>
            <path d={`M-${w} ${-h - w / 2}l${w}-${w / 2} ${w} ${w / 2}-${w} ${w / 2}Z`} fill="#ecd7a2" />
            <For each={[-1, 1]}>
              {(side) => (
                <g transform={`matrix(${side} -.5 0 1 0 0)`}>
                  <path d={`M0 0H${w}V-${h}H0Z`} fill={side < 0 ? "#fff0c1" : "#bc9e70"} />
                  <path
                    d={`M5 ${-h / 2}H${w - 2}`}
                    stroke="var(--glass,#204758)"
                    stroke-width={h - 12}
                    stroke-dasharray="5 5"
                  />
                  <path d={`M0-3H${w}M0-${h - 3}H${w}`} stroke="#eaaa49" stroke-width="4" />
                  <path d={`M0-${h - 8}H${w}`} stroke="#407874" stroke-width="4" />
                </g>
              )}
            </For>
          </g>
        )}
      </For>
      <Show when={props.stage === 3}>
        <path
          d="M-26-170L-24-192-13-198 0-223 13-198 24-192 26-170 0-156Z"
          fill="#37877f"
          stroke="#fddc88"
          stroke-width="3"
        />
        <path
          d="M-18-169L-15-191M-9-166L-6-200M9-166L6-200M18-169L15-191M0-160V-242"
          stroke="#ffda7c"
          stroke-width="4"
        />
        <path d="M-9-231H9M0-217V-250" stroke="#fdf1c9" stroke-width="3" />
        <circle cy="-247" r="4" fill="#ff734c" />
        <path d="M0-93L13-71 0-52-13-71Z" fill="#2f635e" stroke="#e5aa5b" stroke-width="3" />
        <path d="M-8-76L-5-66H5L8-76 2-72 0-80-2-72Z" fill="#ffdb76" />
      </Show>
    </g>
  );
}

export function CityLandmark(props: { borough: Borough; stage: number }) {
  return (
    <g class="landmark" data-stage={props.stage}>
      <title>{t(`borough.landmark.${props.borough}`)}</title>
      <Switch>
        <Match when={props.borough === "riverside"}>
          <ExchangeTower stage={props.stage} />
        </Match>
        <Match when={props.borough === "foundry"}>
          <GrandTerminal stage={props.stage} />
        </Match>
        <Match when={props.borough === "uptown"}>
          <ConcertHall stage={props.stage} />
        </Match>
        <Match when={props.borough === "heights"}>
          <CrownTower stage={props.stage} />
        </Match>
      </Switch>
    </g>
  );
}
