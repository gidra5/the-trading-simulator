import { For, Show, createMemo, Switch, Match } from "solid-js";
import type { Borough } from "../economy/metropolis";
import { side, adjoining, type Terrain } from "../economy/terrain";
import { BoroughBlock, BoroughFront } from "./BoroughScenery";
import { CityTree, Fountain } from "./CivicBuildings";
import { positions } from "./mapCamera";
import { CityLandmark } from "./CityLandmark";
import { Workshop } from "./Workshop";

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
                  <path
                    d="M5 0H35"
                    stroke={(floor + props.style) % 3 === 1 ? "var(--glass,#223a4b)" : "#223a4b"}
                    stroke-width="9"
                    stroke-dasharray="6 4"
                  />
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

function Waterfront(props: { deliveries: number; bridge: boolean }) {
  return (
    <>
      <g transform="translate(125 342)">
        <path d="M-2800-1400L2800 1400" stroke="#886143" stroke-width="13" />
        <path d="M-2800-1407L2800 1393" stroke="#fdd395" stroke-width="8" stroke-dasharray="30 2" />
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

const green = ["#87b469", "#92b965", "#98bf69", "#9ebf6e", "#a1c171"];
const timber = ["#77a65e", "#82ad59", "#8ab461", "#7aa859", "#85ad57"];
const soil = ["#cfa357", "#d7ac65", "#d8a85a", "#dba957", "#d7ae5e"];
const stone = ["#a8a980", "#9fa884", "#a6ac89", "#aeb18d", "#b8b695"];
const colors: Record<Terrain, readonly string[]> = {
  grass: green,
  grove: timber,
  loam: soil,
  ore: stone,
  water: ["#379eb1"],
  ridge: ["#829479"],
  station: ["#aaa185"],
  landmark: ["#d3bd8f"],
};
const outline = "M-100 0L0-50 100 0 0 50Z";
const block = (i: number) => {
  const { left, top } = positions[i];
  return `M${left - 100} ${top}l100-50 100 50-100 50Z`;
};

// One path per color instead of hundreds of individually painted polygons.
export function drawSurvey(land: Terrain[], seed: number) {
  const groups = new Map<string, string>();
  let shore = "";
  let outflow = "";
  for (const { i, left, top, x, y } of positions) {
    const kind = land[i],
      swatches = colors[kind];
    const tone = swatches[(seed + Math.floor(x / 2) * 17 + Math.floor(y / 3) * 31 + x * y) % swatches.length];
    groups.set(tone, (groups.get(tone) ?? "") + block(i));
    if (kind !== "water") continue;
    // Keep the channel running beyond the two edges of the survey.
    if (x === 0 || x === side - 1) {
      const sign = x === 0 ? -1 : 1;
      outflow += `M${left + 100 * sign} ${top}l${sign * 3400} ${sign * 1700} ${-100 * sign} ${50 * sign} ${-3400 * sign} ${-1700 * sign}Z`;
    }
    for (const j of adjoining(i)) {
      if (land[j] === "water") continue;
      const dx = (positions[j].left - left) / 2,
        dy = (positions[j].top - top) / 2;
      shore += `M${left + dx * 2} ${top}l${-dx * 2} ${dy * 2}`;
    }
  }
  return { paths: Array.from(groups), shore, water: groups.get(colors.water[0]), outflow };
}

function Fir() {
  return (
    <g>
      <ellipse rx="23" ry="9" cx="8" fill="#325130" opacity=".3" />
      <path d="M-3 0V-18H3V0" fill="#815639" />
      <path d="M-22-12L0-57 22-12 0-5Z" fill="#205948" />
      <path d="M-22-12L0-57V-5Z" fill="#4a8c51" />
      <path d="M-17-30L0-69 17-30 0-21Z" fill="#326e51" />
      <path d="M-17-30L0-69V-21Z" fill="#6ba353" />
      <path d="M-11-46L0-77 11-46 0-42Z" fill="var(--pine, #8fbb5a)" />
    </g>
  );
}
function Quartz(props: { ridge: boolean }) {
  return (
    <g transform={props.ridge ? "scale(1.7 2.4)" : "scale(1)"}>
      <path d="M-54-4L-30-18 17-23 56-4 21 21-24 19Z" fill="#495349" opacity=".5" />
      <path d="M-46 0L-29-24-11-32 19-25 43-3 12 16-22 12Z" fill="#696c6d" />
      <path d="M-46 0L-29-24-11-32 0-17-22 12Z" fill="#aaa59c" />
      <path d="M-29-24L-11-32 19-25 0-17Z" fill="#dfd0b1" />
      <path d="M0-17L19-25 22-4 12 16-5 12Z" fill="#898487" />
      <path d="M-47 13L-33-4-10-7 11 8-2 23-25 25Z" fill="#555e62" />
      <path d="M-47 13L-33-4-10-7-8 8-25 25Z" fill="#8a8982" />
      <path d="M-33-4L-10-7 11 8-8 8Z" fill="#c6bdab" />
      <Show when={!props.ridge}>
        <path
          d="M-30-16L-19-23-8-17-20-10ZM-12-10L-6-4 0-9-5-14ZM23-7L32-10 38-3 29 1Z"
          fill="#ef8341"
          stroke="#faae60"
          stroke-width="2"
        />
      </Show>
    </g>
  );
}
const fringe = Array.from({ length: side * 2 }, (_, i) => i);
export function Landscape(props: {
  id: string;
  borough: Borough;
  land: Terrain[];
  survey: ReturnType<typeof drawSurvey>;
  deliveries: number;
  bridge: boolean;
}) {
  const tree = "#tree" + props.id;
  const waterway = createMemo(() => positions.filter((p) => p.x === 10 && props.land[p.i] === "water"));
  const docks = () => waterway()[0];
  return (
    <>
      <defs>
        <g class="canopy" id={"tree" + props.id}>
          <CityTree />
        </g>
        <g id={"fir" + props.id}>
          <Fir />
        </g>
        <g id={"ore" + props.id}>
          <Quartz ridge={false} />
        </g>
        <g id={"ridge" + props.id}>
          <Quartz ridge={true} />
        </g>
        <g id={"loam" + props.id}>
          <path d="M-69 0L-12-29 47 0-10 29Z" fill="#bd8345" />
          <path d="M-57 0l44-22M-45 6l44-22M-33 12l44-22M-21 18l44-22M-9 24l44-22" stroke="#f1ca73" stroke-width="5" />
          <path d="M34 14v-12m0 7l12-10m-12 7l-6-9M48 9V-5m0 6l8-5" stroke="#77873e" stroke-width="3" />
        </g>
        <For each={[0, 1, 2, 3]}>
          {(n) => (
            <g id={"grove" + props.id + n}>
              <use href={tree} transform={`translate(-41 1) scale(${0.8 + n * 0.13})`} />
              <use href={"#fir" + props.id} x={-10 + n * 4} y="-12" />
              <use href={n % 2 ? tree : "#fir" + props.id} transform="translate(36 8) scale(.91)" />
              <use href={tree} transform="translate(-8 25) scale(.76)" />
              <path d="M-60 12l6-3 7 3m51 16l8-4 9 4" stroke="#c2db7e" stroke-width="3" fill="none" />
            </g>
          )}
        </For>
        <For each={[0, 1, 2, 3]}>
          {(n) => (
            <g id={"skyline" + props.id + n}>
              <Show
                when={props.borough === "riverside"}
                fallback={<BoroughBlock borough={props.borough} tree={tree} variant={n} />}
              >
                <Tower x={-37} y={-5} h={50 + n * 19} style={n} />
                <Tower x={31} y={1} h={95 - n * 12} style={(n + 3) % 5} />
              </Show>
            </g>
          )}
        </For>
        <pattern id={"suburb" + props.id} patternUnits="userSpaceOnUse" width="400" height="200">
          <path d="M0 0H400V200H0Z" fill="#708e78" />
          <path d="M0 0L400 200M0 200L400 0" stroke="#517168" stroke-width="28" fill="none" />
          <path d="M0 0L400 200M0 200L400 0" stroke="#f3edc7" stroke-width="2" opacity=".5" stroke-dasharray="12 11" />
          <use href={tree} x="97" y="130" />
          <use href={tree} x="131" y="117" />
          <use href={"#fir" + props.id} x="285" y="116" />
        </pattern>
        <pattern id={"town" + props.id} patternUnits="userSpaceOnUse" width="800" height="400">
          <path d="M0 0H800V400H0Z" fill={`url(#suburb${props.id})`} />
          <For
            each={[
              [190, 137, 0],
              [280, 175, 2],
              [509, 115, 3],
              [177, 343, 1],
              [677, 317, 0],
            ]}
          >
            {([x, y, n]) => <use href={"#skyline" + props.id + n} transform={`translate(${x} ${y}) scale(.78)`} />}
          </For>
          <path d="M0 0H800V400H0Z" fill="#20435750" />
        </pattern>
        <pattern width="196" height="88" id={"ripples" + props.id} patternUnits="userSpaceOnUse">
          <path
            d="M8 11h34m8 0h8M140 47h28m7 0h8M31 64h12"
            stroke="#aceaeb"
            stroke-width="3"
            opacity=".65"
            stroke-linecap="round"
          />
          <path
            d="M34 32h47M137 14h23M89 81h47"
            stroke="#227f99"
            opacity=".48"
            stroke-width="4"
            stroke-linecap="round"
          />
        </pattern>
        <pattern id={"meadow" + props.id} width="363" height="244" patternUnits="userSpaceOnUse">
          <path
            d="M22 51l37-19 33 16-12 2-23-10-23 12ZM151 101l52-26 44 24-37-15-42 21ZM280 165l48-22 25 14-24-4-23 13Z"
            fill="#ecf29c"
            opacity=".26"
          />
          <path
            d="M50 72l1-7m1 4 5-7m4 8 2-4M257 13l-2-7m7 6 3-8M138 179l-5-8m9 8 1-13m4 12 5-9M339 86l-2-9m6 11 5-11"
            stroke="#4d8744"
            stroke-width="2.7"
            opacity=".72"
          />
          <path
            d="M64 182l15-6m140 16 15 7m7-27 21 9M91 13l14 7"
            stroke="#4a7b3a"
            stroke-width="4"
            stroke-linecap="round"
            opacity=".27"
          />
          <path
            d="M119 170h4m-9 7h3m8-16h4m177-90h3m6-4h3m-17 1h2"
            stroke="#ffed96"
            stroke-width="4.3"
            stroke-linecap="round"
          />
        </pattern>
      </defs>
      <path d="M-7500-5000H7500V5000H-7500Z" fill={`url(#town${props.id})`} />
      <Show
        when={props.borough === "riverside"}
        fallback={
          <g transform="translate(-408 731)">
            <BoroughFront borough={props.borough} tree={tree} />
          </g>
        }
      >
        <path d="M-7000-2300L7000 4700V5000H-7000Z" fill="#309aae" />
        <path d="M-7000-2300L7000 4700V5000H-7000Z" fill={`url(#ripples${props.id})`} />
        <g transform="translate(-490 675)">
          <Waterfront deliveries={props.deliveries} bridge={props.bridge} />
        </g>
      </Show>
      <For each={fringe}>
        {(i) => {
          const a = i % side,
            sign = i < side ? 1 : -1;
          return (
            <g transform={`translate(${(a + 1) * 100 * sign} ${a * 50 - 1200})`}>
              <path d={outline} fill="#bcb197" stroke="#f0ddba" stroke-width="5" />
              <use href={"#skyline" + props.id + ((i * 3 + Math.floor(i / 4)) % 4)} />
            </g>
          );
        }}
      </For>
      <path d={props.survey.outflow} fill="#36899d" stroke="#36899d" stroke-width="2" />
      <path d={props.survey.outflow} fill={`url(#ripples${props.id})`} />
      <path d="M0-1200L2400 0 0 1200-2400 0Z" fill="#98b66e" stroke="#324b45" stroke-width="20" />
      <For each={props.survey.paths}>{([fill, d]) => <path d={d} fill={fill} stroke={fill} stroke-width="1.1" />}</For>
      <path d="M0-1200L2400 0 0 1200-2400 0Z" class="seasonal-ground" fill="transparent" />
      <path d="M0-1200L2400 0 0 1200-2400 0Z" fill={`url(#meadow${props.id})`} />
      <path d={props.survey.water} fill="#369fb3" />
      <path d={props.survey.water} fill={`url(#ripples${props.id})`} />
      <g fill="none" stroke-linecap="round">
        <path d={props.survey.shore} stroke="#3b775d" stroke-width="18" />
        <path d={props.survey.shore} stroke="#e5c27b" stroke-width="12" />
        <path d={props.survey.shore} stroke="#ecdeaa" stroke-width="5" />
        <path
          d={props.survey.shore}
          stroke="#bcebd2"
          stroke-width="3"
          stroke-dasharray="27 9"
          transform="translate(0 6)"
        />
      </g>
      <Show when={docks()}>
        {(dock) => (
          <g transform={dock().at}>
            <g transform={`translate(${-100 * (waterway().length - 1)} ${50 * (waterway().length - 1)})`}>
              <g class="barge">
                <path d="M-52-18L26 21 51 18 42 5-18-26Z" fill="#99442d" stroke="#633733" stroke-width="4" />
                <path d="M-52-26L26 13 51 10 42-3-18-34Z" fill="#ecc476" />
                <path d="M-40-26v-21l25-13 25 12v23l-25 12Z" fill="#fcf1c8" />
                <path d="M-40-47l25-13 25 12-25 13Z" fill="#df5837" />
                <path d="M-36-40l20 10 22-11" stroke="#23404c" stroke-dasharray="6 3" stroke-width="7" fill="none" />
                <path d="M-18-52v-17" stroke="#303b48" stroke-width="9" />
                <path
                  d="M-56-20l-43-21m114 67 21 10m-90-33-36-18"
                  stroke="#adf1eb"
                  stroke-width="4"
                  stroke-linecap="round"
                />
              </g>
            </g>
            <Show when={props.bridge}>
              <g transform={`translate(330 85) scale(${(waterway().length + 1) * 0.39})`}>
                <path d="M0 0l-254 127" stroke="#3c4656" stroke-width="42" />
                <path d="M0 0l-254 127" stroke="#ffdf95" stroke-width="3" stroke-dasharray="12 10" />
                <path d="M-55 43V-59M-185 109V6M-209 96V-7M-79 32V-72" stroke="#aa4634" stroke-width="9" />
                <path
                  d="M0 0Q-34 2-55-59Q-81 31-185 6Q-206 104-254 127M-55-59L-79-72M-185 6L-209-7"
                  stroke="#f58349"
                  stroke-width="5"
                  fill="none"
                />
              </g>
            </Show>
          </g>
        )}
      </Show>
    </>
  );
}

export function Scenery(props: {
  id: string;
  terrain: Terrain;
  variant: number;
  borough: Borough;
  stage: number;
  metro: boolean;
  hospital: boolean;
}) {
  const tree = "#tree" + props.id;
  return (
    <Switch>
      <Match when={props.terrain === "station"}>
        <path d={outline} fill="#d2bb92" stroke="#f7e3bb" stroke-width="5" />
        <use href={"#skyline" + props.id + 1} transform="translate(-12 -22) scale(.62)" />
        <g transform="translate(18 8) scale(.73)">
          <Workshop kind="depot" level={1} active={true} />
        </g>
        <path d="M-51 8v-52M-63-41h30" fill="none" stroke="#344754" stroke-width="5" />
        <circle
          cx="-50"
          cy="-34"
          r="13"
          fill={props.metro ? "#315aaf" : "#294052"}
          stroke="#ffe485"
          stroke-width="3.5"
        />
        <path d="M-55-37h10v7h-10ZM-56-28l2-2m10 2-2-2" stroke="#fff4d5" stroke-width="2.3" fill="none" />
      </Match>
      <Match when={props.terrain === "landmark"}>
        <path d={outline} fill="#e2c99e" stroke="#ffedc5" stroke-width="6" />
        <Show
          when={props.stage}
          fallback={
            <>
              <use href={"#skyline" + props.id + 2} transform="translate(1 -14) scale(.79)" />
              <use href={tree} x="-48" y="12" />
              <g transform="translate(8 19) scale(.75)">
                <Fountain />
              </g>
            </>
          }
        >
          <CityLandmark borough={props.borough} stage={props.stage} />
        </Show>
        <Show when={props.hospital}>
          <path d="M-56 12v-27m-13 14h26" stroke="#fff5df" stroke-width="13" />
          <path d="M-56 12v-27m-13 14h26" stroke="#2b8a69" stroke-width="7" />
        </Show>
      </Match>
      <Match when={props.terrain === "grass"}>
        <Show when={props.variant % 8 === 0}>
          <use href={tree} transform={`translate(${(props.variant % 3) * 24 - 24} 12) scale(.62)`} />
        </Show>
      </Match>
      <Match when={props.terrain === "ore"}>
        <use
          href={"#ore" + props.id}
          transform={`translate(${(props.variant % 3) * 13 - 13} ${props.variant % 7}) scale(${0.7 + (props.variant % 5) * 0.1})`}
        />
        <Show when={props.variant % 3 !== 0}>
          <use href={"#ore" + props.id} transform={`translate(${props.variant % 2 ? 34 : -32} -13) scale(.53)`} />
        </Show>
      </Match>
      <Match when={props.terrain !== "water"}>
        <use
          href={"#" + props.terrain + props.id + (props.terrain === "grove" ? props.variant % 4 : "")}
          transform={props.variant % 2 ? "scale(-1 1)" : undefined}
        />
      </Match>
    </Switch>
  );
}

export function RailLine() {
  return (
    <g transform="translate(550 212)">
      <path d="M-45 33L1390-683" stroke="#432e2b" stroke-width="39" />
      <path d="M-45 29L1390-687" stroke="#504c46" stroke-width="39" />
      <path d="M-45 21L1390-695" stroke="#463e3b" stroke-width="39" />
      <path d="M-45 21L1390-695" stroke="#c4864c" stroke-dasharray="5 6" stroke-width="34" />
      <path d="M-45 11L1390-705M-45 31L1390-685" stroke="#ffe0a6" stroke-width="3" />
      <g class="rail">
        <For each={[0, 1, 2, 3]}>
          {(i) => (
            <g transform={`translate(${i * 91} ${i * -45.5})`}>
              <path d="M-40 8v-24L22-47 44-36v24L-18 19Z" fill={i === 0 ? "#f1ab34" : "#b44b32"} />
              <path d="M-40-16L22-47 44-36-18-5Z" fill={i === 0 ? "#ffdc84" : "#f8814f"} />
              <path d="M-18-5L44-36v24L-18 19Z" fill="#261d24" opacity=".23" />
              <path d="M-13 4l51-26" stroke="#273848" stroke-width="12" stroke-dasharray="8 3" />
              <Show when={!i}>
                <path d="M-36-8l15 7" stroke="#234152" stroke-width="8" />
                <path d="M-36 3l15 7" stroke="#fffdca" stroke-width="4" stroke-dasharray="4 7" />
              </Show>
            </g>
          )}
        </For>
      </g>
    </g>
  );
}
