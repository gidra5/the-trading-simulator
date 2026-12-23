import { adjoining, side } from "../economy/terrain";
import { positions } from "./mapCamera";
import { For, Show, createMemo } from "solid-js";

const colors = ["#fad54f", "#ee6f46", "#7bb9c2", "#fff4d0", "#a576b4", "#9bae54"];

function Pedestrian(props: { index: number }) {
  const tone = ["#91503e", "#f4b574", "#c57a53", "#f5c99b"][props.index % 4];
  return (
    <g
      class="pedestrian"
      style={{ "animation-delay": `-${props.index * 3.1}s`, "animation-duration": `${9 + (props.index % 5)}s` }}
    >
      <ellipse cx="1" rx="4" ry="1.7" fill="#15253d" opacity=".45" />
      <path d="M-1 0v-5M2 0v-5" stroke="#1b3749" stroke-width="1.8" />
      <path d="M-3-4L-2-10H2L3-4Z" fill={colors[props.index % colors.length]} />
      <circle cy="-11" r="2.8" fill={tone} />
      <path d="M-3-11Q-2-17 3-13L2-12H-1L-2-10Z" fill="#3c3438" />
      <Show when={props.index % 3 === 0}>
        <path d="M2-6h3v4H2Z" fill="#92472c" />
      </Show>
    </g>
  );
}

function Car(props: { index: number; truck: boolean }) {
  const color = colors[props.index % colors.length];
  return (
    <g>
      <path d="M-17 2L-5-4 23 10 11 16Z" fill="#162233" opacity=".45" />
      <path d="M-17 0v-8l10-6 24 12v8L7 12Z" fill={color} />
      <path d="M-17 0v-8L7 4v8Z" fill="#472e34" opacity=".38" />
      <path d="M-17-8l10-6 24 12L7 4" fill="white" opacity=".32" />
      <Show
        when={props.truck}
        fallback={
          <g>
            <path d="M-11-8l6-6 14 7-4 7" fill="#293d4d" />
            <path d="M-8-12l5-4 10 5-5 4" fill={color} />
            <path d="M2-12l6 5-5 4-2-5Z" fill="#4a747e" />
          </g>
        }
      >
        <path d="M-26-4V-21L-15-27 4-17V-1L-7 5Z" fill="#fff2c2" />
        <path d="M-26-4V-21L-7-11V5Z" fill="#c66942" />
        <path d="M-7 5V-11L4-17V-1Z" fill="#824a3e" />
        <path d="M4-7L11-4 14-1 7 3 2 0Z" fill="#314752" />
      </Show>
      <path d="M9 8l7-4M-16-2l3 2" stroke="#ffef9f" stroke-width="3" stroke-dasharray="3 3" />
      <circle cx="-11" cy="3" r="3" fill="#203849" />
      <circle cx="3" cy="10" r="3" fill="#203849" />
      <path class="headlights" d="M9 8L26 27 46 16 16 4Z" fill="#ffe997" />
    </g>
  );
}

export function StreetLife(props: {
  residents: number;
  deliveries: number;
  glow: string;
  roads: ReadonlySet<number>;
  station: number;
  plans: ReadonlySet<number>;
}) {
  const segments = createMemo(() => {
    const route: string[] = [];
    const traffic: number[] = [];
    for (const i of props.roads) {
      const { left, top } = positions[i];
      route.push(`M${left} ${top * 2}h.1`);
      for (const j of adjoining(i)) {
        if (!(j === props.station || (props.roads.has(j) && j > i))) continue;
        route.push(`M${left} ${top * 2}L${positions[j].left} ${positions[j].top * 2}`);
      }
      if (traffic.length >= 16) continue;
      if (props.roads.has(i + 1) && i % side < side - 1) traffic.push(i);
      if (props.roads.has(i + side)) traffic.push(i + side * side);
    }
    return { path: route.join(""), traffic };
  });
  const blueprints = createMemo(() => {
    const route: string[] = [];
    for (const i of props.plans) {
      const { left, top } = positions[i];
      route.push(`M${left} ${top * 2}h.1`);
      for (const j of adjoining(i)) {
        if (props.roads.has(j) || j === props.station || (props.plans.has(j) && j > i))
          route.push(`M${left} ${top * 2}L${positions[j].left} ${positions[j].top * 2}`);
      }
    }
    return route.join("");
  });
  const count = () => Math.min(16, 2 + Math.floor(props.residents / 28));
  return (
    <g pointer-events="none" aria-hidden="true">
      <g transform="scale(1 .5)" stroke-linecap="round" fill="none">
        <path d={segments().path} stroke="#d3c7ac" stroke-width="92" />
        <path d={segments().path} stroke="#495764" stroke-width="68" />
        <path d={segments().path} stroke="#fff1bc" stroke-width="3" stroke-dasharray="14 12" />
        <path d={blueprints()} stroke="#bfeeee" stroke-width="84" />
        <path d={blueprints()} stroke="#1b6472" stroke-width="67" />
        <path d={blueprints()} stroke="#edffff" stroke-width="4" stroke-dasharray="12 9" />
      </g>
      <For each={segments().traffic}>
        {(lane, order) => {
          const i = lane % (side * side),
            flip = lane !== i;
          return (
            <g transform={positions[i].at + (flip ? " scale(-1 1)" : "")}>
              <path d="M22-14L-5 5" stroke="#f6ddb3" stroke-dasharray="2 3" stroke-width="8" />
              <Show when={order() % 2 === 0}>
                <path d="M-25 16v-25h10" stroke="#33454d" stroke-width="3" fill="none" />
                <ellipse cx="-15" cy="-9" rx="4" ry="3" fill="#ffdf94" />
                <circle class="lamp-halo" cx="-15" cy="-9" r="22" fill={props.glow} />
              </Show>
              <Show when={count() > order()}>
                <g class="traffic" style={{ "animation-delay": `-${order() * 1.7}s` }}>
                  <Car index={i} truck={!!props.deliveries && order() % 3 === 0} />
                </g>
                <g transform="translate(-19 20)">
                  <Pedestrian index={order()} />
                </g>
              </Show>
            </g>
          );
        }}
      </For>
      <g transform={positions[props.station].at}>
        <For each={[0, 1, 2, 3]}>
          {(n) => (
            <Show when={count() > n}>
              <g transform={`translate(${-67 + 6 * n} ${7 - n * 4})`}>
                <Pedestrian index={n} />
              </g>
            </Show>
          )}
        </For>
      </g>
    </g>
  );
}
