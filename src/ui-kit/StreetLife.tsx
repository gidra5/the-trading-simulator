import { adjoining, type Terrain } from "../economy/terrain";
import { worldPosition } from "../economy/world";
import type { createMapCamera } from "./mapCamera";
import { For, Show, createMemo, createSignal, onCleanup } from "solid-js";
import type { DistrictSnapshot } from "../economy/district";
import { mapJourney } from "./mapJourney";

const colors = ["#fad54f", "#ee6f46", "#7bb9c2", "#fff4d0", "#a576b4", "#9bae54"];

function Pedestrian(props: { index: number; strolling: boolean }) {
  const tone = ["#91503e", "#f4b574", "#c57a53", "#f5c99b"][props.index % 4];
  return (
    <g
      classList={{ pedestrian: props.strolling }}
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

function DeliveryTruck(props: { away: boolean }) {
  return (
    <g>
      <ellipse cx="2" cy="3" rx="20" ry="7" fill="#162233" opacity=".34" />
      <path d="M-21-3V-11L-8-18 20-4V5L8 11Z" fill="#fff0bd" />
      <path d="M-21-3V-11L8 3V11Z" fill="#97573e" />
      <path d="M-21-3L8 11 20 5" stroke="#243449" stroke-width="3" fill="none" />
      <Show
        when={props.away}
        fallback={
          <>
            <path d="M1-7V-11L11-16 20-5 8 1Z" fill="#174058" stroke="#ffba52" stroke-width="1.8" />
            <path d="M9 8L26 27 46 16 16 4Z" fill="#ffe997" opacity="var(--lamps,0)" fill-opacity=".38" />
            <path d="M9 7l10-5" stroke="#fffad7" stroke-width="3" stroke-dasharray="3 5" />
            <path d="M-21-4V-20L-9-26 12-16V1L0 6Z" fill="currentColor" />
            <path d="M-21-20L-9-26 12-16 0-10Z" fill="#fff" opacity=".5" />
            <path d="M0-10L12-16V1L0 6Z" fill="#1e222b" opacity=".35" />
            <path d="M-17-12L-4-6" stroke="#fff4d0" stroke-width="3" />
          </>
        }
      >
        <path d="M-21-11L-14-21-3-15-9-6Z" fill="#263e4d" stroke="#ffba52" stroke-width="1.8" />
        <path d="M-11 0V-16L1-22 20-12V5L8 11Z" fill="currentColor" />
        <path d="M-11-16L1-22 20-12 8-6Z" fill="#fff" opacity=".5" />
        <path d="M8 11V-6L20-12V5Z" fill="#263340" opacity=".4" />
        <path d="M-8-8L5-2" stroke="#fff4d0" stroke-width="3" />
        <path d="M10 7L19 2" stroke="#f05538" stroke-width="3" stroke-dasharray="3 4" />
      </Show>
      <circle cx="-14" cy="1" r="3.5" fill="#18354b" />
      <circle cx="2" cy="9" r="3.5" fill="#18354b" />
    </g>
  );
}

function RiverLaunch() {
  return (
    <g>
      <path d="M-17-5L-33-13M-11 2L-29-7" stroke="#bcebdd" stroke-width="2.5" />
      <path d="M-17-8L10 6 22 5 18 11 9 12-15 0Z" fill="#15384b" />
      <path d="M-17-8L-7-13 18 0 22 5 10 6Z" fill="#ffd37e" />
      <path d="M-11-8V-14L2-7V-1Z" fill="#ffefb5" />
      <path d="M-11-14L-5-17 8-10 2-7Z" fill="#e75838" />
      <path d="M2-7L8-10V-4L2-1Z" fill="#337285" />
    </g>
  );
}

type Trip = DistrictSnapshot["network"]["trips"][number];
const cargoPaint = {
  Food: "#db883a",
  Commodities: "#bb613a",
  Medicine: "#32b897",
  Tools: "#458bbc",
  Engines: "#e44e3a",
  Stone: "#a7adb7",
  Iron: "#83544c",
  Copper: "#df7748",
};
const linePaint = {
  commute: "#b7ffea",
  return: "#b7ffea",
  freight: "#ffcf64",
  contract: "#a9eeff",
  transfer: "#ffae77",
  rail: "#ffae77",
};

// The clock owns movement. A pause, speed change or restored save never leaves
// a truck on its own independent animation timeline.
export function TripTraffic(props: {
  id: string;
  trips: Trip[];
  origin: { x: number; y: number };
  cycle: number;
  progress: number;
  inspect: number | null;
  land: (i: number) => Terrain;
  roads: ReadonlySet<number>;
  occupied: (i: number) => boolean;
}) {
  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  const [reduced, setReduced] = createSignal(preference.matches);
  const update = () => setReduced(preference.matches);
  preference.addEventListener("change", update);
  onCleanup(() => preference.removeEventListener("change", update));
  const time = createMemo(() => props.cycle + (reduced() ? 0.5 : props.progress));
  const routes = createMemo(() =>
    props.trips.map((trip) => {
      const path = trip.path;
      const route = mapJourney(path, props.roads, props.land, props.occupied, props.origin);
      const active = () => props.inspect !== null && path.includes(props.inspect);
      return { trip, path, route, active };
    }),
  );
  return (
    <g pointer-events="none" aria-hidden="true">
      <defs>
        <g id={"paths" + props.id}>
          <For each={routes()}>
            {({ trip, route, active }) => (
              <Show when={active()}>
                <path
                  d={route.d}
                  stroke="#122d42"
                  stroke-width="9"
                  opacity=".78"
                  fill="none"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
                <path
                  d={route.d}
                  stroke={linePaint[trip.kind]}
                  stroke-width="4"
                  fill="none"
                  stroke-linecap="round"
                  stroke-dasharray="10 9"
                />
              </Show>
            )}
          </For>
        </g>
        <g id={"van" + props.id}>
          <DeliveryTruck away={false} />
        </g>
        <g id={"away" + props.id}>
          <DeliveryTruck away={true} />
        </g>
        <g id={"worker" + props.id}>
          <Pedestrian index={0} strolling={false} />
        </g>
        <g id={"home" + props.id}>
          <Pedestrian index={2} strolling={false} />
        </g>
        <g id={"launch" + props.id}>
          <RiverLaunch />
        </g>
      </defs>
      <For each={routes()}>
        {({ trip, path, route, active }) => {
          const point = createMemo(() => route.at((time() - trip.start) / (trip.due - trip.start)));
          const sprite = () =>
            point().water
              ? "launch"
              : trip.good
                ? point().away
                  ? "away"
                  : "van"
                : trip.kind === "commute"
                  ? "worker"
                  : "home";
          const scale = () => (point().water ? 1.12 : !trip.good ? 1.55 : point().street ? 1.04 : 0.84);
          return (
            <g class="map-trip" data-kind={trip.kind} data-from={path[0]} data-to={path.at(-1)}>
              <g transform={`translate(${point().left} ${point().top})`}>
                <Show when={active()}>
                  <ellipse rx="23" ry="11" fill="#10233677" stroke={linePaint[trip.kind]} stroke-width="3" />
                </Show>
                <use
                  href={"#" + sprite() + props.id}
                  transform={`scale(${point().sign * scale() * (point().away && trip.good && !point().water ? -1 : 1)} ${scale()})`}
                  color={trip.good ? cargoPaint[trip.good] : undefined}
                />
              </g>
            </g>
          );
        }}
      </For>
    </g>
  );
}

// Lay the streets out on a square grid, then project everything (including
// widths) together. Only the approaches to real junctions get crossings.
function streets(
  camera: ReturnType<typeof createMapCamera>,
  roads: ReadonlySet<number>,
  connects: (i: number) => boolean,
) {
  let pavement = "",
    stripes = "",
    crossings = "";
  const lights: { i: number; flip: boolean }[] = [];
  for (const i of roads) {
    if (!camera.inView().has(i)) continue;
    const { left, top } = camera.position(i);
    const y = top * 2;
    const exits = adjoining(i).filter(connects);
    const [a, b] = exits.map(worldPosition);
    const straight = exits.length === 2 && (a.x === b.x || a.y === b.y);
    const junction = exits.length >= 3;
    if (!exits.length) pavement += `M${left} ${y}h.1`;
    for (const j of exits) {
      const dx = Math.sign(camera.position(j).left - left);
      const dy = Math.sign(camera.position(j).top - top);
      const point = (along: number, across = 0) => `${left + along * dx - across * dy} ${y + along * dy + across * dx}`;
      const end = roads.has(j) ? 50 : 100;
      pavement += `M${left} ${y}L${point(end)}`;
      if (junction) crossings += `M${point(35, -23)}L${point(35, 23)}`;
      const start = junction ? 45 : straight ? 5 : 17;
      for (let d = start; d < end; d += 19) stripes += `M${point(d)}L${point(Math.min(end, d + 10))}`;
      if (roads.has(j) && dy > 0 && (junction || i % 3 === 1)) lights.push({ i, flip: dx < 0 });
    }
  }
  return { pavement, stripes, crossings, lights };
}

export function StreetLife(props: {
  residents: number;
  glow: string;
  roads: ReadonlySet<number>;
  stations: number[];
  camera: ReturnType<typeof createMapCamera>;
  plans: ReadonlySet<number>;
}) {
  const segments = createMemo(() =>
    streets(props.camera, props.roads, (j) => props.stations.includes(j) || props.roads.has(j)),
  );
  const blueprints = createMemo(() =>
    streets(props.camera, props.plans, (j) => props.stations.includes(j) || props.plans.has(j) || props.roads.has(j)),
  );
  const count = () => Math.min(16, 2 + Math.floor(props.residents / 28));
  return (
    <g pointer-events="none" aria-hidden="true">
      <g transform="scale(1 .5)" stroke-linecap="round" fill="none">
        <path d={segments().pavement} stroke="#9e9179" stroke-width="121" />
        <path d={segments().pavement} stroke="#dbd0b4" stroke-width="116" />
        <path d={segments().pavement} stroke="#aaa48f" stroke-width="87" />
        <path d={segments().pavement} stroke="var(--road,#495764)" stroke-width="81" />
        <path d={segments().stripes} stroke="#ffe199" stroke-width="3" />
        <path
          d={segments().crossings}
          stroke="#fff4d3"
          stroke-width="10"
          stroke-linecap="butt"
          stroke-dasharray="5 5"
        />
        <path d={blueprints().pavement} stroke="#bfeeee" stroke-width="107" />
        <path d={blueprints().pavement} stroke="#1b6472" stroke-width="81" />
        <path d={blueprints().stripes} stroke="#edffff" stroke-width="4" />
        <path
          d={blueprints().crossings}
          stroke="#bfeeee"
          stroke-width="10"
          stroke-linecap="butt"
          stroke-dasharray="5 5"
        />
      </g>
      <For each={segments().lights}>
        {({ i, flip }, order) => {
          return (
            <g transform={props.camera.position(i).at + (flip ? " scale(-1 1)" : "")}>
              <g transform="translate(17 42)">
                <path d="M0 0v-29h10" stroke="#33454d" stroke-width="3.3" fill="none" />
                <ellipse cx="11" cy="-29" rx="4.6" ry="3" fill="#ffdf94" />
                <circle class="lamp-halo" cx="11" cy="-29" r="32" fill={props.glow} />
              </g>
              <Show when={count() > order()}>
                <g transform="translate(-25 23)">
                  <Pedestrian index={order()} strolling={true} />
                </g>
              </Show>
            </g>
          );
        }}
      </For>
      <For each={props.stations}>
        {(i) => (
          <g transform={props.camera.position(i).at}>
            <For each={[0, 1, 2, 3]}>
              {(n) => (
                <Show when={count() > n}>
                  <g transform={`translate(${-67 + 6 * n} ${7 - n * 4})`}>
                    <Pedestrian index={n} strolling={true} />
                  </g>
                </Show>
              )}
            </For>
          </g>
        )}
      </For>
    </g>
  );
}
