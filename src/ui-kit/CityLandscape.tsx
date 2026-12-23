import { For, Show, createMemo, Switch, Match } from "solid-js";
import { boroughOf, type Borough } from "../economy/metropolis";
import type { Terrain } from "../economy/terrain";
import { worldId, worldPosition } from "../economy/world";
import { BoroughBlock } from "./BoroughScenery";
import { CityTree, Fountain } from "./CivicBuildings";
import { terrainArt } from "./terrainArt";
import type { createMapCamera } from "./mapCamera";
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

const green = ["#9abb69", "#9fbe6e", "#a3c16c", "#9fbe6e", "#a5c36f"];
const timber = ["#84ad5d", "#8fb65e", "#91b762", "#87b061", "#89af60"];
const soil = ["#baba67", "#bdbc66", "#b2b866", "#c2be68", "#b9c066"];
const stone = ["#98ac78", "#9dae79", "#a7b27c", "#99a978", "#9eaf7a"];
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
type View = ReturnType<typeof createMapCamera>;
type Point = { left: number; top: number };

// Trace the outside edges once, including separate lakes and islands. The
// viewport has a margin of dry or wet cells beyond every screen edge.
function waterContours(water: Point[]) {
  const key = ({ left, top }: Point) => left + "," + top;
  const wet = new Set(water.map(key));
  const edges = new Map<string, Point[]>();
  for (const { left, top } of water) {
    const corners = [
      { left: left - 100, top },
      { left, top: top - 50 },
      { left: left + 100, top },
      { left, top: top + 50 },
    ];
    for (let i = 0; i < 4; i++) {
      const a = corners[i],
        b = corners[(i + 1) % 4];
      if (wet.has(key({ left: a.left + b.left - left, top: a.top + b.top - top }))) continue;
      const out = edges.get(key(a)) ?? [];
      out.push(b);
      edges.set(key(a), out);
    }
  }
  let d = "";
  const near = (a: Point, b: Point) => `${a.left + (b.left - a.left) * 0.35} ${a.top + (b.top - a.top) * 0.35}`;
  while (edges.size) {
    const start = edges.keys().next().value!;
    let cursor = start;
    const ring: Point[] = [];
    do {
      const out = edges.get(cursor)!;
      const to = out.pop()!;
      if (!out.length) edges.delete(cursor);
      cursor = key(to);
      ring.push(to);
    } while (cursor !== start);
    let command = "M";
    for (let j = 0; j < ring.length; j++) {
      const a = ring[(j + ring.length - 1) % ring.length],
        b = ring[j],
        c = ring[(j + 1) % ring.length];
      if (a.left + c.left === 2 * b.left && a.top + c.top === 2 * b.top) continue;
      d += `${command}${near(b, a)}Q${b.left} ${b.top} ${near(b, c)}`;
      command = "L";
    }
    d += "Z";
  }
  return d;
}

