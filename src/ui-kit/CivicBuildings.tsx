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

export function ColdVault() {
  return (
    <g>
      <path d="M-78 0L0-39 78 0 0 39Z" fill="#728c92" />
      <path d="M-60-4V-47L4-15V28Z" fill="#c6f0ed" />
      <path d="M4 28V-15L60-43V0Z" fill="#447b99" />
      <path d="M-60-47L-4-75 60-43 4-15Z" fill="#86c8d6" stroke="#f1ffed" stroke-width="4" />
      <path d="M-60-37L4-5 60-33M-60-10L4 22 60-6" fill="none" stroke="#1b7189" stroke-width="5" />
      <path d="M-48 2V-24L-16-8V18Z" fill="#35657c" stroke="#f4fff1" stroke-width="3" />
      <path d="M-45-17l26 13m-26-6 26 13m-26-6 26 13" stroke="#80c4d2" stroke-width="3" />
      <path d="M-54 1l41 21-10 5-41-21" fill="#f3deaa" />
      <g transform="translate(32 -8) skewY(-26.565)" stroke="#efffff" stroke-width="3" fill="none">
        <For each={[0, 60, 120, 180, 240, 300]}>
          {(angle) => <path transform={`rotate(${angle})`} d="M0 0V-16M-5-13L0-8 5-13" />}
        </For>
      </g>
      <For each={[-17, 13]}>
        {(x) => (
          <g transform={`translate(${x} ${-46 + x / 2})`}>
            <path d="M-15 0V-9H15V0Q0 9-15 0" fill="#35657c" />
            <ellipse cy="-9" rx="15" ry="7" fill="#235065" stroke="#def9ee" stroke-width="3" />
            <path d="M-11-9H11M-7-13L7-5M-7-5L7-13" stroke="#96dadd" stroke-width="2" />
          </g>
        )}
      </For>
    </g>
  );
}

export function Switchyard() {
  return (
    <g>
      <path d="M-82 0L0-41 82 0 0 41Z" fill="#776a57" />
      <For each={[-15, 15]}>
        {(y) => (
          <g transform={`translate(${y} ${y / 2}) skewY(-26.565)`}>
            <path d="M-47 0H47" stroke="#423839" stroke-width="21" stroke-dasharray="6 4" />
            <path d="M-48-6H48M-48 6H48" stroke="#e1cf9f" stroke-width="3" />
          </g>
        )}
      </For>
      <path d="M-30 20Q-11 11-10-4T14-28M-18 25Q-1 16 1 1T27-22" fill="none" stroke="#ffe8b1" stroke-width="3" />
      <g transform="translate(-32 -7)">
        <path d="M-22 0V-40L2-28V12Z" fill="#d97839" />
        <path d="M2 12V-28L25-40V0Z" fill="#85432f" />
        <path d="M-26-27L2-13 29-27V-45L2-31-26-45Z" fill="var(--glass,#253f55)" stroke="#ffd574" stroke-width="3" />
        <path d="M-17-40V-23M-7-35V-18M11-36V-18M20-41V-23" stroke="#ffe8b2" stroke-width="2" />
        <path d="M-33-46L0-64 34-46 2-29Z" fill="#be392d" stroke="#ffe1a0" stroke-width="3" />
        <path d="M-31-46L0-64 2-31" fill="#fc8042" />
        <path d="M-14 3V-11L-6-7V7" fill="#4a3834" />
      </g>
      <g transform="translate(27 4)">
        <path d="M-26 5L7-12 26-3-7 14Z" fill="#233441" />
        <path d="M-26 3V-16L7-33 26-24V-3L-7 13Z" fill="#c23e25" />
        <path d="M-26-16L-7-7V13L-26 3Z" fill="#f68d42" />
        <path d="M-26-16L7-33 26-24-7-7Z" fill="#ffb043" />
        <path d="M-3-5L23-18M-3 5L23-8" stroke="#792e29" stroke-width="3" />
        <path d="M-18-8V3M-12-5V6" stroke="#ffe9a8" stroke-width="3" />
      </g>
      <path d="M48 13V-40" stroke="#213e4b" stroke-width="5" />
      <rect x="41" y="-49" width="14" height="28" rx="6" fill="#203044" stroke="#ffd984" stroke-width="2" />
      <circle cx="48" cy="-41" r="4" fill="#ff5831" />
      <circle cx="48" cy="-29" r="4" fill="#6ef3ac" />
    </g>
  );
}

