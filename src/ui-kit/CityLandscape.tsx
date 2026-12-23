import { For, Show, createMemo, Switch, Match } from "solid-js";
import type { Borough } from "../economy/metropolis";
import { side, type Terrain } from "../economy/terrain";
import { BoroughBlock, BoroughFront } from "./BoroughScenery";
import { CityTree, Fountain } from "./CivicBuildings";
import { positions } from "./mapCamera";
import { CityLandmark } from "./CityLandmark";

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

const green = ["#96b968", "#99bb69", "#9cbd6c", "#9ebe6e", "#a1c071"];
const timber = ["#77a65e", "#82ad59", "#8ab461", "#7aa859", "#85ad57"];
const soil = ["#c7ab61", "#cdb16a", "#d2ae66", "#d6b36b", "#d2b368"];
const stone = ["#a4ac7a", "#a2af80", "#a9b083", "#aab080", "#adb588"];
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

// Each column has a contiguous run of river tiles. Round only the bends so
// the channel still follows the lots and every water tile has a wet center.
function bank(rows: number[], direction: 1 | -1) {
  const point = (x: number, y: number) => `${x - y} ${(x + y) / 2 - side * 50}`;
  if (direction === -1) rows.reverse();
  const first = direction === 1 ? 0 : side * 100;
  let path = point(first - direction * 3600, rows[0]);
  for (let i = 1; i < side; i++) {
    if (rows[i] === rows[i - 1]) continue;
    const x = first + i * direction * 100;
    const a = rows[i - 1],
      b = rows[i];
    const radius = Math.sign(b - a) * 38;
    path += `L${point(x - 38 * direction, a)}Q${point(x, a)} ${point(x, a + radius)}`;
    path += `L${point(x, b - radius)}Q${point(x, b)} ${point(x + 38 * direction, b)}`;
  }
  return path + "L" + point(first + direction * (side * 100 + 3600), rows[side - 1]);
}

