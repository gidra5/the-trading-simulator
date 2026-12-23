import { For, Match, Show, Switch } from "solid-js";
import type { Borough } from "../economy/metropolis";
import { Fountain, WalkUp } from "./CivicBuildings";

// The outer blocks are scenery. Reusable drawings give each neighborhood
// its own skyline while keeping the playable diamonds easy to pick out.
function SteelMill(props: { variant: number }) {
  const high = props.variant % 2 === 0;
  return (
    <g>
      <path d="M-78-7L-12-36 78 3 12 36Z" fill="#6d6159" />
      <For each={high ? [0, 1, 2] : [0]}>
        {(i) => (
          <g transform={`translate(${-16 + i * 20} ${-101 + i * 6})`}>
            <path d="M-9 85L-6 0H6L10 85Z" fill="#ad5945" />
            <path d="M0 85V0H6L10 85" fill="#63313a" />
            <path d="M-7 12Q0 15 7 12M-7 25Q0 28 7 25" stroke="#f8d3ad" stroke-width="7" fill="none" />
            <ellipse rx="7" ry="3" fill="#283340" />
          </g>
        )}
      </For>
      <path d="M-65-5V-42L-12-70 62-34V2L9 31Z" fill="#bc6544" />
      <path d="M9 31V-7L62-34V2Z" fill="#833f3a" />
      <path d="M-58-21L3 9" stroke="var(--glass,#392e34)" stroke-width="19" stroke-dasharray="9 3" />
      <path d="M-57-17L4 13" stroke="#f8974d" stroke-width="6" stroke-dasharray="9 3" />
      <path d="M-65-39L10-3 66-32-12-73Z" fill="#425565" stroke="#e9a874" stroke-width="3" />
      <path d="M-49-33L5-60M-33-25L21-52M-17-17L37-44M-1-9L53-36" stroke="#738286" stroke-width="5" />
      <path d="M15-1L56-22" stroke="#362f3a" stroke-width="11" stroke-dasharray="6 3" />
      <Show when={!high}>
        <g transform="translate(-40 13)">
          <path d="M-17 0V-56H17V0Q1 12-17 0" fill="#a2aaa3" />
          <ellipse cy="-56" rx="17" ry="8" fill="#d2c7af" />
          <path d="M-16-43Q0-34 16-43M-16-13Q0-4 16-13" fill="none" stroke="#5b656b" stroke-width="6" />
          <path d="M-6-53V0M0-51V3" stroke="#d8a747" stroke-width="2" />
        </g>
      </Show>
      <path d="M21 25V-9L50-24V5" stroke="#f5ab42" stroke-width="5" fill="none" />
    </g>
  );
}

function Hotel(props: { variant: number }) {
  const h = 65 + props.variant * 17;
  const body = ["#d9b688", "#89aab2", "#b5b28a", "#d9c896"][props.variant];
  return (
    <g>
      <path d="M-64-4L0-33 86 0 8 36Z" fill="#324457" opacity=".4" />
      <For each={[-1, 1]}>
        {(side) => (
          <g transform={`matrix(${side} -.5 0 1 0 27)`}>
            <path d={`M0 0H54V-${h}H0Z`} fill={side < 0 ? body : "#6b7778"} />
            <path
              d={`M6 ${-h / 2 - 6}H51`}
              stroke="var(--glass,#264456)"
              stroke-dasharray="6 6"
              stroke-width={h - 25}
            />
            <path d={`M0-${h - 5}H55M0-19H55M0-4H55`} stroke="#f8ddb1" stroke-width="5" />
            <path d={`M0-${h - 12}H54M0-27H54`} stroke="#497b7b" stroke-width="5" />
            <path d="M11 0V-16H37V0" fill="#364751" />
            <path d="M9-15H41L49-10H13Z" fill="#e1ad5f" />
          </g>
        )}
      </For>
      <g transform={`translate(0 ${-h})`}>
        <path d="M-54 0L0-27 54 0 0 27Z" fill="#d0bc93" />
        <path d="M-37 0V-27L0-46 37-27V0L0 19Z" fill={body} />
        <path d="M-37-27L0-46 37-27 0-8Z" fill="#4a6569" stroke="#fff1bc" stroke-width="3" />
        <path
          d="M-34-13L0 3 34-13"
          fill="none"
          stroke="var(--glass,#2f5060)"
          stroke-dasharray="4 5"
          stroke-width="14"
        />
        <Show when={props.variant === 2}>
          <path d="M-32-27L0-63 32-27 0-11Z" fill="#30726b" />
          <path d="M-32-27L0-63 0-11Z" fill="#5d9d86" />
          <path d="M0-63V-81" stroke="#ecd48d" stroke-width="3" />
        </Show>
      </g>
    </g>
  );
}