export function Substation() {
  return (
    <g>
      <path d="M-76 0L0-38 76 0 0 38Z" fill="#4e626a" stroke="#fcc454" stroke-width="4" />
      <For each={[-41, 41]}>
        {(x) => (
          <g transform={`translate(${x} -6)`} fill="none">
            <path d="M-14 6L-5-77H5L14 6M-11-9L9-35-6-60M11-9L-9-35 6-60" stroke="#263c4b" stroke-width="4" />
            <path d="M-14 6L-5-77M-20-62H20M-16-80H16" stroke="#eab149" stroke-width="5" />
            <path d="M-15-62v-9M15-62v-9M-11-80v-8M11-80v-8" stroke="#98d9d4" stroke-width="5" />
          </g>
        )}
      </For>
      <path
        d="M-52-94Q-11-67 30-94M-30-94Q11-67 52-94M-56-77Q-17-49 26-77M-26-77Q15-49 56-77"
        stroke="#253749"
        stroke-width="2.5"
        fill="none"
      />
      <path d="M-36 8V-26L0-44 36-26V8L0 26Z" fill="#e88e31" />
      <path d="M0 26V-8L36-26V8Z" fill="#854437" />
      <path d="M-36-26L0-44 36-26 0-8Z" fill="#ffda77" />
      <path d="M5 6L34-9" stroke="#ffc669" stroke-width="24" stroke-dasharray="3 4" />
      <path d="M-19-15L-28 1-19 4-21 13-8-2-17-5-11-11Z" fill="#fff9bf" stroke="#543529" stroke-width="2" />
      <For each={[-15, 0, 15]}>
        {(x) => (
          <g transform={`translate(${x} ${-25 - x / 2})`}>
            <path d="M0 0V-21" stroke="#233d52" stroke-width="6" />
            <path d="M-6-5H6M-6-11H6M-5-17H5" stroke="#78b8b8" stroke-width="4" />
            <circle cy="-22" r="3" fill="#ffe490" />
          </g>
        )}
      </For>
    </g>
  );
}

export function UnionHall() {
  return (
    <g>
      <path d="M-59-4V-51L1-21V26Z" fill="#c85939" />
      <path d="M1 26V-21L59-50V-3Z" fill="#783735" />
      <path d="M-64-51L-5-81 64-50 1-18Z" fill="#315266" stroke="#ffd591" stroke-width="4" />
      <path d="M-64-51L-31-65 28-95 64-50 1-18Z" fill="#376478" />
      <path d="M-64-51L-31-65 1-18Z" fill="#ed9551" stroke="#ffe3a2" stroke-width="4" />
      <path d="M-31-65L28-95 64-50M1-18L64-50" fill="none" stroke="#ffdb88" stroke-width="3" />
      <path d="M9 0L55-23M-54-25L-5 0" stroke="var(--glass,#253548)" stroke-width="25" stroke-dasharray="8 5" />
      <path d="M5 14L58-12M-59-12L0 18M5-14L58-40M-59-40L0-10" stroke="#ffcc80" stroke-width="4" />
      <path d="M-42 5V-20L-20-9V16Z" fill="#314755" stroke="#fff1bc" stroke-width="3" />
      <path d="M-43 4L-18 16-30 22-55 10Z" fill="#e9b276" />
      <path d="M-48 6L-22 19M-54 9L-28 22" stroke="#fff4c4" stroke-width="2" />
      <g transform="translate(-31 -42) skewY(26.565)">
        <circle r="10" fill="#fff2b3" stroke="#813e32" stroke-width="3" />
        <path d="M0-7V0L6 3" stroke="#293b4e" stroke-width="3" fill="none" />
      </g>
      <path d="M-5-78V-112" stroke="#56392d" stroke-width="3" />
      <path d="M-4-111Q10-117 21-109L16-102 21-95Q9-102-4-96Z" fill="#d6352c" />
      <path d="M0-105H13" stroke="#ffdc80" stroke-width="3" />
      <g transform="translate(45 12) scale(.66)">
        <CityTree />
      </g>
    </g>
  );
}
