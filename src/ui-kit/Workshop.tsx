import { For, Show, Switch, Match } from "solid-js";
import type { Building } from "../economy/district";

const roofs = {
  farm: ["#f1733d", "#b03b29"],
  mill: ["#32958e", "#185464"],
  clinic: ["#ea5652", "#a32d3b"],
  forge: ["#61768d", "#304257"],
  works: ["#ef9540", "#b34826"],
  depot: ["#4c8eb5", "#285276"],
  turbine: ["#6eb6b8", "#31596d"],
};

const Crate = (props: { x: number; y: number }) => (
  <g transform={`translate(${props.x} ${props.y})`}>
    <path d="M-10 0v-11l10-5 10 5V0L0 5Z" fill="#9a5732" />
    <path d="M-10 0v-11L0-6V5" fill="#db9147" />
    <path d="M-10-11l10-5 10 5L0-6" fill="#ffce76" />
    <path d="M-9-10l8 13m-8-4 8-5m6-2v10" stroke="#764930" stroke-width="1.5" />
  </g>
);

export function Workshop(props: { kind: Building; active: boolean }) {
  const industrial = () => props.kind === "forge" || props.kind === "works";
  return (
    <g classList={{ working: props.active }}>
      <path d="M-74 7L-3-29 86 9 13 43Z" fill="#193946" opacity=".22" />
      <Switch>
        <Match when={props.kind === "turbine"}>
          <path d="M-24 6L-8-66H8L24 6 0 18" fill="#ffefd1" />
          <path d="M0 18V-66H8L24 6" fill="#81a4ac" />
          <path d="M-28 3V-5L0 8 28-5V3L0 17" fill="#ae613c" />
          <path d="M-16-60L0-82 16-60 0-51" fill="#c34633" />
          <g transform="translate(-6 -53)">
            <g class="rotor">
              <For each={[0, 90, 180, 270]}>
                {(angle) => (
                  <g transform={`rotate(${angle})`}>
                    <path d="M0 0V-49" stroke="#56392d" stroke-width="4" />
                    <path d="M0-47H-13L-5-12H0Z" fill="#fff3ce" />
                    <path d="M0-47H-13L-11-40H0" fill="#e24f2e" />
                  </g>
                )}
              </For>
              <circle r="6" fill="#fcb344" stroke="#643828" stroke-width="2" />
            </g>
          </g>
        </Match>
        <Match when={true}>
          <Show when={industrial()}>
            <For each={[17, 36]}>
              {(x) => (
                <g transform={`translate(${x} ${x === 17 ? -5 : 7})`}>
                  <path d="M-7-40L-5-85H5L7-40" fill="#794039" />
                  <path d="M-5-78h10v7H-5" fill="#f4dbae" />
                  <ellipse cy="-85" rx="6" ry="3" fill="#293d4b" />
                  <g transform="translate(0 -89)">
                    <circle class="smoke" r="6" fill="#ffeac4" />
                  </g>
                </g>
              )}
            </For>
          </Show>
          <Show when={props.kind === "farm"}>
            <path d="M-81 4L-32-21 45 14-4 40Z" fill="#a56535" />
            <For each={[0, 1, 2, 3, 4, 5]}>
              {(x) => (
                <path
                  d={`M${-74 + x * 13} ${3 + x * 6}l44-22`}
                  stroke="#ffca42"
                  stroke-width="7"
                  stroke-dasharray="4 1"
                />
              )}
            </For>
            <path d="M-48-15V-53h25V-5" fill="#edf0cf" />
            <path d="M-48-52q12-25 25 0Z" fill="#b7412e" />
          </Show>
          <g transform={props.kind === "farm" ? "translate(12 -7) scale(.8)" : "translate(-4 0)"}>
            <path d="M-49-5V-39L-6-61 47-37V-3L4 20Z" fill="#ffe3a2" />
            <path d="M4 20V-17L47-38V-3" fill="#bb7344" />
            <path d="M-49-35L-25-57 4-13Z" fill="#fff0bc" />
            <path d="M-56-36L-25-62 19-84 51-38 5-15-25-56-53-32Z" fill={roofs[props.kind][0]} />
            <path d="M-25-62L6-19 53-42 19-85Z" fill={roofs[props.kind][1]} />
            <For each={[0, 1, 2, 3, 4]}>
              {(i) => (
                <path d={`M${-21 + i * 9} ${-63 - i * 4.5}l30 42`} stroke={roofs[props.kind][0]} stroke-width="3" />
              )}
            </For>
            <path d="M-26-62L19-85" stroke="#ffd28c" stroke-width="4" />
            <path d="M-54-35L-25-60 6-16 53-40" stroke="#573d32" stroke-width="4" fill="none" />
            <path d="M-39 0v-27l28 14v27" fill="#354758" />
            <path d="M-35-23v24m19-15v24m-20-20 21 11" stroke="#a45731" stroke-width="4" />
            <For each={[13, 29]}>
              {(x) => <path d={`M${x} ${7 - x / 2}v-17l10-5v17Z`} fill="#223f4c" stroke="#efb965" stroke-width="2" />}
            </For>
            <Show when={props.kind === "clinic"} fallback={<path d="M-29-44l9 5v10l-9-5" fill="#37606e" />}>
              <path d="M-25-47v20m-10-15 20 10" stroke="#d33b2d" stroke-width="6" />
            </Show>
          </g>
          <Switch>
            <Match when={props.kind === "mill"}>
              <For each={[0, 1, 2]}>
                {(i) => (
                  <g transform={`translate(${-31 + i * 12} ${22 + i * 6})`}>
                    <path d="M0 0l32-16" stroke="#824122" stroke-width="12" />
                    <circle r="6" fill="#fec172" stroke="#9e542d" stroke-width="2" />
                  </g>
                )}
              </For>
            </Match>
            <Match when={props.kind === "depot" || industrial()}>
              <Crate x={16} y={25} />
              <Crate x={36} y={15} />
              <Crate x={36} y={4} />
              <Crate x={-43} y={13} />
            </Match>
            <Match when={props.kind === "clinic"}>
              <path d="M26 18V-51" stroke="#643b2c" stroke-width="3" />
              <path d="M27-50l24 7-24 9" fill="#fff4d1" />
              <path d="M35-47v9m-4-5h8" stroke="#dd3629" stroke-width="3" />
            </Match>
          </Switch>
        </Match>
      </Switch>
    </g>
  );
}