export function drawSurvey(camera: View, terrain: (i: number) => Terrain, seed: number, open: readonly Borough[]) {
  const groups = new Map<string, string>();
  const water: Point[] = [];
  let locked = "";
  let ground = "";
  let grass = "",
    flowers = "",
    glints = "",
    shade = "",
    waves = "",
    ripples = "",
    reeds = "",
    tips = "";
  for (const i of camera.visible()) {
    const { left, top } = camera.position(i);
    const { x, y } = worldPosition(i);
    const d = `M${left - 100} ${top}l100-50 100 50-100 50Z`;
    ground += d;
    if (!open.includes(boroughOf(i))) locked += d;
    const kind = terrain(i);
    const hash = Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca77) ^ Math.imul(seed, 0xc2b2ae3d);
    const bits = (hash ^ (hash >>> 16)) >>> 0;
    const dx = ((bits >>> 6) % 91) - 45;
    const dy = ((bits >>> 17) % 35) - 17;
    const start = `M${left + dx} ${top + dy}`;
    if (kind === "water") {
      water.push({ left, top });
      if ((bits & 7) < 5) waves += `M${left + dx * 0.5 - 10} ${top + dy}h${9 + (bits % 22)}m9 0h5`;
      if (bits % 5 !== 0) ripples += `M${left - dx * 0.5 - 16} ${top - dy}h${10 + (bits % 35)}`;
      // Anchor reed beds in the shallows on a real bank, clear of the
      // center of the water tile so boats have room to pass.
      if (bits % 3 === 0) {
        const a = bits & 1 ? 1 : -1,
          b = bits & 2 ? 1 : -1;
        const j = worldId(x + (a + b) / 2, y + (b - a) / 2);
        if (j !== -1 && terrain(j) !== "water") {
          const root = `M${left + a * 32} ${top + b * 16}`;
          reeds += root + "l-9-18 9 10 1-19 4 22 9-11-8 18Zm-16 0-5-13 6 6 5-10-3 17Z";
          tips += root + "m1-24v-6m-11 13-2-5m6 22h12m-27 4h6";
        }
      }
      continue;
    }
    if (kind === "grass" || kind === "loam" || kind === "grove") {
      if (bits % 4 === 0) glints += start + "l17-9 29 1-20 4-13 7Z";
      if (bits % 3 === 0) shade += `M${left - dx} ${top - dy}l14-6m10 3 6-2`;
      if ((bits & 7) < 4) grass += start + (bits % 2 ? "l-4-10m7 10 3-13m2 14 6-7" : "l2-7m4 10 6-9");
      if (bits % 11 === 0) flowers += start + "m-13-3h4m-10 5h3m8-13h4";
    }
    const tones = colors[kind];
    const color = tones[Math.abs(seed + Math.floor(x / 2) * 17 + Math.floor(y / 3) * 31 + x * y) % tones.length];
    groups.set(color, (groups.get(color) ?? "") + d);
  }
  return {
    paths: Array.from(groups),
    water: waterContours(water),
    locked,
    ground,
    grass,
    glints,
    shade,
    flowers,
    waves,
    ripples,
    reeds,
    tips,
  };
}

