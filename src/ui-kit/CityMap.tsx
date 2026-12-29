import { Crosshair, Layers, Minus, Plus, ScanSearch, X } from "lucide-solid";
import { For, Show, createMemo, createSignal, createUniqueId, createEffect, on } from "solid-js";
import { plans, type DistrictSnapshot, type Building, type Plan } from "../economy/district";
import { lotNumber } from "../components/game/location";
import { boroughOf, offsetOf, type Borough } from "../economy/metropolis";
import { adjoining, developable, landAt, type Terrain } from "../economy/terrain";
import { landStock } from "../economy/sources";
import { validCell, worldId, worldPosition } from "../economy/world";
import { energizedCells, zoning } from "../economy/zoning";
import { forecast } from "../economy/weather";
import { t } from "../i18n/game";
import { Button } from "./Button";
import { Radio } from "./Radio";
import { Atmosphere, Forecast } from "./CityWeather";
import { Landscape, Scenery, drawSurvey, overviewTerrain } from "./CityLandscape";
import { createMapCamera, homeCell } from "./mapCamera";
import { StreetLife, TripTraffic } from "./StreetLife";
import { Workshop } from "./Workshop";
import "./city-map.css";

const layers = ["resources", "staff", "freight", "zoning"] as const;
const fields = {
  zoning: { ideal: "#78efc0", grid: "#72caff", conflict: "#ff8067", neutral: "#aec0ca" },
  resources: { loam: "#ffd85c", grove: "#72eac4", ore: "#ff9069", depleted: "#ff6789" },
  staff: { vacant: "#ff9069", commuting: "#ffdc70", staffed: "#72eac4" },
  freight: { full: "#ff9069", waiting: "#ffdc70", running: "#72eac4" },
};
type Legend =
  | keyof typeof fields.resources
  | keyof typeof fields.staff
  | keyof typeof fields.freight
  | keyof typeof fields.zoning;
const diamond = "M-100 0L0-50 100 0 0 50Z";
const timeOfDay = (cycle: number) => {
  const hour = cycle % 96;
  if (hour < 41) return "day";
  if (hour < 56) return "sunset";
  if (hour < 81) return "night";
  return "dawn";
};
const supplies = (source: Plan, target: Plan) => {
  if (source === "road" || target === "road") return true;
  const { output } = plans[source];
  return (
    (["park", "hall", "college"].includes(source) && target === "homes") ||
    (source === "vault" && (target === "farm" || target === "clinic")) ||
    (["turbine", "substation", "yard"].includes(source) && !!plans[target].output) ||
    ((source === "turbine" || source === "substation") && target === "substation") ||
    (!!output && !!plans[target].inputs[output])
  );
};
const name = (kind: Plan) => (kind === "road" ? t("map.road") : t(`building.${kind}`));

type CityMapProps = {
  borough: Borough;
  ordinances: DistrictSnapshot["metro"]["ordinances"];
  seed: number;
  cycle: number;
  mode: DistrictSnapshot["campaign"]["mode"];
  progress: number;
  network: DistrictSnapshot["network"];
  focus: { i: number };
  onCenter: (i: number) => void;
  residents: number;
  plots: DistrictSnapshot["plots"];
  owners: ReadonlyMap<number, { label: string; color: string }>;
  roads: readonly number[];
  blueprint: ReadonlyMap<number, Plan>;
  stages: Record<Borough, number>;
  open: readonly Borough[];
  publicWorks: DistrictSnapshot["company"]["wins"];
  deliveries: number;
  isOpen: (i: number) => boolean;
  onSelect: (i: number) => void;
  selected: number | null;
  preview: Plan | null;
  paused: boolean;
  status: (i: number) => "running" | "paused" | "waiting" | "full";
};

const address = (i: number) => t("industry.lot", { number: lotNumber(i) });

