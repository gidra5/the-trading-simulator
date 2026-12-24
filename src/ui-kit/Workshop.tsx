import { For, Match, Show, Switch } from "solid-js";
import type { Building } from "../economy/district";
import { ColdVault, Switchyard, Substation, UnionHall, Institute, Office, PocketPark, WalkUp } from "./CivicBuildings";

// The models share a 184 × 92 street footprint, including upgraded outbuildings.
function Crate(props: { x: number; y: number }) {
  return (
    <g transform={`translate(${props.x} ${props.y})`}>
      <path d="M-10 0v-11l10-5 10 5V0L0 5Z" fill="#915037" />
      <path d="M-10 0v-11L0-6V5" fill="#e69f52" />
      <path d="M-10-11l10-5 10 5L0-6" fill="#ffce76" />
      <path d="M-9-10l8 13m-8-4 8-5m6-2v10" stroke="#764930" stroke-width="1.5" />
    </g>
  );
}

function Chimney(props: { x: number; y: number }) {
  return (
    <g transform={`translate(${props.x} ${props.y})`}>
      <path d="M-8 55L-6 0H6L8 55" fill="#a34935" />
      <path d="M0 55V0H6L8 55" fill="#652e30" />
      <path d="M-6 6Q0 9 6 6M-7 18Q0 21 7 18" stroke="#ffe0a2" stroke-width="5" />
      <ellipse rx="7" ry="3" fill="#233344" stroke="#602d2f" stroke-width="2" />
      <g transform="translate(0 -5)">
        <circle class="smoke" r="5" fill="#fff4d8" />
        <circle class="smoke" style="animation-delay:-1.3s" r="3" fill="#fff4d8" />
      </g>
    </g>
  );
}

function Silo(props: { x: number; y: number }) {
  return (
    <g transform={`translate(${props.x} ${props.y})`}>
      <path d="M-14 0V-49H14V0Q1 8-14 0" fill="#ffedbc" />
      <path d="M1 4V-49H14V0L8 3Z" fill="#c6a575" />
      <path d="M-14-18Q0-10 14-18M-14-38Q0-30 14-38" fill="none" stroke="#ad795b" stroke-width="2" />
      <path d="M-16-49Q0-77 16-49Q1-40-16-49" fill="#ce4f32" />
      <path d="M-15-49Q-9-60 1-63L-6-47" fill="#ff8956" />
      <path d="M-8-14V-44M-3-13V-43" stroke="#88523c" stroke-width="1.5" />
    </g>
  );
}

function Garden(props: { level: number }) {
  return (
    <g>
      <path d="M-80 2L-15-31 70 11 8 41Z" fill="#6d8541" />
      <path d="M-80 2L-34-21 39 15-6 38Z" fill="#925434" />
      <For each={[0, 1, 2, 3, 4, 5]}>
        {(row) => (
          <g transform={`translate(${-71 + row * 12} ${2 + row * 6})`}>
            <path d="M0 0l38-19" stroke="#473c26" stroke-width="8" />
            <path d="M0-3l38-19" stroke={row % 2 ? "#68a444" : "#efb334"} stroke-width="7" stroke-dasharray="6 2" />
            <path d="M0-6l38-19" stroke={row % 2 ? "#b5d65a" : "#ffe77e"} stroke-width="3" stroke-dasharray="5 3" />
          </g>
        )}
      </For>
      <Show when={props.level >= 2}>
        <Silo x={-14} y={-21} />
      </Show>
      <Silo x={-40} y={-9} />
      <g transform="translate(19 -8)">
        <path d="M-34-1V-34L-19-53 2-17L2 17Z" fill="#fff1c8" />
        <path d="M2 17V-17L43-38V-4Z" fill="#d58c4d" />
        <path d="M-31-2V-28L-1-13V13Z" fill="#c8442a" />
        <path d="M-27 0V-21L-7-11V10M-27-21L-7 10M-7-11L-27 0" fill="none" stroke="#ffe2a7" stroke-width="2.5" />
        <path d="M-23-33v-10l9 5v10" fill="#4a4134" />
        <path d="M-39-29L-29-49-18-57 22-77 35-56 49-36 3-13-10-43-18-51-26-44-35-27Z" fill="#e95b30" />
        <path d="M-18-57L22-77 36-56-6-35Z" fill="#ff8552" />
        <path d="M-6-35L36-56 49-36 6-14Z" fill="#a2352a" />
        <path d="M-37-29L-29-47-18-54-7-36 5-15 48-36M-18-57L22-77" stroke="#ffe7a9" stroke-width="3" fill="none" />
        <path d="M8 3v-14l26-13v14Z" fill="var(--glass,#406074)" />
        <path d="M17 0V-17M26-3V-21" stroke="#ffd484" stroke-width="2.5" />
      </g>
      <Show when={props.level >= 3}>
        <g transform="translate(37 15)">
          <path d="M-14 3V-12Q-3-38 12-10V7L0 13Z" fill="#a4d5bb" />
          <path d="M12 7V-11L39-25V-6Z" fill="#429789" />
          <path d="M-14-13Q-9-38 12-11L39-25Q23-50 13-27Z" fill="#c7f7da" />
          <path
            d="M12 7V-11Q-6-36-14-13V3M21 2V-16Q7-41-5-18M30-2V-20Q16-45 4-23M39-6V-25Q24-50 13-27M-5-24L22-37"
            fill="none"
            stroke="#fff5c3"
            stroke-width="2.5"
          />
        </g>
      </Show>
    </g>
  );
}

