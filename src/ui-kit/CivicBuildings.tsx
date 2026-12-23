import { For, Show } from "solid-js";

export function Fountain() {
  return (
    <g>
      <ellipse cy="4" rx="33" ry="17" fill="#435561" />
      <ellipse rx="33" ry="17" fill="#ffefc5" />
      <ellipse rx="28" ry="13" fill="#329eb2" />
      <ellipse rx="20" ry="9" stroke="#90e3d8" fill="none" stroke-width="2" />
      <path d="M-5 0L-3-18H3L5 0Z" fill="#f3cd85" />
      <ellipse cy="-19" rx="14" ry="6" fill="#ffefc5" />
      <ellipse cy="-20" rx="10" ry="4" fill="#46b9c9" />
      <path
        class="fountain-jet"
        d="M0-19Q-3-46-10-25M0-19Q3-46 10-25M0-20V-40M-9-19Q-21-19-24 0M9-19Q21-19 24 0"
        fill="none"
        stroke="#d8fffb"
        stroke-width="2.7"
        stroke-linecap="round"
      />
    </g>
  );
}

export function CityTree() {
  return (
    <g>
      <ellipse rx="17" ry="7" cx="8" fill="#264330" opacity=".3" />
      <path d="M0 1V-27M0-8L-11-18M0-16L8-27" stroke="#744932" stroke-width="4" />
      <path d="M-18-15L-22-29-14-36-14-44-3-53 8-50 13-38 20-30 17-17 8-11-8-10Z" fill="#296c54" />
      <path d="M-18-15L-22-29-14-36-14-44-3-53 8-50 13-38 7-25-3-24-9-14Z" fill="#67a448" />
      <path d="M-14-36L-14-44-3-53 8-50 3-39-5-38-5-33Z" fill="#c0d75d" />
      <path d="M-20-29L-12-34-4-29-11-20Z" fill="#95be50" />
      <path d="M3-23L10-33 16-30 14-22 8-18Z" fill="#478a4e" />
    </g>
  );
}

export function PocketPark() {
  return (
    <g>
      <path d="M-86 0L0-43 86 0 0 43Z" fill="#7fa652" />
      <path d="M-48 21L48-22M-45-21L48 21" stroke="#f8d480" stroke-width="10" />
      <g transform="translate(-59 5) scale(.8)">
        <CityTree />
      </g>
      <g transform="translate(-15 -21) scale(1.1)">
        <CityTree />
      </g>
      <g transform="translate(49 -7) scale(.9)">
        <CityTree />
      </g>
      <path d="M-30 18l15 7m34-43 11 5" stroke="#ec704c" stroke-dasharray="3 2" stroke-width="5" />
      <g transform="translate(3 9)">
        <Fountain />
      </g>
    </g>
  );
}

export function WalkUp(props: { color: number }) {
  const [sun, shade, lintel] = [
    ["#c96942", "#884233", "#ffce8b"],
    ["#ab5436", "#703637", "#f4b774"],
    ["#dd9267", "#a35646", "#ffe4a8"],
    ["#bc805d", "#77463c", "#f6d79d"],
  ][props.color];
  return (
    <g>
      <path d="M-49-69L2-94 49-69 0-44Z" fill="#4a5961" stroke={lintel} stroke-width="4" />
      <For each={[-1, 1]}>
        {(side) => (
          <g transform={`matrix(${side} -.5 0 1 0 24)`}>
            <path d="M0 0H49V-69H0Z" fill={side < 0 ? `var(--brick,${sun})` : shade} />
            <path d="M0-65H52M1-4H50" stroke={lintel} stroke-width="5" />
            <For each={[-54, -37, -20]}>
              {(y) => (
                <g transform={`translate(0 ${y})`}>
                  <path d="M6 0H46" stroke="var(--glass,#203f4e)" stroke-width="10" stroke-dasharray="7 7" />
                  <path d="M5-5H46M5 6H46" stroke={lintel} stroke-width="2" stroke-dasharray="9 5" />
                </g>
              )}
            </For>
            <Show when={side === 1}>
              <path
                d="M7-50H35L8-33H35L8-16H35M7-55H35V-50M7-38H35V-33"
                stroke="#36383f"
                stroke-width="2.5"
                fill="none"
              />
            </Show>
            <Show when={side === -1}>
              <path d="M17-5V-24H31V-5" fill="#195153" stroke={lintel} stroke-width="2" />
            </Show>
          </g>
        )}
      </For>
      <path d="M-48-70L0-45 50-70M-48-66L0-41 50-66" stroke="#fff1bc" stroke-width="2.5" fill="none" />
      <path d="M-12-80v-11l10 5v11l9-4v-11l-10-5-9 4" fill={shade} />
      <path d="M-12-91l10-4 9 5-9 4Z" fill={lintel} />
      <path d="M-42 9L-30 0-16 7-29 17Z" fill="#f4dbab" />
      <path d="M-41 7l13 7m-8-11 13 7m-8-11 13 7" stroke="#8e6455" stroke-width="2" />
    </g>
  );
}

