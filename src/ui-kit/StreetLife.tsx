import { For, Show } from "solid-js";

const colors = ["#fad54f", "#ee6f46", "#7bb9c2", "#fff4d0", "#a576b4", "#9bae54"];
const streets = [0, 1, 2, 3];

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

export function StreetLife(props: { residents: number; deliveries: number; glow: string }) {
  const count = () => Math.min(18, 3 + Math.floor(props.residents / 28));
  return (
    <g pointer-events="none" aria-hidden="true">
      <For each={streets}>
        {(row) => (
          <g transform={`translate(0 ${-109 + row * 112})`}>
            <g
              class="traffic"
              style={{ "animation-delay": `-${4 + row * 5.7}s`, "animation-duration": `${15 + row * 3}s` }}
            >
              <Car index={(row + 2) % 3} truck={row === 1 && !!props.deliveries} />
            </g>
            <Show when={props.residents > 70 || row === 3}>
              <g class="traffic inbound" style={{ "animation-delay": `-${10 + row * 6.2}s` }}>
                <g transform="matrix(-1 -1 0 1 0 -7)">
                  <Car index={row + 3} truck={row % 2 === 0} />
                </g>
              </g>
            </Show>
          </g>
        )}
      </For>
      <For each={streets}>
        {(col) => (
          <For each={streets}>
            {(row) => (
              <g transform={`translate(${444 + 112 * (col - row)} ${113 + 56 * (col + row)})`}>
                <path d="M8 4l14 7M-8-4l-14-7" stroke="#eee3c5" opacity=".73" stroke-width="9" stroke-dasharray="2 3" />
                <path d="M9-4l13-7M-9 4l-13 7" stroke="#eee3c5" opacity=".73" stroke-width="9" stroke-dasharray="2 3" />
                <Show when={(col + row) % 2 === 0}>
                  <path d="M0 10V-13H8" stroke="#33454d" stroke-width="2.3" fill="none" />
                  <ellipse cx="7" cy="-13" rx="4.3" ry="2.5" fill="#ffdf94" />
                  <circle class="lamp-halo" cx="7" cy="-13" r="21" fill={props.glow} />
                </Show>
              </g>
            )}
          </For>
        )}
      </For>
      <For each={Array.from({ length: 18 }, (_, i) => i)}>
        {(i) => {
          const col = (i * 3 + 1) % 4;
          const row = (i * 5 + 2) % 3;
          const east = i % 2 === 0;
          return (
            <Show when={count() > i}>
              <g
                transform={`translate(${444 + 112 * (col - row) + (east ? -72 : 72)} ${169 + 56 * (col + row) + 14}) scale(${east ? 1 : -1} 1)`}
              >
                <Pedestrian index={i} />
              </g>
            </Show>
          );
        }}
      </For>
    </g>
  );
}
