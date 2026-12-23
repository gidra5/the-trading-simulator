import { For, Match, Show, Switch, createUniqueId } from "solid-js";
import { type DistrictSnapshot, type Building } from "../economy/district";
import { Workshop } from "./Workshop";
import { t } from "../i18n/game";
import "./city-map.css";

const lots = Array.from({ length: 12 }, (_, i) => i).sort(
  (a, b) => (a % 4) + Math.floor(a / 4) - (b % 4) - Math.floor(b / 4),
);
const at = (col: number, row: number) => `translate(${444 + 112 * (col - row)} ${169 + 56 * (col + row)})`;
const diamond = "M0-46L92 0 0 46-92 0Z";
const blocks = Array.from({ length: 10 }, (_, i) => i - 3);
const palette = [
  ["#d5845c", "#884c41", "#ffdaa0"],
  ["#e2c99e", "#9f7658", "#fff0c4"],
  ["#7d9c9b", "#405f6a", "#aac2ae"],
  ["#ae5e49", "#713c3d", "#ffac72"],
  ["#99b6bb", "#506984", "#d2dfd8"],
];
function Tower(props: { x: number; y: number; h: number; style: number }) {
  const [sun, shade, trim] = palette[props.style];
  const h = props.h;
  return (
    <g transform={`translate(${props.x} ${props.y})`}>
      <path d="M-39 1L0-18 65-1 20 21" fill="#222f45" opacity=".28" />
      <path d={`M-38 0v-${h}l38 19v${h}`} fill={sun} />
      <path d={`M38 0v-${h}l-38 19v${h}`} fill={shade} />
      <g transform={`translate(0 ${-h})`}>
        <path d="M-41 0V5L0 25 41 5V0" fill={trim} />
        <path d="M-41 0L0-20 41 0 0 20Z" fill="#455563" stroke={trim} stroke-width="3" />
        <path d="M-24-2v-8l15 7v9L6-2v-8L-9-17-24-10" fill={shade} />
        <path d="M-24-10l15-7 15 7-15 7Z" fill={trim} />
        <Show when={h > 100}>
          <path d="M8 3V-26H28V-5M8-7L28-17" stroke="#483639" stroke-width="2" fill="none" />
          <path d="M6-9v-21h24v21q-12 8-24 0" fill="#9c5e40" />
          <path d="M6-30l12-10 12 10q-12 7-24 0" fill="#353c46" />
          <path d="M6-24q12 7 24 0M6-14q12 7 24 0" fill="none" stroke="#553b35" stroke-width="2" />
        </Show>
      </g>
      <For each={[-1, 1]}>
        {(side) => (
          <g transform={`matrix(${side} -.5 0 1 0 14)`}>
            <For each={Array.from({ length: Math.floor((h - 14) / 15) }, (_, i) => i)}>
              {(floor) => (
                <g transform={`translate(0 ${-h + 14 + 15 * floor})`}>
                  <path d="M5 0H35" stroke="#223a4b" stroke-width="9" stroke-dasharray="6 4" />
                  <path d="M5 4H35" stroke={trim} stroke-width="2" stroke-dasharray="6 4" />
                  <Show when={(floor + props.style) % 3 === 1}>
                    <path d="M15 0h6" stroke="#ffce76" stroke-width="7" />
                  </Show>
                </g>
              )}
            </For>
            <path d="M9 5V-12H22V5" fill="#2b3942" />
          </g>
        )}
      </For>
    </g>
  );
}

