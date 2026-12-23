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

// Lay the streets out on a square grid, then project everything (including
// widths) together. Only the approaches to real junctions get crossings.
function streets(roads: ReadonlySet<number>, connects: (i: number) => boolean) {
  let pavement = "",
    stripes = "",
    crossings = "";
  const lights: number[] = [];
  for (const i of roads) {
    const { left, top } = positions[i];
    const y = top * 2;
    const exits = adjoining(i).filter(connects);
    const straight = exits.length === 2 && exits[0] + exits[1] === 2 * i;
    const junction = exits.length >= 3;
    if (!exits.length) pavement += `M${left} ${y}h.1`;
    for (const j of exits) {
      const dx = Math.sign(positions[j].left - left);
      const dy = Math.sign(positions[j].top - top);
      const point = (along: number, across = 0) => `${left + along * dx - across * dy} ${y + along * dy + across * dx}`;
      const end = roads.has(j) ? 50 : 100;
      pavement += `M${left} ${y}L${point(end)}`;
      if (junction) crossings += `M${point(35, -23)}L${point(35, 23)}`;
      const start = junction ? 45 : straight ? 5 : 17;
      for (let d = start; d < end; d += 19) stripes += `M${point(d)}L${point(Math.min(end, d + 10))}`;
      if (roads.has(j) && j > i && (junction || i % 3 === 1)) lights.push(j === i + 1 ? i : i + side * side);
    }
  }
  return { pavement, stripes, crossings, lights };
}

export function StreetLife(props: {
  residents: number;
  deliveries: number;
  glow: string;
  roads: ReadonlySet<number>;
  station: number;
  plans: ReadonlySet<number>;
}) {
  const segments = createMemo(() => streets(props.roads, (j) => j === props.station || props.roads.has(j)));
  const blueprints = createMemo(() =>
    streets(props.plans, (j) => j === props.station || props.plans.has(j) || props.roads.has(j)),
  );
  const count = () => Math.min(16, 2 + Math.floor(props.residents / 28));
  return (
    <g pointer-events="none" aria-hidden="true">
      <g transform="scale(1 .5)" stroke-linecap="round" fill="none">
        <path d={segments().pavement} stroke="#9e9179" stroke-width="121" />
        <path d={segments().pavement} stroke="#dbd0b4" stroke-width="116" />
        <path d={segments().pavement} stroke="#aaa48f" stroke-width="87" />
        <path d={segments().pavement} stroke="var(--road,#495764)" stroke-width="81" />
        <path d={segments().stripes} stroke="#ffe199" stroke-width="3" />
        <path
          d={segments().crossings}
          stroke="#fff4d3"
          stroke-width="10"
          stroke-linecap="butt"
          stroke-dasharray="5 5"
        />
        <path d={blueprints().pavement} stroke="#bfeeee" stroke-width="107" />
        <path d={blueprints().pavement} stroke="#1b6472" stroke-width="81" />
        <path d={blueprints().stripes} stroke="#edffff" stroke-width="4" />
        <path
          d={blueprints().crossings}
          stroke="#bfeeee"
          stroke-width="10"
          stroke-linecap="butt"
          stroke-dasharray="5 5"
        />
      </g>
      <For each={segments().lights}>
        {(lane, order) => {
          const i = lane % (side * side),
            flip = lane !== i;
          return (
            <g transform={positions[i].at + (flip ? " scale(-1 1)" : "")}>
              <g transform="translate(17 42)">
                <path d="M0 0v-29h10" stroke="#33454d" stroke-width="3.3" fill="none" />
                <ellipse cx="11" cy="-29" rx="4.6" ry="3" fill="#ffdf94" />
                <circle class="lamp-halo" cx="11" cy="-29" r="32" fill={props.glow} />
              </g>
              <Show when={count() > order()}>
                <g class="traffic" style={{ "animation-delay": `-${order() * 1.7}s` }}>
                  <Car index={i} truck={!!props.deliveries && order() % 3 === 0} />
                </g>
                <g transform="translate(-25 23)">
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