// Sample a wider neighborhood for the draggable overview, keyed to a fixed
// world grid so the texture stays in place as the camera moves.
export function overviewTerrain(origin: { x: number; y: number }, land: (i: number) => Terrain) {
  const groups = new Map<string, string>();
  for (let u = -48; u <= 48; u += 2)
    for (let v = -48; v <= 48; v += 2) {
      const i = worldId(origin.x + u, origin.y + v);
      if (i === -1) continue;
      const fill = colors[land(i)][0];
      const left = (u - v) * 100,
        top = (u + v) * 50;
      groups.set(fill, (groups.get(fill) ?? "") + `M${left - 200} ${top}l200-100 200 100-200 100Z`);
    }
  return Array.from(groups);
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
function Doe() {
  return (
    <g>
      <ellipse cx="4" cy="2" rx="17" ry="5" fill="#3c472a" opacity=".3" />
      <path d="M-9-9l-3 8M-5-11l1 11M6-9L5 0M9-10l4 10" fill="none" stroke="#573930" stroke-width="2.2" />
      <path d="M-13-13L-8-18 5-17 10-23 13-21 11-11 4-7-8-7Z" fill="#9e5534" />
      <path d="M-14-13l4-5 7 3-4 5-5 1ZM3-15l6-8 2 3-2 6Z" fill="#d58d49" />
      <path d="M-11-12l-6-4 4 8ZM-3-9h9l-3 3h-7Z" fill="#fff3cd" />
      <g class="doe-head">
        <path d="M8-22l-4-7 6 3 3-6 2 7 8 4-4 3-9-1Z" fill="#ad6136" />
        <path d="M15-20l7-1-3 4-6-1Z" fill="#ffe2ad" />
        <path d="M13-23h2m5 2h3" stroke="#352a25" stroke-width="2.6" />
      </g>
    </g>
  );
}

export function Landscape(props: {
  id: string;
  camera: View;
  land: (i: number) => Terrain;
  survey: ReturnType<typeof drawSurvey>;
  bridge: boolean;
}) {
  const channel = (x: number) =>
    Array.from({ length: 11 }, (_, n) => worldId(x, n + 15)).filter((i) => props.land(i) === "water");
  const waterway = createMemo(() => channel(10));
  const docks = () => waterway().at(-1);
  const bridge = createMemo(() => channel(13));
  const ferryLandings = createMemo(() =>
    [4, 16].flatMap((x) => {
      const water = channel(x);
      return water.some((i) => props.camera.inView().has(i))
        ? [
            props.camera.position(water[0]).at + " translate(50 -25)",
            props.camera.position(water.at(-1)!).at + " translate(-50 25) scale(-1 -1)",
          ]
        : [];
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
        <For each={terrainArt}>
          {({ n, grove, loam, ore, ridge }) => (
            <>
              <g id={"grove" + props.id + n}>
                <For each={grove}>{({ href, at }) => <use href={"#" + href + props.id} transform={at} />}</For>
              </g>
              <For each={Object.entries({ loam, ore, ridge })}>
                {([kind, layers]) => (
                  <g id={kind + props.id + n}>
                    <For each={layers}>{([fill, d]) => <path fill={fill} d={d} />}</For>
                  </g>
                )}
              </For>
            </>
          )}
        </For>
        <g id={"doe" + props.id}>
          <Doe />
        </g>
      </defs>
      <path d={props.survey.ground} fill="#9cbd6c" stroke="#9cbd6c" stroke-width="2" />
      <For each={props.survey.paths}>{([fill, d]) => <path d={d} fill={fill} stroke={fill} stroke-width="1.25" />}</For>
      <path d={props.survey.ground} class="seasonal-ground" fill="transparent" />
      <path d={props.survey.glints} fill="#eef59f" opacity=".22" />
      <g fill="none" stroke-linecap="round">
        <path d={props.survey.shade} stroke="#527c3a" stroke-width="4" opacity=".28" />
        <path d={props.survey.grass} stroke="#508643" stroke-width="2.6" opacity=".69" />
        <path d={props.survey.flowers} stroke="#fff1a7" stroke-width="4.3" />
      </g>
      <path d={props.survey.water} fill="#2b94a9" />
      <path d={props.survey.water} stroke="#51bbbe" fill="none" stroke-width="43" opacity=".55" />
      <path d={props.survey.water} stroke="#77d1c5" fill="none" stroke-width="27" />
      <g fill="none" stroke-linecap="round">
        <path d={props.survey.waves} stroke="#a8e7e0" stroke-width="3" opacity=".6" />
        <path d={props.survey.ripples} stroke="#197893" stroke-width="4" opacity=".5" />
      </g>
      <g fill="none" stroke-linecap="round">
        <path d={props.survey.water} stroke="#647a48" stroke-width="19" />
        <path d={props.survey.water} stroke="#bd8653" stroke-width="14" />
        <path d={props.survey.water} stroke="#ecd191" stroke-width="10" transform="translate(0 -3)" />
        <path d={props.survey.water} stroke="#fff0b0" stroke-width="3" transform="translate(0 -6)" />
      </g>
      <path d={props.survey.reeds} fill="#416d42" />
      <path d={props.survey.tips} stroke="#ebcc74" stroke-width="3.5" stroke-linecap="round" />
      <Show when={props.bridge && bridge().some((i) => props.camera.inView().has(i))}>
        <g
          transform={`${props.camera.position(bridge()[0]).at} translate(54 -27) scale(${(bridge().length * 100 + 8) / 254})`}
        >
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
      <Show when={docks() !== undefined && props.camera.inView().has(docks()!) && docks()}>
        {(dock) => (
          <g transform={props.camera.position(dock()).at}>
            <g>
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
                <Show
                  when={props.borough === "riverside"}
                  fallback={<BoroughBlock tree={tree} borough={props.borough} variant={props.variant % 4} />}
                >
                  <Tower x={0} y={0} h={78} style={3} />
                </Show>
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
        <Show
          when={props.variant === 80}
          fallback={
            <use
              href={props.variant % 5 === 1 ? "#fir" + props.id : tree}
              transform={`translate(${(props.variant % 3) * 24 - 24} ${(props.variant % 19) - 6}) scale(${0.44 + (props.variant % 7) * 0.07})`}
            />
          }
        >
          <use href={"#doe" + props.id} transform="translate(-8 9) scale(1.14)" />
        </Show>
      </Match>
      <Match when={props.terrain !== "water"}>
        <use
          href={"#" + props.terrain + props.id + (props.variant % terrainArt.length)}
          transform={
            props.terrain === "ridge"
              ? `translate(0 ${(props.variant % 8) - 7}) scale(.9 ${0.68 + (props.variant % 6) * 0.1})`
              : `translate(${((props.variant % 5) - 2) * 4} ${(props.variant % 13) - 7}) scale(${0.77 + (props.variant % 7) * 0.035})`
          }
        />
        <Show when={props.terrain === "ridge" && props.variant % 4 === 0}>
          <use href={"#fir" + props.id} transform="translate(39 16) scale(.61)" />
        </Show>
      </Match>
    </Switch>
  );
}