export function CityMap(props: CityMapProps) {
  const id = createUniqueId();
  let map!: SVGSVGElement;
  const camera = createMapCamera(() => map);
  const boroughHome = () => offsetOf(props.borough) + homeCell;
  const seed = createMemo(() => props.seed);
  const selected = createMemo(() => props.selected);
  // Terrain is fixed for a seed. Keep enough samples for the overview and
  // nearby lots, without retaining every district visited during a long game.
  const samples = createMemo(() => {
    const key = seed();
    const cache = new Map<number, Terrain>();
    return (i: number) => {
      const known = cache.get(i);
      if (known) return known;
      if (cache.size >= 8192) {
        const oldest = cache.keys();
        for (let n = 0; n < 2048; n++) cache.delete(oldest.next().value!);
      }
      const terrain = landAt(key, i);
      cache.set(i, terrain);
      return terrain;
    };
  });
  const land = (i: number) => samples()(i);
  const open = createMemo(() => props.open);
  const survey = createMemo(() => drawSurvey(camera, land, seed(), open()));
  const overview = createMemo(() => overviewTerrain(camera.origin(), land));
  const weather = createMemo(() => forecast(props.seed, props.cycle, props.mode));
  const plots = createMemo(() => props.plots);
  const owner = (i: number) => props.owners.get(i);
  const ownerLabel = (i: number) => t("sharedMap.owned", { name: owner(i)!.label });
  const roads = createMemo(() => new Set(props.roads), new Set<number>(), {
    equals: (a, b) => a.size === b.size && [...a].every((i) => b.has(i)),
  });
  const blueprint = createMemo(() => props.blueprint, new Map<number, Plan>() as ReadonlyMap<number, Plan>, {
    equals: (a, b) => a.size === b.size && [...a].every(([i, kind]) => b.get(i) === kind),
  });
  const [cursor, setCursor] = createSignal(homeCell);
  const [hovered, hover] = createSignal<number | null>(null);
  const [focused, focus] = createSignal<number | null>(null);
  const target = () => {
    const i = hovered() ?? focused();
    return i !== null && !camera.dragging() && camera.inView().has(i) ? i : null;
  };
  const firms = createMemo(() => props.network.sites);
  const sites = createMemo(() => new Map(firms().map((s) => [s.i, s])));
  const tripList = createMemo(() => props.network.trips);
  const trips = createMemo(() =>
    tripList().filter((trip) => trip.kind !== "rail" && trip.path.some((i) => camera.inView().has(i))),
  );
  const inspect = () => props.selected ?? target();
  const kind = (i: number) =>
    plots()[i]?.kind ?? sites().get(i)?.kind ?? blueprint().get(i) ?? (roads().has(i) ? "road" : null);
  const connections = createMemo(() => {
    const source = inspect();
    if (source === null || props.preview) return [];

    return props.network.lines.flatMap(({ from, to }) => (from === source ? [to] : to === source ? [from] : []));
  });
  const linked = createMemo(() => {
    const active = props.preview ? target() : props.selected;
    if (active === null || plots()[active]?.paused || (owner(active) && !roads().has(active))) return [];
    const key = props.preview ?? kind(active);
    if (!key) return [];
    return adjoining(active).filter((i) => {
      if (owner(i) && !roads().has(i)) return false;
      const neighbor = kind(i);
      return neighbor && !plots()[i]?.paused && (supplies(neighbor, key) || supplies(key, neighbor));
    });
  });
  const hotkey = createMemo(() => (camera.inView().has(cursor()) ? cursor() : camera.center()));
  const request = createMemo(() => props.focus);
  createEffect(
    on(request, ({ i }) => {
      camera.focus(i);
      setCursor(i);
      hover(null);
      focus(null);
    }),
  );
  createEffect(on(camera.center, (i) => props.onCenter(i)));
  createEffect(
    on(selected, (i) => {
      if (i !== null && validCell(i)) {
        if (!camera.inView().has(i)) {
          hover(null);
          focus(null);
          camera.reveal(i);
        }
        setCursor(i);
      }
    }),
  );
  function rim(i: number) {
    if (selected() === i) return "#ffce51";
    if (target() === i) return "#fffcd7";
    if (connections().includes(i)) return "#64fff5";
    if (linked().includes(i)) return "#83f9b4";
    return null;
  }
  function jumpTo(i: number) {
    if (!validCell(i)) return;
    camera.reveal(i);
    setCursor(i);
    hover(null);
    queueMicrotask(() => map.querySelector<SVGElement>(`[data-cell="${i}"]`)?.focus({ preventScroll: true }));
  }
  function key(e: KeyboardEvent, i: number) {
    const { x, y } = worldPosition(i);
    switch (e.key) {
      case "ArrowRight":
        jumpTo(worldId(x + 1, y));
        break;
      case "ArrowLeft":
        jumpTo(worldId(x - 1, y));
        break;
      case "ArrowDown":
        jumpTo(worldId(x, y + 1));
        break;
      case "ArrowUp":
        jumpTo(worldId(x, y - 1));
        break;
      case "Enter":
      case " ":
        props.onSelect(i);
        break;
      case "Home":
        camera.reset(boroughHome());
        jumpTo(boroughHome());
        break;
      case "+":
      case "=":
        camera.zoomBy(1.3);
        break;
      case "-":
        camera.zoomBy(1 / 1.3);
        break;
      default:
        return;
    }
    e.stopPropagation();
    e.preventDefault();
  }
  const stations = createMemo(() => camera.visible().filter((i) => land(i) === "station"));
  const roadPlans = createMemo(() => {
    const indices = new Set<number>();
    for (const [index, kind] of blueprint()) if (kind === "road") indices.add(index);
    const i = props.preview === "road" ? target() : null;
    if (i !== null && !kind(i) && props.isOpen(i)) indices.add(i);
    return indices;
  });
  const variant = (i: number) => Math.abs((Math.imul(i, 7919) ^ seed()) % 97);
  // Empty ground is already in the terrain layer. Only create a drawing for
  // lots with scenery, while keeping every visible cell selectable.
  const scenery = createMemo(() =>
    camera.visible().filter((i) => {
      if (blueprint().has(i) || plots()[i] || sites().has(i)) return true;
      if (roads().has(i) || roadPlans().has(i)) return false;
      return land(i) !== "water" && (land(i) !== "grass" || variant(i) % 8 === 0);
    }),
  );
  const zoom = () => camera.camera().zoom;
  const overviewPoints = createMemo(() =>
    [
      ...new Set([
        ...Object.keys(plots()).map(Number),
        ...sites().keys(),
        ...roads(),
        ...blueprint().keys(),
        ...camera.visible().filter((i) => land(i) === "station" || land(i) === "landmark"),
      ]),
    ].filter((i) => {
      const { left, top } = camera.position(i);
      return Math.abs(left) < 4100 && Math.abs(top) < 2100;
    }),
  );
  // A reused symbol keeps even a mature industrial district inexpensive to pan.
  const buildings = createMemo(() => {
    const used = new Set<string>();
    for (const plot of Object.values(plots())) used.add(plot.kind + plot.level);
    for (const site of sites().values()) used.add(site.kind + 1);
    for (const plan of blueprint().values()) if (plan !== "road") used.add(plan + 1);
    if (props.preview && props.preview !== "road") used.add(props.preview + 1);
    return [...used];
  });
  const status = (i: number) => (plots()[i]?.paused ? "paused" : props.status(i));
  const shift = (i: number) => props.network.shops[i]?.shift;
  function marker(i: number) {
    const mode = shift(i);
    if (plots()[i]?.paused) return "paused";
    if (mode === "home" || mode === "commute" || mode === "return") return "commuting";
    if (mode === "vacant") return "vacant";
    return status(i);
  }
  function reserve(i: number, plan: Plan | null = plots()[i]?.kind) {
    if (plan !== "farm" && plan !== "mill" && plan !== "forge") return null;
    return landStock(props.network.sources, seed(), i, land(i), plan, props.cycle, props.mode);
  }
  function stockLabel(field: ReturnType<typeof landStock>) {
    const amount = field.renewal * (field.tended ? 2 : 1);
    return (
      t(`land.stock.${field.kind}`) +
      " " +
      field.stock +
      "/" +
      field.capacity +
      " · " +
      t("land.growth", { amount, period: field.interval })
    );
  }
  function description(i: number) {
    const p = plots()[i];
    const site = sites().get(i);
    if (site) return t(`neighbor.${site.firm}.firm`);
    if (!p) return owner(i) ? ownerLabel(i) : t(`map.${land(i)}`);
    const labels = [t("city.level", { level: p.level })];
    if (owner(i)) labels.unshift(ownerLabel(i));
    const mode = shift(i);
    if (!p.paused && mode) labels.push(t(`industry.${mode}`));
    const state = status(i);
    if (
      p.paused ||
      (plans[p.kind].output && mode !== "vacant" && mode !== "home" && mode !== "commute" && mode !== "return")
    )
      labels.push(t(`city.${state}`));
    const field = reserve(i);
    if (field) labels.push(stockLabel(field));
    return labels.join(" · ");
  }
  const [layer, setLayer] = createSignal<(typeof layers)[number]>("resources");
  const [showLayers, toggleLayers] = createSignal(false);
  const lens = () => showLayers() && layer();
  const zones = createMemo(() => {
    const result = new Map<number, ReturnType<typeof zoning>>();
    if (lens() !== "zoning") return result;
    const local = Object.fromEntries(Object.entries(plots()).filter(([i]) => !owner(+i)));
    const grid = energizedCells(local);
    for (const key of Object.keys(local)) result.set(+key, zoning(local, grid, land, +key, props.ordinances));
    for (const i of camera.visible()) {
      if (local[i] || !props.isOpen(i)) continue;
      const zone = zoning(local, grid, land, i, props.ordinances);
      if (zone.status !== "neutral") result.set(i, zone);
    }
    return result;
  });
  function color(i: number) {
    if (lens() === "zoning") {
      const zone = zones().get(i);
      return zone && fields.zoning[zone.status];
    }
    if (lens() === "resources") {
      const raw = reserve(i);
      if (raw)
        return raw.stock * 4 < raw.capacity
          ? fields.resources.depleted
          : fields.resources[({ farm: "loam", mill: "grove", forge: "ore" } as const)[raw.kind]];
      const field = land(i);
      if ((field === "loam" || field === "grove" || field === "ore") && !kind(i)) return fields.resources[field];
    } else if (shift(i) && !plots()[i]?.paused) {
      const state = marker(i);
      if (lens() === "staff") {
        return fields.staff[state === "commuting" || state === "vacant" ? state : "staffed"];
      }
      if (lens() === "freight" && (state === "running" || state === "full" || state === "waiting"))
        return fields.freight[state];
    }
    return null;
  }
  const highlights = createMemo(() => (lens() ? camera.visible().filter((i) => color(i)) : []));
  const lines = createMemo(() =>
    lens() === "freight"
      ? props.network.lines.filter((line) => camera.inView().has(line.from) || camera.inView().has(line.to))
      : [],
  );
  function connection(from: number, to: number) {
    // Limit off-screen extensions so rail routes to the edge of the world
    // retain precise coordinates in the local SVG coordinate system.
    const a = camera.position(from),
      b = camera.position(to);
    const dx = b.left - a.left,
      dy = b.top - a.top;
    const length = Math.hypot(dx, dy);
    const x = dx / length,
      y = dy / length;
    const start = camera.inView().has(from) ? [a.left + x * 26, a.top + y * 26] : [b.left - x * 9000, b.top - y * 9000];
    const end = camera.inView().has(to) ? [b.left - x * 26, b.top - y * 26] : [a.left + x * 9000, a.top + y * 9000];
    return "M" + start.join(" ") + "L" + end.join(" ");
  }
  const trouble = createMemo(() => {
    if (!showLayers()) return [];
    if (layer() === "zoning")
      return Object.keys(plots())
        .map(Number)
        .filter((i) => plots()[i].kind === "homes" && zones().get(i)?.status === "conflict");
    return Object.keys(props.network.shops)
      .map(Number)
      .filter((i) => {
        if (owner(i)) return false;
        if (layer() === "resources") return color(i) === fields.resources.depleted;
        const state = marker(i);
        return layer() === "staff" ? state === "vacant" : state === "full" || state === "waiting";
      });
  });
  const locateProblem = () => {
    const choices = trouble();
    const current = choices.includes(cursor()) ? cursor() : camera.center();
    const i = choices[(choices.indexOf(current) + 1) % choices.length];
    camera.focus(i);
    jumpTo(i);
  };
  const readout = createMemo(() => {
    const i = target();
    if (i === null) return "";
    const zone = zones().get(i);
    if (zone) return t(`map.key.${zone.status}`) + " · " + t("zone.value", { value: zone.value });
    const plot = plots()[i];
    if (plot) return name(plot.kind) + " · " + description(i);
    const site = sites().get(i);
    if (site) return description(i) + " · " + name(site.kind);
    const raw = reserve(i, blueprint().get(i) ?? props.preview);
    if (raw && (blueprint().has(i) || props.isOpen(i))) return t(`map.${land(i)}`) + " · " + stockLabel(raw);
    const trip = trips().find((trip) => trip.path.includes(i));
    if (trip) {
      const heading = t(`map.trip.${trip.kind}`);
      const cargo = trip.good ? " · " + trip.units + " " + t(`resource.${trip.good}`) : "";
      return heading + cargo + " → " + address(trip.path.at(-1)!);
    }
    const plan = blueprint().get(i);
    if (plan) return t("map.plan", { name: name(plan) });
    if (roads().has(i)) return owner(i) ? t("sharedMap.road") + " · " + ownerLabel(i) : t("map.road");
    if (!props.open.includes(boroughOf(i))) return t("borough.locked", { name: t(`borough.${boroughOf(i)}`) });
    if (land(i) !== "grass" || props.preview) return t(`map.${land(i)}`);
    return "";
  });

  return (
    <div class="city-view">
      <svg
        ref={map}
        class="city-map"
        classList={{ stopped: props.paused, planning: !!props.preview, panning: camera.dragging() }}
        viewBox={camera.view()}
        role="group"
        aria-label={t(`borough.${props.borough}`)}
        aria-description={t("map.controls")}
        data-borough={props.borough}
        data-layer={lens() || undefined}
        data-time={timeOfDay(props.cycle)}
        data-season={weather().season}
        data-weather={weather().sky}
        data-zoom={zoom().toFixed(2)}
        onPointerDown={camera.down}
        onPointerMove={camera.drag}
        onPointerLeave={() => hover(null)}
      >
        <defs>
          <radialGradient id={"light" + id}>
            <stop stop-color="#fffab0" stop-opacity=".85" />
            <stop offset="1" stop-color="#f8a73c" stop-opacity="0" />
          </radialGradient>
          <For each={buildings()}>
            {(key) => (
              <For each={["running", "idle"]}>
                {(mode) => (
                  <g id={id + key + mode}>
                    <Workshop
                      kind={key.slice(0, -1) as Building}
                      level={Number(key.at(-1))}
                      active={mode === "running"}
                    />
                  </g>
                )}
              </For>
            )}
          </For>
          <g id={id + "vacant"}>
            <circle r="16" fill="#ffce73" stroke="#67472e" stroke-width="2.5" />
            <circle cx="-4" cy="-5" r="4.3" fill="#333842" />
            <path d="M-11 7Q-5-7 3 7ZM3-2h10M8-7V3" stroke="#333842" stroke-width="2.8" fill="#333842" />
          </g>
          <g id={id + "commuting"}>
            <circle r="12" fill="#1b4858" stroke="#bcebdd" stroke-width="2.5" />
            <path d="M0-7V0L5 3" stroke="#e9fff0" stroke-width="3" fill="none" stroke-linecap="round" />
          </g>
          <g id={id + "paused"}>
            <circle r="14" fill="#273c4d" stroke="#fff1cd" stroke-width="2.5" />
            <path d="M-4-6V6M4-6V6" stroke="#fff1cd" stroke-width="4" />
          </g>
          <g id={id + "waiting"}>
            <path d="M0-15L16 11H-16Z" fill="#ffc15c" stroke="#492e2b" stroke-width="2.5" stroke-linejoin="round" />
            <path d="M0-5V1M0 5V7" stroke="#492e2b" stroke-width="4" />
          </g>
          <g id={id + "full"}>
            <rect x="-13" y="-13" width="26" height="26" rx="6" fill="#db7240" stroke="#fff0bd" stroke-width="2.5" />
            <path d="M-8-6H8M-8 0H8M-8 6H8" stroke="#fff0bd" stroke-width="3" />
          </g>
        </defs>
        <g pointer-events="none" aria-hidden="true">
          <Landscape camera={camera} id={id} land={land} survey={survey()} bridge={props.publicWorks.bridge > 0} />
          <StreetLife
            residents={props.residents}
            glow={`url(#light${id})`}
            roads={roads()}
            stations={stations()}
            camera={camera}
            plans={roadPlans()}
          />
          <use href={"#paths" + id} />
          <For each={scenery()}>
            {(i) => {
              const plot = createMemo(() => plots()[i], undefined, {
                equals: (a, b) => a?.kind === b?.kind && a?.level === b?.level && a?.paused === b?.paused,
              });
              const site = createMemo(() => sites().get(i), undefined, {
                equals: (a, b) => a?.firm === b?.firm && a?.kind === b?.kind,
              });
              const plan = () => blueprint().get(i);
              const activity = createMemo(() => (plot() ? marker(i) : "running"));
              return (
                <g transform={camera.position(i).at}>
                  <Show
                    when={plot()}
                    fallback={
                      <Show
                        when={plan()}
                        fallback={
                          <Show
                            when={site()}
                            fallback={
                              <Scenery
                                id={id}
                                terrain={land(i)}
                                variant={variant(i)}
                                borough={boroughOf(i)}
                                stage={props.stages[boroughOf(i)]}
                                metro={props.publicWorks.metro > 0}
                                hospital={props.publicWorks.hospital > 0}
                              />
                            }
                          >
                            {(site) => (
                              <g class="firm-site" data-owner={site().firm}>
                                <path
                                  d={diamond}
                                  fill="#477a76"
                                  stroke={rim(i) ?? "#b4edcf"}
                                  stroke-width={rim(i) ? 9 : 4}
                                />
                                <path d="M-87 0L0-43.5 87 0 0 43.5Z" fill="#b9bb90" />
                                <use href={"#" + id + site().kind + "1running"} />
                                <g transform="translate(-57 15)">
                                  <path d="M-5 0L0-3 5 0 0 3Z" fill="#1e3d3f" />
                                  <path d="M0 0V-54" stroke="#264149" stroke-width="4" />
                                  <path d="M0-53H31L25-43 31-33H0Z" fill="#046862" stroke="#b2f6d5" stroke-width="2" />
                                  <path d="M7-38V-46L13-50 20-46V-38H7M12-38V-43H15V-38" fill="#faf2c1" />
                                </g>
                              </g>
                            )}
                          </Show>
                        }
                      >
                        {(k) => (
                          <g class="blueprint">
                            <path
                              d={diamond}
                              fill="#388799"
                              fill-opacity={k() === "road" ? ".27" : ".72"}
                              stroke="#bffff9"
                              stroke-width="4"
                              stroke-dasharray="12 5"
                            />
                            <Show when={k() !== "road"}>
                              <use href={"#" + id + k() + "1idle"} opacity=".74" />
                            </Show>
                          </g>
                        )}
                      </Show>
                    }
                  >
                    {(p) => (
                      <g class="construction">
                        <path
                          d={diamond}
                          fill="#ded1af"
                          stroke={rim(i) ?? owner(i)?.color ?? "#f4e3ba"}
                          stroke-width={rim(i) ? 9 : owner(i) ? 6 : 2}
                        />
                        <path
                          d="M-88 0L0-44 88 0 0 44Z"
                          fill={p().kind === "farm" || p().kind === "turbine" ? "#a4b96c" : "#c2ac82"}
                        />
                        <use
                          class="plot-building"
                          href={"#" + id + p().kind + p().level + (activity() === "running" ? "running" : "idle")}
                          style={
                            p().kind === "homes"
                              ? { "--brick": ["#c96942", "#cf8556", "#b6513c", "#e5975c"][variant(i) % 4] }
                              : {}
                          }
                        />
                        <Show when={owner(i)}>
                          {(founder) => (
                            <g class="founder-flag" transform="translate(-65 15)">
                              <path d="M-6 0L0-3 6 0 0 3Z" fill="#263e47" />
                              <path d="M0 0V-64" stroke="#1b3646" stroke-width="4" />
                              <path
                                d="M0-61H39L34-44 39-27H0Z"
                                fill={founder().color}
                                stroke="#132f3f"
                                stroke-width="2.5"
                                stroke-linejoin="round"
                              />
                              <text x="17" y="-35" fill="#142d3b" font-size="24" font-weight="800" text-anchor="middle">
                                {Array.from(founder().label)[0]?.toUpperCase()}
                              </text>
                            </g>
                          )}
                        </Show>
                        <Show when={activity() !== "running"}>
                          <use class="plot-alert" href={"#" + id + activity()} x="0" y="28" />
                        </Show>
                        <Show when={p().level > 1}>
                          <path
                            d={p().level === 2 ? "M34 22l7-9 7 2" : "M34 22l7-9 7 2M42 25l7-9 7 2"}
                            stroke="#ffe294"
                            stroke-width="4"
                            fill="none"
                          />
                        </Show>
                      </g>
                    )}
                  </Show>
                </g>
              );
            }}
          </For>
          <TripTraffic
            id={id}
            trips={trips()}
            cycle={props.cycle}
            progress={props.progress}
            origin={camera.origin()}
            inspect={inspect()}
            land={land}
            roads={roads()}
            occupied={(i) => !!plots()[i] || sites().has(i) || land(i) === "station" || land(i) === "landmark"}
          />
        </g>
        <path d={survey().locked} pointer-events="none" fill="#192c4940" />
        <path class="light-wash" d="M-7500-5000H7500V5000H-7500Z" pointer-events="none" />
        <Show when={showLayers()}>
          <g class="map-survey" aria-hidden="true" pointer-events="none">
            <path d="M-7500-5000H7500V5000H-7500Z" fill="#051d32" opacity=".35" />
            <For each={highlights()}>
              {(i) => (
                <g transform={camera.position(i).at} data-zone={zones().get(i)?.status} data-lot={i}>
                  <path d={diamond} stroke={color(i)!} fill={color(i)!} stroke-width="5" fill-opacity=".29" />
                  <Show when={layer() === "resources" && reserve(i)}>
                    {(field) => (
                      <g class="reserve-bar">
                        <rect
                          x="-55"
                          y="-10"
                          width="110"
                          height="20"
                          rx="8"
                          fill="#082337"
                          stroke="#f8f2d5"
                          stroke-width="2"
                        />
                        <rect
                          x="-50"
                          y="-5"
                          width={(100 * field().stock) / field().capacity}
                          height="10"
                          rx="4"
                          fill={color(i)!}
                        />
                      </g>
                    )}
                  </Show>
                  <Show when={layer() === "staff" || layer() === "freight" || (layer() === "zoning" && plots()[i])}>
                    <circle r="16" stroke="#092639" stroke-width="4" fill={color(i)!} />
                    <Show when={layer() === "freight" || layer() === "zoning"}>
                      <text text-anchor="middle" y="6" fill="#092639" font-size="17" font-weight="850">
                        {zones().get(i)?.value ?? props.network.shops[i]?.output}
                      </text>
                    </Show>
                  </Show>
                </g>
              )}
            </For>
            <Show when={lines().length}>
              <defs>
                <marker
                  id={id + "flow"}
                  viewBox="0 0 10 10"
                  markerWidth="4"
                  markerHeight="4"
                  refX="8"
                  refY="5"
                  orient="auto-start-reverse"
                >
                  <path d="M0 0L10 5 0 10Z" fill="#c6fff4" stroke="#0f4950" stroke-width=".7" />
                </marker>
              </defs>
              <For each={lines()}>
                {(line) => (
                  <g fill="none">
                    <path d={connection(line.from, line.to)} stroke="#113944" stroke-width="11" />
                    <path
                      class="survey-line"
                      d={connection(line.from, line.to)}
                      stroke="#c6fff4"
                      stroke-width="6"
                      stroke-dasharray="12 6"
                      marker-end={"url(#" + id + "flow)"}
                    />
                  </g>
                )}
              </For>
            </Show>
          </g>
        </Show>
        <For each={camera.visible()}>
          {(i) => {
            const terrain = () => land(i);
            const vacant = () => !kind(i);
            const label = () => {
              const lotName = sites().has(i)
                ? t(`neighbor.${sites().get(i)!.firm}.firm`)
                : blueprint().has(i)
                  ? t("map.plan", { name: name(blueprint().get(i)!) })
                  : kind(i)
                    ? name(kind(i)!)
                    : developable(terrain())
                      ? t("city.free")
                      : t(`map.${terrain()}`);
              return address(i) + " · " + lotName + (owner(i) ? " · " + ownerLabel(i) : "");
            };
            const resource = () =>
              props.preview === "farm"
                ? "loam"
                : props.preview === "mill"
                  ? "grove"
                  : props.preview === "forge"
                    ? "ore"
                    : null;
            return (
              <g
                class="lot"
                role="button"
                aria-label={label()}
                aria-description={sites().has(i) ? name(sites().get(i)!.kind) : description(i)}
                aria-pressed={props.selected === i}
                data-cell={i}
                data-owner={owner(i)?.label}
                data-terrain={terrain()}
                transform={camera.position(i).at}
                tabindex={hotkey() === i ? 0 : -1}
                classList={{
                  structural: !!plots()[i] || sites().has(i),
                  linked: linked().includes(i),
                  "supply-partner": connections().includes(i),
                  "preview-site": !!props.preview && vacant() && props.isOpen(i),
                  fertile: resource() === terrain() && vacant(),
                }}
                onPointerEnter={() => hover(i)}
                onPointerLeave={() => hover(null)}
                onFocus={() => {
                  setCursor(i);
                  focus(i);
                }}
                onBlur={() => focus(null)}
                onClick={(e) => {
                  if (!camera.moved() || e.detail === 0) props.onSelect(i);
                }}
                onKeyDown={(e) => key(e, i)}
              >
                <path class="lot-outline" d={diamond} fill="transparent" stroke-width="4" />
              </g>
            );
          }}
        </For>
        <Show when={target() !== null && props.preview && !kind(target()!) && props.isOpen(target()!)}>
          <g transform={camera.position(target()!).at} pointer-events="none">
            <path d={diamond} fill="#ffffff" opacity=".23" />
            <Show when={props.preview !== "road"}>
              <use href={"#" + id + props.preview + "1idle"} opacity=".84" />
            </Show>
          </g>
        </Show>
      </svg>
      <Atmosphere sky={weather().sky} paused={props.paused} />
      <Forecast conditions={weather()} />
      <Show when={readout()}>
        <div class="map-readout" aria-hidden="true">
          {readout()}
        </div>
      </Show>
      <div class="map-camera">
        <Show when={showLayers()}>
          <div class="map-key">
            <Radio
              value={layer()}
              onChange={setLayer}
              options={layers.map((value) => ({ value, label: t(`map.layer.${value}`) }))}
            />
            <div class="map-swatch">
              <For each={Object.entries(fields[layer()])}>
                {([k, fill]) => (
                  <span>
                    <i style={{ background: fill }} />
                    {t(`map.key.${k as Legend}`)}
                  </span>
                )}
              </For>
            </div>
            <small>{t(`map.legend.${layer()}`)}</small>
            <Show when={trouble().length}>
              <Button size="sm" onClick={locateProblem}>
                <ScanSearch size={16} />
                {t("map.nextIssue", { count: trouble().length })}
              </Button>
            </Show>
          </div>
        </Show>
        <Button
          class="overview"
          variant="ghost"
          title={t("map.overview")}
          aria-label={t("map.overview")}
          onClick={(e) => {
            if (e.detail === 0) {
              const target = boroughHome();
              camera.reset(target);
              setCursor(target);
              return;
            }
            const svg = e.currentTarget.querySelector("svg")!;
            const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse());
            camera.navigate(x, y);
          }}
        >
          <svg
            viewBox={`${camera.pixel().left - 2450} ${camera.pixel().top - 1260} 4900 2520`}
            data-season={weather().season}
            aria-hidden="true"
          >
            <For each={overview()}>{([fill, d]) => <path d={d} fill={fill} stroke={fill} stroke-width="8" />}</For>
            <rect
              class="seasonal-ground"
              x={camera.pixel().left - 2450}
              y={camera.pixel().top - 1260}
              width={4900}
              height={2520}
              fill="transparent"
            />
            <For each={overviewPoints()}>
              {(i) => (
                <circle
                  cx={camera.position(i).left}
                  cy={camera.position(i).top}
                  r={roads().has(i) ? 39 : 58}
                  fill={
                    owner(i)?.color ??
                    (sites().has(i) ? "#02ffda" : plots()[i] ? "#f05425" : blueprint().has(i) ? "#abeaff" : "#244655")
                  }
                />
              )}
            </For>
            <rect
              x={camera.pixel().left - camera.width() / 2}
              y={camera.pixel().top - camera.height() / 2}
              width={camera.width()}
              height={camera.height()}
              fill="#fff5cd25"
              stroke="#fffacc"
              stroke-width="47"
            />
          </svg>
        </Button>
        <div class="camera-controls">
          <Button
            variant="icon"
            aria-label={t("map.layers")}
            aria-expanded={showLayers()}
            title={t("map.layers")}
            onClick={() => toggleLayers(!showLayers())}
          >
            <Show when={showLayers()} fallback={<Layers size={17} />}>
              <X size={17} />
            </Show>
          </Button>
          <Button
            variant="icon"
            aria-label={t("map.zoomOut")}
            title={t("map.zoomOut")}
            disabled={zoom() <= camera.minZoom()}
            onClick={() => camera.zoomBy(1 / 1.32)}
          >
            <Minus size={17} />
          </Button>
          <Button
            variant="icon"
            aria-label={t("map.center")}
            title={t("map.center")}
            onClick={() => {
              camera.reset(boroughHome());
              setCursor(boroughHome());
            }}
          >
            <Crosshair size={17} />
          </Button>
          <Button
            variant="icon"
            aria-label={t("map.zoomIn")}
            title={t("map.zoomIn")}
            disabled={zoom() >= 3.6}
            onClick={() => camera.zoomBy(1.32)}
          >
            <Plus size={17} />
          </Button>
        </div>
      </div>
    </div>
  );
}