function ExchangeTower(props: { stage: number }) {
  return (
    <g class="exchange-tower">
      <title>{t(props.stage === 3 ? "city.won" : "city.goal")}</title>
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

function Park(props: { tree: string; index: number }) {
  return (
    <g>
      <path d={diamond} fill="#97b771" />
      <path d="M-80-2L-30-10 15-37 52-17 1 2-38 19Z" fill="#b9cc78" />
      <path d="M-53 18L-21 2 3 12 55-15" stroke="#e9ce91" stroke-width="7" fill="none" />
      <use href={props.tree} x="-40" y="-2" />
      <use href={props.tree} x="6" y="-18" />
      <use href={props.tree} x="32" y="12" />
      <Show when={props.index % 2 === 0}>
        <use href={props.tree} x="-12" y="20" />
      </Show>
    </g>
  );
}

function Waterfront(props: { deliveries: number; bridge: boolean }) {
  return (
    <>
      <g transform="translate(125 342)">
        <path d="M-400-200L1000 500" stroke="#886143" stroke-width="13" />
        <path d="M-400-207L1000 493" stroke="#fdd395" stroke-width="8" stroke-dasharray="30 2" />
        <For each={props.bridge ? [-1, 0, 1, 2, 3] : [-1, 0, 1, 2, 3, 4]}>
          {(i) => (
            <g transform={`translate(${i * 112} ${i * 56})`}>
              <path d="M-30-10L-116 33-80 51 9 6" fill="#935b3b" />
              <path d="M-30-17L-116 26-80 44 9-1" fill="#d39154" />
              <path d="M-12-9L-98 35" stroke="#9e613c" stroke-width="30" stroke-dasharray="1 8" />
              <path d="M-113 30V12M-80 43V25M-61 2V-12" stroke="#543e36" stroke-width="7" />
            </g>
          )}
        </For>
      </g>
      <g transform="translate(225 496)">
        <g class="barge" classList={{ departing: props.deliveries % 2 === 1 }}>
          <path
            d="M-116-48L90 55 139 60"
            fill="none"
            stroke="#bcead6"
            opacity=".7"
            stroke-width="5"
            stroke-dasharray="45 7 16 6"
          />
          <path d="M-101-29L53 49 98 41 102 20-52-54-107-46" fill="#b34633" />
          <path d="M-107-46L45 31 102 20 99 32 49 41-104-35" fill="#233b51" />
          <path d="M-107-46L-65-68 100 15 102 20 45 31Z" fill="#dab375" />
          <For each={[0, 1, 2]}>
            {(i) => (
              <g transform={`translate(${i * 33} ${i * 16.5})`}>
                <path d="M-48-23v-21l36-18 30 15v20l-36 19" fill={["#d95536", "#367b8b", "#f8b640"][i]} />
                <path d="M-48-44l36-18 30 15-36 18" fill="#fff" opacity=".31" />
                <path d="M-18-8v-21l36-18v20" fill="#192637" opacity=".34" />
                <path d="M-45-32l27 14" stroke="#442c25" opacity=".24" stroke-width="17" stroke-dasharray="2 4" />
              </g>
            )}
          </For>
          <path d="M-92-44v-25l33 16v26L-31-42v-26l-32-14-29 13" fill="#ffe2af" />
          <path d="M-92-69l29-13 32 14-28 15" fill="#f35f39" />
          <path d="M-88-60l27 13 27-14" stroke="#284151" stroke-width="7" stroke-dasharray="8 3" fill="none" />
          <path d="M-71-75v-18" stroke="#213746" stroke-width="9" />
        </g>
      </g>
    </>
  );
}

type CityMapProps = {
  plots: DistrictSnapshot["plots"];
  stage: number;
  publicWorks: DistrictSnapshot["company"]["wins"];
  deliveries: number;
  isOpen: (i: number) => boolean;
  onSelect: (i: number) => void;
  selected: number | null;
  preview: Building | null;
  paused: boolean;
  status: (i: number) => string;
};
export function CityMap(props: CityMapProps) {
  const id = createUniqueId();
  const tree = "#tree" + id;
  return (
    <svg
      class="city-map"
      classList={{ stopped: props.paused }}
      viewBox="0 0 1000 620"
      role="group"
      aria-label={t("city.map")}
    >
      <defs>
        <pattern width="142" height="66" id={"water" + id} patternUnits="userSpaceOnUse">
          <path
            d="M3 10h31m5 0h9m23 25h41m-83 12h9m87-22h13"
            stroke="#a1e2d3"
            opacity=".45"
            stroke-width="3"
            stroke-linecap="round"
          />
          <path
            d="M24 24h48m-8 38h23m20-50h17"
            stroke="#156983"
            opacity=".45"
            stroke-width="4"
            stroke-linecap="round"
          />
        </pattern>
        <g id={"tree" + id}>
          <ellipse rx="17" ry="7" cx="8" fill="#264330" opacity=".3" />
          <path d="M0 1V-27" stroke="#744932" stroke-width="5" />
          <path d="M-15-13L-18-27-10-47 1-53 12-45 18-21 10-11-3-7" fill="#34725b" />
          <path d="M-15-13L-18-27-10-47 1-53 7-32-3-13" fill="#6ba755" />
          <path d="M-17-28L-10-47 1-53-4-31" fill="#acce52" />
        </g>
      </defs>
      <path d="M-900-700H1900V1300H-900Z" fill="#3296a6" />
      <path d="M-900-700H1900V1300H-900Z" fill={`url(#water${id})`} />
      <path d="M-900-170L1800 1180V-700H-900Z" fill="#56616a" />
      <g transform="matrix(112 56 -112 56 444 169)">
        <For each={blocks}>
          {(i) => <path d={`M${i - 0.5} -6v8.8`} stroke="#e5d4ad" stroke-dasharray=".1 .12" stroke-width=".012" />}
        </For>
        <For each={[-3, -2, -1, 0, 1, 2, 3]}>
          {(i) => <path d={`M-5 ${i - 0.5}h16`} stroke="#e5d4ad" stroke-dasharray=".1 .12" stroke-width=".012" />}
        </For>
        <path d="M-7 2.71H11" stroke="#b8b8a4" stroke-width=".29" />
        <path d="M3.86-6V2.8" stroke="#3b4146" stroke-width=".44" />
        <path d="M3.86-6V2.8" stroke="#a97a58" stroke-width=".37" stroke-dasharray=".05 .04" />
        <path d="M3.76-6V2.8M3.96-6V2.8" stroke="#f3cb8a" stroke-width=".03" />
      </g>
      <g transform={at(3.86, -1)}>
        <g class="rail">
          <For each={[0, 1, 2, 3]}>
            {(i) => (
              <g transform={`translate(${-i * 87} ${i * 43.5})`}>
                <path d="M-57 14v-22L20-46 46-33v22L-31 27Z" fill={i === 3 ? "#efb437" : "#a03e2b"} />
                <path d="M-57-8L20-46 46-33-31 5Z" fill={i === 3 ? "#fff0bc" : "#e97743"} />
                <path d="M-31 5L46-33v21L-31 27Z" fill="#261d24" opacity=".25" />
                <path d="M-26 13l66-33" stroke="#352e31" stroke-width="13" stroke-dasharray="7 3" />
                <Show when={i === 3}>
                  <path d="M-54-3l20 10v9l-20-10Z" fill="#204554" />
                  <path d="M-53 11l20 10" stroke="#fff9cd" stroke-width="4" stroke-dasharray="4 12" />
                </Show>
              </g>
            )}
          </For>
        </g>
      </g>
      <For each={blocks}>
        {(col) => (
          <For each={[-4, -3, -2, -1, 0, 1, 2]}>
            {(row) => {
              const n = (col + 5) * 17 + (row + 4) * 11;
              if (col >= 0 && col < 4 && row >= 0) return;
              return (
                <g transform={at(col >= 4 ? col + 0.48 : col, row)}>
                  <path d={diamond} fill="#b3ac92" stroke="#e5d6b7" stroke-width="6" />
                  <Switch>
                    <Match when={col === 3 && row === -1 && props.stage > 0}>
                      <ExchangeTower stage={props.stage} />
                    </Match>
                    <Match when={col === -1 && row === 1 && props.publicWorks.hospital}>
                      <title>{t("firm.job.hospital")}</title>
                      <Tower x={0} y={0} h={82} style={1} />
                      <path d="M-18-68v28m-12-20 24 12" stroke="#c23829" stroke-width="9" />
                      <use href={tree} x="43" y="12" />
                    </Match>
                    <Match when={col === 4 && row === 1 && props.publicWorks.metro}>
                      <title>{t("firm.job.metro")}</title>
                      <Workshop kind="depot" level={1} active={true} />
                      <path d="M-48 12v-35" stroke="#223c4a" stroke-width="4" />
                      <circle cx="-48" cy="-23" r="15" fill="#3263af" stroke="#fff1d2" stroke-width="2" />
                      <text x="-48" y="-17" fill="white" text-anchor="middle" font-weight="bold" font-size="17">
                        M
                      </text>
                    </Match>
                    <Match when={n % 6 === 0}>
                      <Park tree={tree} index={n} />
                    </Match>
                    <Match when={true}>
                      <Tower x={-39} y={0} h={34 + (n % 5) * 15} style={n % 5} />
                      <Tower x={33} y={2} h={col >= 4 ? 34 : 52 + (n % 7) * 17} style={(n + 3) % 5} />
                      <use href={tree} x="-9" y="26" />
                    </Match>
                  </Switch>
                </g>
              );
            }}
          </For>
        )}
      </For>
      <Waterfront deliveries={props.deliveries} bridge={props.publicWorks.bridge > 0} />
      <Show when={props.publicWorks.bridge}>
        <g transform={at(3.5, 2.5)} pointer-events="none">
          <path d="M0 0L-420 210" stroke="#334655" stroke-width="46" />
          <path d="M0 0L-420 210" stroke="#ffda84" stroke-width="2" stroke-dasharray="14 8" />
          <For each={[-1, 1]}>
            {(side) => (
              <g transform={`translate(${12 * side} ${19 * side})`}>
                <path d="M0 0L-420 210M-104 79V-36M-304 182V64" stroke="#a3452c" stroke-width="9" />
                <path d="M0 0Q-48 18-104-36Q-200 138-304 64L-420 210" stroke="#ef8750" fill="none" stroke-width="5" />
                <path d="M-131 4v62m-35-22v39m-36-5v23m-36-10v28m-36-34v52" stroke="#ed9863" stroke-width="3" />
              </g>
            )}
          </For>
        </g>
      </Show>
      <g class="car" pointer-events="none">
        <path d="M-17 0v-8l10-6 24 12v8L7 12Z" fill="#ce5a1d" />
        <path d="M-17-8l10-6 24 12L7 4" fill="#ffca34" />
        <path d="M-11-8l6-6 14 7-4 7" fill="#293d4d" />
        <path d="M-8-12l5-4 10 5-5 4" fill="#ffba21" />
      </g>
      <For each={lots}>
        {(i) => {
          const plot = () => props.plots[i];
          const label = () =>
            t("city.lot", {
              number: i + 1,
              name: plot() ? t(`building.${plot()!.kind}`) : t(props.isOpen(i) ? "city.free" : "city.park"),
            });
          const select = () => props.onSelect(i);
          return (
            <g
              transform={at(i % 4, Math.floor(i / 4))}
              role="button"
              aria-label={label()}
              tabindex="0"
              aria-pressed={props.selected === i}
              class="lot"
              onClick={select}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  select();
                }
              }}
            >
              <title>{label()}</title>
              <path d={diamond} fill="#978a78" transform="translate(0 5)" stroke="#776f62" stroke-width="7" />
              <path d={diamond} fill={plot() ? "#dbbe91" : "#e6c688"} stroke="#fff1cd" stroke-width="6" />
              <Show when={props.isOpen(i)} fallback={<Park tree={tree} index={i} />}>
                <Show
                  when={plot()}
                  keyed
                  fallback={
                    <>
                      <path
                        d="M0-36L72 0 0 36-72 0Z"
                        fill="none"
                        stroke="#a77740"
                        stroke-width="2"
                        stroke-dasharray="6 5"
                      />
                      <g class="plus">
                        <circle r="19" fill="#253b42" />
                        <path d="M-9 0H9M0-9V9" stroke="#ffdc8d" stroke-width="4" stroke-linecap="round" />
                      </g>
                      <Show when={props.preview}>
                        <g class="preview">
                          <Workshop kind={props.preview!} level={1} active={false} />
                        </g>
                      </Show>
                    </>
                  }
                >
                  {(p) => (
                    <g class="construction">
                      <Workshop kind={p.kind} level={p.level} active={props.status(i) === "running"} />
                    </g>
                  )}
                </Show>
              </Show>
              <path class="lot-outline" d={diamond} fill="transparent" stroke-width="5" />
            </g>
          );
        }}
      </For>
      <g pointer-events="none" aria-hidden="true">
        <For each={lots}>
          {(i) => (
            <Show when={props.plots[i]} keyed>
              {(p) => (
                <g transform={at(i % 4, Math.floor(i / 4)) + " translate(0 25)"}>
                  <rect x="-22" y="-10" width="44" height="20" rx="8" fill="#142731" />
                  <circle
                    cx="-11"
                    r="4"
                    fill={p.paused ? "#a0acaf" : props.status(i) === "running" ? "#83e3ab" : "#ffad53"}
                  />
                  <text x="5" y="5" fill="white" text-anchor="middle" font-size="14" font-weight="bold">
                    {p.level}
                  </text>
                </g>
              )}
            </Show>
          )}
        </For>
      </g>
    </svg>
  );
}