export function drawSurvey(land: Terrain[], seed: number) {
  const groups = new Map<string, string>();
  const near: number[] = [];
  const far: number[] = [];
  for (const { i, x, y } of positions) {
    const kind = land[i],
      swatches = colors[kind];
    const tone = swatches[(seed + Math.floor(x / 2) * 17 + Math.floor(y / 3) * 31 + x * y) % swatches.length];
    groups.set(tone, (groups.get(tone) ?? "") + block(i));
    if (kind !== "water") continue;
    near[x] ??= y * 100;
    far[x] = (y + 1) * 100;
  }
  const a = bank(near, 1),
    b = bank(far, -1);
  return { paths: Array.from(groups), shore: `M${a}M${b}`, water: `M${a}L${b}Z` };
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
// A belt of buildings follows the same projection as the lots. The outside
// blocks stop at the two banks so no tower gets sliced in half by the river.
function cityBlocks(land: Terrain[]) {
  const blocks = [];
  for (let y = -8; y < side; y++) {
    for (let x = -8; x < side + 8; x++) {
      if (x === -1 || x === 0 || (x > 0 && x <= side && y >= 0)) continue;
      const column = x < 0 ? 0 : side - 1;
      if (land[column + y * side] === "water" || land[column + (y - 1) * side] === "water") continue;
      const edge = (x === -2 && y >= 0) || (y === -1 && x >= 0 && x < side);
      const n = Math.abs(x * 31 + y * 17 + x * y * 7);
      if (!edge && (n % 4 === 1 || x % 4 === 0 || y % 4 === 0)) continue;
      const left = (x - y) * 100;
      const top = (x + y - side + 1) * 50;
      const scale = edge ? 0.9 : 0.65 + (n % 5) * 0.06;
      blocks.push({ at: `translate(${left} ${top}) scale(${scale})`, left, top, variant: (n + Math.floor(n / 7)) % 4 });
    }
  }
  return blocks.sort((a, b) => a.top - b.top);
}

export function Landscape(props: {
  id: string;
  inView: (left: number, top: number, height: number) => boolean;
  borough: Borough;
  land: Terrain[];
  survey: ReturnType<typeof drawSurvey>;
  deliveries: number;
  bridge: boolean;
}) {
  const tree = "#tree" + props.id;
  const blocks = createMemo(() => cityBlocks(props.land));
  const skyline = createMemo(() => blocks().filter(({ left, top }) => props.inView(left, top, 230)));
  const channel = (x: number) => positions.filter((p) => p.x === x && props.land[p.i] === "water");
  const waterway = createMemo(() => channel(10));
  const docks = () => waterway()[0];
  const bridge = createMemo(() => channel(13));
  const ferryLandings = createMemo(() =>
    [4, 16].flatMap((x) => {
      const water = channel(x);
      return [water[0].at + " translate(50 -25)", water.at(-1)!.at + " translate(-50 25) scale(-1 -1)"];
    }),
  );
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
          <path d="M-79 0L-7-36 56-5-16 31Z" fill="#98613e" />
          <path d="M-79-3L-7-39 56-8-16 28Z" fill="#b78143" />
          <path d="M-71-3l62-31M-59 3l62-31M-47 9l62-31M-35 15l62-31M-23 21l62-31" stroke="#ddae57" stroke-width="4" />
          <path
            d="M-71-5l62-31M-59 1l62-31M-47 7l62-31M-35 13l62-31M-23 19l62-31"
            stroke="#ffda79"
            stroke-width="2.5"
          />
          <path d="M12 25L67-3M19 27V14M43 15V2M62 5V-8" stroke="#84582e" stroke-width="3" fill="none" />
          <path d="M12 23L67-5" stroke="#ffe0a2" stroke-width="1.8" />
          <path d="M28 22v-12m0 7l8-10m-8 7l-6-9M52 11V-3m0 6l8-5" stroke="#6b8844" stroke-width="3" />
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
              <path d="M-90 0L0-45 90 0 0 45Z" fill="#b9ac8d" stroke="#d4c7a2" stroke-width="4" />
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
        <pattern
          id={"town" + props.id}
          patternUnits="userSpaceOnUse"
          width="800"
          height="400"
          patternTransform="translate(0 50)"
        >
          <path d="M0 0H800V400H0Z" fill="#739275" />
          <path d="M0 0L800 400M0 400L800 0" stroke="#adad89" stroke-width="46" fill="none" />
          <path d="M0 0L800 400M0 400L800 0" stroke="#465b64" stroke-width="33" fill="none" />
          <path d="M0 0L800 400M0 400L800 0" stroke="#f3edc7" stroke-width="2" opacity=".5" stroke-dasharray="12 11" />
          <use href={tree} x="97" y="130" />
          <use href={tree} x="131" y="117" />
          <use href={"#fir" + props.id} x="285" y="116" />
          <use href={tree} x="442" y="314" />
          <use href={"#fir" + props.id} x="479" y="326" />
          <use href={tree} x="538" y="213" />
          <use href={tree} x="486" y="232" />
          <use href={tree} x="725" y="178" />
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
            d="M19 42l22-11 38 1-30 6-14 8ZM187 100l21-10 24 11-27-6ZM280 165l48-22-9 9-24 13Z"
            fill="#eef59f"
            opacity=".23"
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
      <For each={skyline()}>{({ at, variant }) => <use href={"#skyline" + props.id + variant} transform={at} />}</For>
      <path d="M-7500-5000H7500V5000H-7500Z" fill="#1e3f505c" />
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
        <g transform="translate(-780 552)">
          <Waterfront deliveries={props.deliveries} bridge={props.bridge} />
        </g>
      </Show>
      <path d="M0-1200L2400 0 0 1200-2400 0Z" fill="#98b66e" stroke="#554938" stroke-width="25" />
      <path d="M0-1200L2400 0 0 1200-2400 0Z" stroke="#f6d590" stroke-width="15" fill="none" />
      <For each={props.survey.paths}>
        {([fill, d]) => fill !== colors.water[0] && <path d={d} fill={fill} stroke={fill} stroke-width="1.3" />}
      </For>
      <path d="M0-1200L2400 0 0 1200-2400 0Z" class="seasonal-ground" fill="transparent" />
      <path d="M0-1200L2400 0 0 1200-2400 0Z" fill={`url(#meadow${props.id})`} />
      <path d={props.survey.water} fill="#2b94a9" />
      <path d={props.survey.shore} stroke="#51bbbe" fill="none" stroke-width="43" opacity=".55" />
      <path d={props.survey.shore} stroke="#77d1c5" fill="none" stroke-width="27" />
      <path d={props.survey.water} fill={`url(#ripples${props.id})`} />
      <g fill="none" stroke-linecap="round">
        <path d={props.survey.shore} stroke="#647a48" stroke-width="19" />
        <path d={props.survey.shore} stroke="#bd8653" stroke-width="14" />
        <path d={props.survey.shore} stroke="#ecd191" stroke-width="10" transform="translate(0 -3)" />
        <path d={props.survey.shore} stroke="#fff0b0" stroke-width="3" transform="translate(0 -6)" />
      </g>
      <Show when={props.bridge}>
        <g transform={`${bridge()[0].at} translate(54 -27) scale(${(bridge().length * 100 + 8) / 254})`}>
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
      <RailLine />
      <For each={ferryLandings()}>
        {(at) => (
          <g transform={at}>
            <path d="M-21-9L-61 11-27 28 13 8Z" fill="#79533c" />
            <path d="M-21-12L-61 8-27 25 13 5Z" fill="#d19754" stroke="#fdd592" stroke-width="2" />
            <path d="M-26-8L-55 7M-19-4L-48 11M-12 0L-41 15M-5 4L-34 19" stroke="#895637" stroke-width="1.8" />
            <path d="M-53 4l21 11M-31-7l21 11" stroke="#544337" stroke-width="4" stroke-dasharray="4 15" />
          </g>
        )}
      </For>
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
        <path d={outline} fill="#cab893" stroke="#ffedc5" stroke-width="4" />
        <path d="M-76 6L-7-29 81 0 18 32Z" fill="#866d55" opacity=".43" />
        <path d="M-64-6V-42L-2-73 63-41V-5L2 26Z" fill="#e6ab62" />
        <path d="M2 26V-10L63-41V-5Z" fill="#99503c" />
        <path d="M-64-42L-2-73 63-41 2-10Z" fill="#467878" stroke="#ffdf94" stroke-width="3" />
        <path d="M-51-43L-2-67 51-41 2-17Z" fill="#294957" />
        <path d="M-38-44L5-23M-23-51L20-30M-8-58L35-37" stroke="#719498" stroke-width="10" />
        <path d="M-59-22L-4 5M8 5L59-21" stroke="var(--glass,#283f4d)" stroke-width="26" stroke-dasharray="9 5" />
        <path d="M-65-22L2 11 64-20M-65-39L2-6 64-37" stroke="#ffe2a6" stroke-width="3" fill="none" />
        <path d="M-42 5v-61L-20-45V16Z" fill="#f3cf86" />
        <path d="M-20 16V-45L0-55V6Z" fill="#a96c45" />
        <path d="M-46-56L-22-97 4-55-20-43Z" fill="#27616b" />
        <path d="M-46-56L-22-97-20-43Z" fill="#4a9090" />
        <path d="M-22-91V-107M-46-56L-20-43 4-55" stroke="#ffda91" stroke-width="3.5" fill="none" />
        <g transform="matrix(1 .5 0 1 -31 -35)">
          <circle r="8" fill="#fff3bf" stroke="#343e4a" stroke-width="2" />
          <path d="M0-5V0L5 2" stroke="#343e4a" stroke-width="1.8" fill="none" />
        </g>
        <path d="M-38 7V-7Q-38-21-26-10V13Z" fill="#284a57" />
        <path d="M-14 13V-5L-5-10V8Z" fill="#30495c" />
        <path d="M-43 8L-26 17-35 22-52 13Z" fill="#f4d69e" />
        <g transform="translate(-12 14) scale(.82)">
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
        </g>
      </Match>
      <Match when={props.terrain === "landmark"}>
        <path d={outline} fill="#e2c99e" stroke="#ffedc5" stroke-width="6" />
        <Show
          when={props.stage}
          fallback={
            <>
              <path d="M-83 0L0-41 83 0 0 41Z" fill="#a5ab63" />
              <path d="M-68-2L7 35M-20 27L55-11" stroke="#eed599" stroke-width="12" />
              <g transform="translate(1 -13) scale(.84)">
                <Tower x={0} y={0} h={78} style={3} />
              </g>
              <use href={tree} x="47" y="5" />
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
        <use href={tree} transform={`translate(${(props.variant % 3) * 24 - 24} 12) scale(.62)`} />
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
      <Match when={props.terrain === "ridge"}>
        <use
          href={"#ridge" + props.id}
          transform={`translate(0 ${(props.variant % 11) - 6}) scale(${0.82 + (props.variant % 5) * 0.05} ${0.64 + (props.variant % 7) * 0.09})`}
        />
        <Show when={props.variant % 3 === 0}>
          <use href={"#fir" + props.id} transform="translate(43 20) scale(.73)" />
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

// The intercity train runs on the embankment outside the surveyed lots.
function RailLine() {
  return (
    <g transform="translate(-2450 -4)">
      <path d="M-3200 1608L5600-2792" stroke="#432e2b" stroke-width="39" />
      <path d="M-3200 1600L5600-2800" stroke="#504c46" stroke-width="39" />
      <path d="M-3200 1600L5600-2800" stroke="#bb8858" stroke-dasharray="5 6" stroke-width="34" />
      <path d="M-3200 1590L5600-2810M-3200 1610L5600-2790" stroke="#ffe0a6" stroke-width="3" />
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
