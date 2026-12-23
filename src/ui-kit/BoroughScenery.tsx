import { For, Match, Show, Switch } from "solid-js";
import type { Borough } from "../economy/metropolis";
import { WalkUp } from "./CivicBuildings";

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