function Sawmill(props: { level: number }) {
  return (
    <g>
      <path d="M-78-1L-14-33 71 8 12 38Z" fill="#9c613b" />
      <path d="M-58 5L-2-23M-45 12L11-16M-32 19L24-9M-19 26L37-2" stroke="#dc9852" stroke-width="10" />
      <Show when={props.level >= 2}>
        <Chimney x={30} y={-89} />
      </Show>
      <g transform="translate(-9 -3)">
        <path d="M-49-2V-46L-20-64 4-23V24Z" fill="#ffc16c" />
        <path d="M4 24V-21L57-48V-3Z" fill="#815239" />
        <path d="M-42-5V-37L-4-18V14Z" fill="#422f29" />
        <path d="M13 13V-12L48-30V-5Z" fill="#453534" />
        <path d="M-51-28L3-1M-51-7L3 20M-27-38V8" stroke="#a46337" stroke-width="4" />
        <path d="M-56-43L-23-67 29-93 64-46 5-16-24-58-51-37Z" fill="#196255" />
        <path d="M-24-67L29-93 63-47 6-18Z" fill="#288a7d" />
        <path d="M-56-41L-23-63 7-18 64-46M-23-68L29-94" fill="none" stroke="#ffd08a" stroke-width="4" />
        <For each={[-13, 0, 13, 26]}>
          {(x) => <path d={`M${x} ${-68 - x / 2 - 9}l29 43`} stroke="#60aa8e" stroke-width="3" />}
        </For>
        <g transform="translate(-24 -17) skewY(26)">
          <g class="blade">
            <circle r="14" fill="#abc6c9" stroke="#f9f6dc" stroke-width="5" stroke-dasharray="4 3" />
            <path d="M-11-3Q0-16 10-2" stroke="#fffdeb" stroke-width="2" fill="none" />
            <circle r="5" fill="#475360" />
          </g>
        </g>
        <path d="M-56-21L-6 4V10L-56-15Z" fill="#ca7e42" />
      </g>
      <For each={Array.from({ length: props.level === 3 ? 6 : 3 }, (_, i) => i)}>
        {(i) => (
          <g
            transform={`translate(${10 + (i % 3) * 13 - Math.floor(i / 3) * 7} ${30 - (i % 3) * 6.5 - Math.floor(i / 3) * 10})`}
          >
            <path d="M0 0l31-16" stroke="#603722" stroke-width="12" />
            <path d="M0-4l31-16" stroke="#b36131" stroke-width="5" />
            <ellipse rx="6" ry="7" fill="#ffce7e" stroke="#8f492e" stroke-width="2" />
            <ellipse rx="2" ry="3" fill="#ce8544" />
          </g>
        )}
      </For>
    </g>
  );
}

function Pharmacy(props: { level: number }) {
  const height = 43 + 14 * (props.level - 1);
  return (
    <g transform="translate(0 23)">
      <path d={`M-53 ${-height - 26}l53-27 53 27-53 27Z`} fill="#68868a" stroke="#fff3cd" stroke-width="5" />
      <For each={[-1, 1]}>
        {(side) => (
          <g transform={`matrix(${side} -.5 0 1 0 0)`}>
            <path d={`M0 0H53V-${height}H0Z`} fill={side < 0 ? "#ffeac9" : "#c89a75"} />
            <path d="M5-5V-24H46V-5Z" fill="var(--glass,#285265)" />
            <path d="M7-5V-20M18-5V-20M32-5V-20M44-5V-20" stroke="#92c9bc" stroke-width="2" />
            <path d="M1-23H50L54-16H3Z" fill={side < 0 ? "#4ba597" : "#216967"} />
            <path d="M4-15H53" stroke="#fff7d6" stroke-width="5" stroke-dasharray="6 6" />
            <path d={`M0-${height}H55M1-28H53M0-2H53`} stroke="#fbf3d9" stroke-width="4" />
            <For each={Array.from({ length: props.level }, (_, i) => i)}>
              {(i) => (
                <path
                  d={`M5 ${-35 - i * 14}H49`}
                  stroke="var(--glass,#316373)"
                  stroke-width="8"
                  stroke-dasharray="7 5"
                />
              )}
            </For>
          </g>
        )}
      </For>
      <g transform={`translate(0 ${-height - 7})`}>
        <rect x="-18" y="-25" width="36" height="36" rx="8" fill="#194850" stroke="#fff3d3" stroke-width="3" />
        <path d="M0-19V5M-12-7H12" stroke="#83e9ad" stroke-width="8" />
      </g>
      <path d="M-8-5L0 0 8-5V-24L0-20-8-24Z" fill="#304e54" stroke="#ffe8b7" stroke-width="2" />
    </g>
  );
}