export function Institute() {
  return (
    <g>
      <path d="M-69-5L-9-35 65 2 6 33Z" fill="#a89b77" />
      <path d="M-59-8V-45L-4-72 58-43V-6L3 22Z" fill="#f4dfa6" />
      <path d="M3 22V-15L58-43V-6Z" fill="#ab8560" />
      <path d="M-59-45L-4-72 58-43 3-15Z" fill="#497975" stroke="#ffedb9" stroke-width="4" />
      <path d="M10-3L54-25M-53-27L-4-2" stroke="var(--glass,#284654)" stroke-width="23" stroke-dasharray="7 4" />
      <path d="M-61-4L-56-8-1 19-9 24Z" fill="#fbf4d0" />
      <path d="M-63-8L-6 21" stroke="#d2a668" stroke-width="7" />
      <path d="M-58-9L-6 17" stroke="#fff1c8" stroke-width="4" />
      <path d="M-55-41V-8M-40-34V-2M-23-26V8M-8-19V15" stroke="#fff2cd" stroke-width="6" />
      <path d="M-66-43L-33-45 0-10Z" fill="#d29458" stroke="#ffe7ad" stroke-width="3" />
      <path d="M-21-48V-61Q0-105 21-61V-48Q0-39-21-48" fill="#3c8582" />
      <path d="M-21-61Q0-104 21-61Q0-52-21-61" fill="#69b7a5" />
      <path d="M0-82Q-14-67-11-59M0-82Q12-70 11-59M0-82V-58" fill="none" stroke="#ffe3a3" stroke-width="2" />
      <path d="M0-80V-99L-19-94 0-90" fill="#d45936" stroke="#db993c" stroke-width="2" />
      <path d="M-20-49Q0-41 20-49" stroke="#ffde9a" stroke-width="4" fill="none" />
    </g>
  );
}

export function Office() {
  return (
    <g>
      <path d="M-46-64L0-87 46-64 0-41Z" fill="#dbba7e" />
      <For each={[-1, 1]}>
        {(side) => (
          <g transform={`matrix(${side} -.5 0 1 0 23)`}>
            <path d="M0 0H46V-65H0Z" fill={side < 0 ? "#619ba0" : "#325375"} />
            <path d="M0-61H46M0-15H46M0-2H46" stroke="#ffe3a2" stroke-width="4" />
            <path d="M3-37H45" stroke="var(--glass,#173c54)" stroke-width="40" stroke-dasharray="6 4" />
            <path d="M0-26H46M0-35H46M0-45H46" stroke="#6da8a7" stroke-width="2" />
            <path d="M8 0V-12H38V0" fill="#25364b" />
          </g>
        )}
      </For>
      <path d="M-31-65V-79L0-94 30-79V-65L0-50Z" fill="#477c84" />
      <path d="M-31-79L0-94 30-79 0-64Z" fill="#97d3bf" stroke="#ffedb6" stroke-width="3" />
      <path d="M-19-62L-9-69 0-56 14-74 19-69" stroke="#ffd053" stroke-width="4" fill="none" />
      <path pointer-events="none" d="M0-92V-109" stroke="#b48b55" stroke-width="3" />
      <circle pointer-events="none" cy="-110" r="3" fill="#ff6643" />
    </g>
  );
}