export function BoroughBlock(props: { borough: Borough; tree: string; variant: number }) {
  return (
    <Switch>
      <Match when={props.borough === "foundry"}>
        <SteelMill variant={props.variant} />
      </Match>
      <Match when={props.borough === "uptown"}>
        <g transform="translate(-23 -10) scale(.8)">
          <WalkUp color={props.variant} />
        </g>
        <g transform="translate(22 11) scale(.8)">
          <WalkUp color={(props.variant + 1) % 4} />
        </g>
        <use href={props.tree} x="-48" y="12" />
        <use href={props.tree} x="-9" y="28" />
      </Match>
      <Match when={props.borough === "heights"}>
        <Hotel variant={props.variant} />
        <use href={props.tree} x="55" y="4" />
      </Match>
    </Switch>
  );
}

function RailYard() {
  return (
    <g>
      <path d="M-3500 0H4500V3500H-3500Z" fill="#826d5e" />
      <For each={[10, 51, 92, 133, 174, 215, 256, 297, 338, 379, 420]}>
        {(y) => (
          <g transform={`translate(0 ${y})`}>
            <path d="M-600 0H1500" stroke="#544b4c" stroke-width="33" />
            <path d="M-600 0H1500" stroke="#9c7058" stroke-dasharray="6 6" stroke-width="28" />
            <path d="M-600-10H1500M-600 9H1500" stroke="#d7bb93" stroke-width="3" />
          </g>
        )}
      </For>
      <For each={[1, 3, 5, 7, 9]}>
        {(row) => (
          <g transform={`translate(${-260 + (row % 3) * 31} ${10 + row * 41})`}>
            <For each={Array.from({ length: 10 }, (_, i) => i)}>
              {(i) => (
                <g transform={`translate(${i * 91} 0)`}>
                  <path d="M0 4H86" stroke="#332c30" stroke-width="9" />
                  <path
                    d="M0 0V-24H80L98-41V-17L80 0Z"
                    fill={["#d99632", "#3c7380", "#b64a33", "#729276"][(i + row) % 4]}
                  />
                  <path d="M80 0V-24L98-41V-17Z" fill="#29252d" opacity=".35" />
                  <path d="M0-24L18-41H98L80-24Z" fill="#ffdda2" opacity=".55" />
                  <path d="M4-12H79" stroke="#4d3633" opacity=".34" stroke-dasharray="2 6" stroke-width="18" />
                  <path d="M6-20H18" stroke="#ffe0a2" stroke-width="3" />
                </g>
              )}
            </For>
          </g>
        )}
      </For>
      <For each={[-70, 170, 410, 650]}>
        {(x) => (
          <g transform={`translate(${x} 120)`}>
            <path d="M0 0V-83L107-190V-105M-11 0H13M95-105H119" stroke="#65362a" stroke-width="11" fill="none" />
            <path d="M0 0V-83L107-190V-105M-11 0H13M95-105H119" stroke="#e78633" stroke-width="6" fill="none" />
            <path
              d="M-15-66L125-206M-15-76L125-216M-13-70l18-29 1 8 17-28 1 8 17-28 1 8 17-28 1 8 17-28 1 8 17-28 1 8 17-28"
              stroke="#ffb448"
              stroke-width="4"
              fill="none"
            />
            <path d="M38-119V-71H56V-137" stroke="#35323a" fill="none" stroke-width="2" />
            <path d="M32-68H60" stroke="#eab145" stroke-width="6" />
          </g>
        )}
      </For>
    </g>
  );
}