function ToolShop(props: { level: number }) {
  return (
    <g>
      <Chimney x={-21} y={-91} />
      <Show when={props.level >= 2}>
        <Chimney x={-1} y={-103} />
      </Show>
      <path d="M-56-7V-42L0-70 57-40V-6L0 22Z" fill="#b25038" />
      <path d="M0 22V-13L57-42V-6Z" fill="#6e342e" />
      <path d="M-56-41L0-70 57-41 0-13Z" fill="#456074" stroke="#ffb365" stroke-width="4" />
      <path d="M-39-40L-13-53 29-32 3-19Z" fill="#263e4d" />
      <path d="M-39-40V-54L-13-68 29-46V-32L3-19V-33Z" fill="#cf7552" />
      <path d="M-39-54L-13-68 29-46 3-33Z" fill="#638595" stroke="#ffd08c" stroke-width="3" />
      <path d="M-34-46L-1-29" stroke="var(--glass,#203b4e)" stroke-width="6" stroke-dasharray="5 3" />
      <path d="M9 10V-13L49-33V-10Z" fill="#322e3b" />
      <path d="M12 0l34-17" stroke="var(--glass,#ffc75f)" stroke-width="11" stroke-dasharray="6 3" />
      <path d="M-48-4V-21Q-37-38-14-16V12Z" fill="#422731" stroke="#ffb85d" stroke-width="3" />
      <g class="furnace">
        <path d="M-44-4Q-48-12-37-21L-33-10-24-16Q-15-5-19 7Z" fill="#fb6532" />
        <path d="M-39-1L-34-13-26-3-24 5Z" fill="#ffdf53" />
      </g>
      <path d="M-61 7L-46 0-18 14-32 21Z" fill="#d29c5c" />
      <path d="M-57-4L-35 7-20 1-30 13-44 7-50 9Z" fill="#31444f" />
      <Show when={props.level === 3}>
        <path d="M45 16V-48L-11-76V-70L40-44V18Z" fill="#e88924" stroke="#673f2c" stroke-width="2" />
        <path d="M-9-68V-25q0 8 6 5" fill="none" stroke="#354655" stroke-width="3" />
      </Show>
      <Crate x={34} y={17} />
    </g>
  );
}

function MotorWorks(props: { level: number }) {
  return (
    <g>
      <Chimney x={24} y={-89} />
      <Show when={props.level >= 2}>
        <Chimney x={45} y={-76} />
      </Show>
      <path d="M-62-8V-48L-8-75 61-41V-7L6 21Z" fill="#e7a14d" />
      <path d="M6 22V-14L61-41V-6Z" fill="#a25733" />
      <For each={[0, 1, 2]}>
        {(i) => (
          <g transform={`translate(${-62 + 23 * i} ${-46 + 11.5 * i})`}>
            <path d="M0 0V-18L23 12Z" fill="#f3c779" />
            <path d="M0-18L53-45 76-15 23 12Z" fill="#345875" stroke="#8eb3b7" stroke-width="2" />
            <path d="M0-15L53-42" stroke="#c6e4da" stroke-width="3" />
            <path d="M2 1L21 10" stroke="var(--glass,#243d50)" stroke-width="8" stroke-dasharray="7 4" />
          </g>
        )}
      </For>
      <path d="M-55-4V-29L-7-5V20Z" fill="#34445a" />
      <path d="M-49-20L-12-2M-49-14L-12 4" stroke="#83a6ac" stroke-width="3" />
      <path d="M14 7V-11L55-31V-13Z" fill="var(--glass,#324757)" />
      <path d="M24-15V2M35-21V-3M46-26V-8" stroke="#edba6d" stroke-width="4" />
      <g transform="translate(5 -18) skewY(25)">
        <g class="gear">
          <circle r="13" fill="#244458" stroke="#edf0d2" stroke-width="7" stroke-dasharray="6 4.2" />
          <circle r="9" fill="#244458" stroke="#ffd581" stroke-width="4" />
          <circle r="3" fill="#ffd581" />
        </g>
      </g>
      <path d="M-63 10v-9l13-8 31 16v9L-34 25Z" fill="#e3612e" />
      <path d="M-57 2l12-6 17 9-12 6Z" fill="#fb9f42" />
      <path d="M-54-1l6-9 13 6 6 12Z" fill="#163a48" />
      <path d="M-48-10l10-5 13 6-10 5Z" fill="#ffa546" />
      <circle cx="-55" cy="12" r="5" fill="#33384a" />
      <circle cx="-35" cy="21" r="5" fill="#33384a" />
      <Show when={props.level === 3}>
        <Crate x={32} y={19} />
        <Crate x={49} y={10} />
        <Crate x={49} y={-1} />
      </Show>
    </g>
  );
}