function ElevatedLine(props: { tree: string }) {
  return (
    <g>
      <path d="M-3500 0H4500V3500H-3500Z" fill="#74a059" />
      <path d="M-600 30H1600M-600 178H1600M-600 281H1600" stroke="#e1c383" stroke-width="25" />
      <path d="M-600 109H1600" stroke="#324650" opacity=".6" stroke-width="72" />
      <For each={Array.from({ length: 18 }, (_, i) => i * 66 - 210)}>
        {(x) => (
          <g transform={`translate(${x} 17) skewY(-26.565)`}>
            <use href={props.tree} transform="scale(.68)" />
            <use href={props.tree} transform="translate(0 193)" />
            <use href={props.tree} transform="translate(25 235)" />
            <use href={props.tree} transform="translate(-14 332) scale(1.3)" />
          </g>
        )}
      </For>
      <For each={Array.from({ length: 10 }, (_, i) => i * 116 - 190)}>
        {(x) => (
          <g transform={`translate(${x} 75)`}>
            <path d="M-10 57H10M-2 57V0M-2 35L-36 0M-2 35L31 0" stroke="#274c49" stroke-width="9" fill="none" />
            <path d="M-4 53V0M-4 35L-36 0M-4 35L29 0" stroke="#5e9582" stroke-width="3" fill="none" />
          </g>
        )}
      </For>
      <path d="M-600 56H1500" stroke="#234845" stroke-width="54" />
      <path d="M-600 51H1500" stroke="#c09e77" stroke-dasharray="7 7" stroke-width="40" />
      <path d="M-600 42H1500M-600 60H1500" stroke="#ddbf89" stroke-width="3" />
      <g class="express">
        <For each={[0, 1, 2, 3, 4]}>
          {(i) => (
            <g transform={`translate(${i * 96} 56)`}>
              <path d="M0 0V-28H90V0Z" fill="#d0d5cb" />
              <path d="M0-28L16-44H106L90-28Z" fill="#ffefcb" />
              <path d="M-3-1H96" stroke="#25343d" stroke-width="6" />
              <path d="M0-8H90" stroke="#cc403c" stroke-width="6" />
              <path d="M5-18H86" stroke="var(--glass,#244354)" stroke-width="8" stroke-dasharray="9 4" />
              <path d="M19-1V-27M66-1V-27" stroke="#7b8684" stroke-width="2" />
              <path d="M90 0V-28L106-44V-16Z" fill="#445864" />
              <path d="M92-8L105-21" stroke="#ffeda4" stroke-width="4" stroke-dasharray="5 6" />
            </g>
          )}
        </For>
      </g>
      <path d="M-600 72H1500" stroke="#4d7d69" stroke-width="16" />
      <path d="M-600 65H1500M-600 80H1500" stroke="#204542" stroke-width="3" />
      <path d="M-600 72H1500" stroke="#86b299" stroke-width="7" stroke-dasharray="3 11" />
    </g>
  );
}

function CivicSquare(props: { tree: string }) {
  return (
    <g>
      <path d="M-3500 0H4500V3500H-3500Z" fill="#d2bd98" />
      <path d="M-600 18H1600M-600 179H1600M-600 300H1600" stroke="#84766a" stroke-width="6" />
      <path d="M-600 40H1600M-600 157H1600" stroke="#627848" stroke-width="26" />
      <path d="M-600 74H1600M-600 123H1600" stroke="#ead5a3" stroke-width="2" />
      <For each={Array.from({ length: 12 }, (_, i) => i * 100 - 390)}>
        {(x) => (
          <g transform={`translate(${x} 0)`}>
            <path d="M0 0L-400 400" stroke="#edd6a3" stroke-width="2" />
            <path d="M-6 28L-31 53H42L68 28ZM-127 145L-152 170H-73L-47 145Z" fill="#8b9b45" />
            <g transform="skewY(-26.565)">
              <use href={props.tree} x="10" y="46" />
              <use href={props.tree} x="52" y="59" />
            </g>
            <path d="M-16 35V-5M-22-5H-10" stroke="#424c4f" stroke-width="4" />
            <circle cx="-16" cy="-7" r="6" fill="var(--glass,#fff0b0)" />
          </g>
        )}
      </For>
      <path d="M-202 64H475L403 135H-273Z" fill="#398a9b" stroke="#fff4cc" stroke-width="6" />
      <path d="M-202 71H455L397 128H-258Z" fill="#62bec0" stroke="#1c7586" stroke-width="3" />
      <For each={[-124, 32, 188, 344]}>
        {(x) => (
          <g transform={`translate(${x} 98) skewY(-26.565) scale(1.6)`}>
            <Fountain />
          </g>
        )}
      </For>
      <For each={[-180, -80, 20, 120, 220, 320]}>
        {(x) => (
          <g transform={`translate(${x} 158) skewY(-26.565)`}>
            <use href={props.tree} />
            <use href={props.tree} x="33" y="16" />
            <use href={props.tree} x="-20" y="128" />
            <use href={props.tree} x="15" y="143" />
          </g>
        )}
      </For>
    </g>
  );
}

export function BoroughFront(props: { borough: Borough; tree: string }) {
  return (
    <g transform="matrix(1 .5 0 1 108 319)">
      <Switch>
        <Match when={props.borough === "foundry"}>
          <RailYard />
        </Match>
        <Match when={props.borough === "uptown"}>
          <ElevatedLine tree={props.tree} />
        </Match>
        <Match when={props.borough === "heights"}>
          <CivicSquare tree={props.tree} />
        </Match>
      </Switch>
    </g>
  );
}