function Depot() {
  return (
    <g>
      <path d="M-63 7L-3-30 72 3 6 38Z" fill="#778884" />
      <path d="M-58-8V-45L13-10V26Z" fill="#ffb750" />
      <path d="M13 26V-10L63-35V1Z" fill="#a56a46" />
      <path d="M-63-45L-11-71 66-33 13-6Z" fill="#355877" stroke="#eddba2" stroke-width="4" />
      <path d="M-49-45L-10-65M-32-37L7-57M-15-28L24-48M2-20L41-40" stroke="#688db1" stroke-width="10" />
      <path d="M-53-27L5 2" stroke="#354354" stroke-width="26" stroke-dasharray="16 5" />
      <path d="M-53-36L5-7" stroke="#94adb4" stroke-width="6" stroke-dasharray="16 5" />
      <path d="M-60-33L12 3 2 9-70-27Z" fill="#e8662e" />
      <path d="M23 13V-7L57-24V-5Z" fill="var(--glass,#223b4a)" />
      <path d="M20 17L65-6" stroke="#ef9b3d" stroke-width="4" />
      <Crate x={-47} y={10} />
      <Crate x={-29} y={19} />
      <Crate x={-29} y={8} />
      <Crate x={-11} y={28} />
      <path d="M43 13v-67L12-69" fill="none" stroke="#f3a528" stroke-width="6" />
      <path d="M12-68v23q4 10 8 2" stroke="#3b3544" stroke-width="3" fill="none" />
    </g>
  );
}

function Windmill() {
  return (
    <g>
      <path d="M-30 24L-54 9-27-4 1 10Z" fill="#6b924d" />
      <path d="M-24 6L-8-66H8L24 6 0 18" fill="#ffefd1" />
      <path d="M0 18V-66H8L24 6" fill="#81a4ac" />
      <path d="M-28 3V-5L0 8 28-5V3L0 17" fill="#ae613c" />
      <path d="M-16-60L0-82 16-60 0-51" fill="#c34633" />
      <path d="M-5-5V-18H3V-4" fill="var(--glass,#374658)" />
      <path d="M-18-22L0-14 17-22M-12-47L0-41 12-47" stroke="#d58a45" fill="none" stroke-width="3" />
      <g transform="translate(-6 -53) skewY(5)">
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
    </g>
  );
}

export function Workshop(props: { kind: Building; active: boolean; level: number }) {
  return (
    <g class="workshop" classList={{ working: props.active }} data-kind={props.kind} data-level={props.level}>
      <path d="M-74 7L-3-29 86 9 13 43Z" fill="#193946" opacity=".22" />
      <Switch>
        <Match when={props.kind === "farm"}>
          <Garden level={props.level} />
        </Match>
        <Match when={props.kind === "mill"}>
          <Sawmill level={props.level} />
        </Match>
        <Match when={props.kind === "clinic"}>
          <Pharmacy level={props.level} />
        </Match>
        <Match when={props.kind === "forge"}>
          <ToolShop level={props.level} />
        </Match>
        <Match when={props.kind === "works"}>
          <MotorWorks level={props.level} />
        </Match>
        <Match when={props.kind === "depot"}>
          <Depot />
        </Match>
        <Match when={props.kind === "turbine"}>
          <Windmill />
        </Match>
        <Match when={props.kind === "park"}>
          <PocketPark />
        </Match>
        <Match when={props.kind === "homes"}>
          <WalkUp color={0} />
        </Match>
        <Match when={props.kind === "college"}>
          <Institute />
        </Match>
        <Match when={props.kind === "vault"}>
          <ColdVault />
        </Match>
        <Match when={props.kind === "yard"}>
          <Switchyard />
        </Match>
        <Match when={props.kind === "substation"}>
          <Substation />
        </Match>
        <Match when={props.kind === "hall"}>
          <UnionHall />
        </Match>
        <Match when={props.kind === "office"}>
          <Office />
        </Match>
      </Switch>
    </g>
  );
}
