import { Crosshair, Minus, Plus } from "lucide-solid";
import { For, Show, createMemo, createSignal, createUniqueId, createEffect, on } from "solid-js";
import { plans, type DistrictSnapshot, type Building, type Plan } from "../economy/district";
import type { Borough } from "../economy/metropolis";
import { adjoining, developable, side, terrainFor } from "../economy/terrain";
import { forecast } from "../economy/weather";
import { t } from "../i18n/game";
import { Button } from "./Button";
import { Atmosphere, Forecast } from "./CityWeather";
import { Landscape, Scenery, drawSurvey } from "./CityLandscape";
import { createMapCamera, homeCell, positions } from "./mapCamera";
import { StreetLife } from "./StreetLife";
import { Workshop } from "./Workshop";
import "./city-map.css";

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
    (source === "park" && target === "homes") ||
    (source === "turbine" && !!plans[target].output) ||
    (!!output && !!plans[target].inputs[output])
  );
};
const name = (kind: Plan) => (kind === "road" ? t("map.road") : t(`building.${kind}`));

type CityMapProps = {
  borough: Borough;
  seed: number;
  cycle: number;
  residents: number;
  plots: DistrictSnapshot["plots"];
  roads: readonly number[];
  blueprint: ReadonlyMap<number, Plan>;
  stage: number;
  publicWorks: DistrictSnapshot["company"]["wins"];
  deliveries: number;
  isOpen: (i: number) => boolean;
  onSelect: (i: number) => void;
  selected: number | null;
  preview: Plan | null;
  paused: boolean;
  status: (i: number) => "running" | "paused" | "waiting" | "full";
};

export function CityMap(props: CityMapProps) {
  const id = createUniqueId();
  let map!: SVGSVGElement;
  const camera = createMapCamera(() => map);
  const land = createMemo(() => terrainFor(props.seed, props.borough));
  const survey = createMemo(() => drawSurvey(land(), props.seed));
  const weather = createMemo(() => forecast(props.seed, props.cycle));
  // District ticks replace the containing snapshot, even when no sites changed.
  const plots = createMemo(() => props.plots, [] as DistrictSnapshot["plots"], {
    equals: (a, b) => a.length === b.length && a.every((value, i) => value === b[i]),
  });
  const roads = createMemo(() => new Set(props.roads), new Set<number>(), {
    equals: (a, b) => a.size === b.size && [...a].every((i) => b.has(i)),
  });
  const blueprint = createMemo(() => props.blueprint, new Map<number, Plan>() as ReadonlyMap<number, Plan>, {
    equals: (a, b) => a.size === b.size && [...a].every(([i, kind]) => b.get(i) === kind),
  });
  const [cursor, setCursor] = createSignal(homeCell);
  const [hovered, hover] = createSignal<number | null>(null);
  const [focused, focus] = createSignal<number | null>(null);
  const target = () => (camera.dragging() ? null : (hovered() ?? focused()));
  const kind = (i: number) => plots()[i]?.kind ?? blueprint().get(i) ?? (roads().has(i) ? "road" : null);
  const linked = createMemo(() => {
    const active = props.preview ? target() : props.selected;
    if (active === null || plots()[active]?.paused) return [];
    const key = props.preview ?? kind(active);
    if (!key) return [];
    return adjoining(active).filter((i) => {
      const neighbor = kind(i);
      return neighbor && !plots()[i]?.paused && (supplies(neighbor, key) || supplies(key, neighbor));
    });
  });
  const hotkey = createMemo(() => {
    const list = camera.visible();
    if (list.includes(positions[cursor()])) return cursor();
    return list[Math.floor(list.length / 2)]?.i;
  });
  createEffect(
    on([() => props.borough, () => props.seed], () => {
      camera.reset();
      setCursor(homeCell);
      hover(null);
      focus(null);
    }),
  );
  function jumpTo(i: number) {
    camera.reveal(i);
    setCursor(i);
    hover(null);
    queueMicrotask(() => map.querySelector<SVGElement>(`[data-cell="${i}"]`)?.focus({ preventScroll: true }));
  }
  function key(e: KeyboardEvent, i: number) {
    const { x, y } = positions[i];
    switch (e.key) {
      case "ArrowRight":
        if (x < side - 1) jumpTo(i + 1);
        break;
      case "ArrowLeft":
        if (x > 0) jumpTo(i - 1);
        break;
      case "ArrowDown":
        if (y < side - 1) jumpTo(i + side);
        break;
      case "ArrowUp":
        if (y > 0) jumpTo(i - side);
        break;
      case "Enter":
      case " ":
        props.onSelect(i);
        break;
      case "Home":
        camera.reset();
        jumpTo(homeCell);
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
  const station = () => land().indexOf("station");
  const roadPlans = createMemo(() => {
    const indices = new Set<number>();
    for (const [index, kind] of blueprint()) if (kind === "road") indices.add(index);
    return indices;
  });
  const zoom = () => camera.camera().zoom;
  const overviewPoints = createMemo(() =>
    positions.filter(
      ({ i }) =>
        plots()[i] || blueprint().has(i) || roads().has(i) || land()[i] === "station" || land()[i] === "landmark",
    ),
  );
  // A reused symbol keeps even a mature industrial district inexpensive to pan.
  const buildings = createMemo(() => {
    const used = new Set<string>();
    for (const plot of plots()) if (plot) used.add(plot.kind + plot.level);
    for (const plan of blueprint().values()) if (plan !== "road") used.add(plan + 1);
    if (props.preview && props.preview !== "road") used.add(props.preview + 1);
    return [...used];
  });
  const status = (i: number) => (plots()[i]?.paused ? "paused" : props.status(i));
  const readout = createMemo(() => {
    const i = target();
    if (i === null) return "";
    const plot = plots()[i];
    if (plot) {
      const details = [name(plot.kind), t("city.level", { level: plot.level })];
      if (plot.paused || plans[plot.kind].output) details.push(t(`city.${status(i)}`));
      return details.join(" · ");
    }
    const plan = blueprint().get(i);
    if (plan) return t("map.plan", { name: name(plan) });
    if (roads().has(i)) return t("map.road");
    if (land()[i] !== "grass" || props.preview) return t(`map.${land()[i]}`);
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
          <g id={id + "road1idle"}>
            <path d="M-50-25L50 25" stroke="#f6e8ac" stroke-width="46" />
            <path d="M-50-25L50 25" stroke="#354d5b" stroke-width="38" />
            <path d="M-50-25L50 25" stroke="#f0e2ba" stroke-width="3" stroke-dasharray="12 7" />
          </g>
        </defs>
        <g pointer-events="none" aria-hidden="true">
          <Landscape
            id={id}
            land={land()}
            survey={survey()}
            borough={props.borough}
            deliveries={props.deliveries}
            bridge={props.publicWorks.bridge > 0}
          />
          <StreetLife
            residents={props.residents}
            deliveries={props.deliveries}
            glow={`url(#light${id})`}
            roads={roads()}
            station={station()}
            plans={roadPlans()}
          />
          <For each={camera.visible()}>
            {({ i, at }) => {
              const plot = createMemo(() => plots()[i]);
              const plan = () => blueprint().get(i);
              const activity = createMemo(() => (plot() ? status(i) : "running"));
              const variant = () => (props.seed + i * 7919 + (i % side) * i) % 97;
              return (
                <g transform={at}>
                  <Show
                    when={plot()}
                    keyed
                    fallback={
                      <Show
                        when={plan()}
                        keyed
                        fallback={
                          <Show when={!roads().has(i)}>
                            <Scenery
                              id={id}
                              terrain={land()[i]}
                              variant={variant()}
                              borough={props.borough}
                              stage={props.stage}
                              metro={props.publicWorks.metro > 0}
                              hospital={props.publicWorks.hospital > 0}
                            />
                          </Show>
                        }
                      >
                        {(k) => (
                          <g class="blueprint">
                            <path
                              d={diamond}
                              fill="#388799"
                              fill-opacity={k === "road" ? ".27" : ".72"}
                              stroke="#bffff9"
                              stroke-width="4"
                              stroke-dasharray="12 5"
                            />
                            <Show when={k !== "road"}>
                              <use href={"#" + id + k + "1idle"} opacity=".74" />
                            </Show>
                          </g>
                        )}
                      </Show>
                    }
                  >
                    {(p) => (
                      <g class="construction">
                        <path d={diamond} fill="#ded1af" stroke="#f4e3ba" stroke-width="2" />
                        <path
                          d="M-88 0L0-44 88 0 0 44Z"
                          fill={p.kind === "farm" || p.kind === "turbine" ? "#a4b96c" : "#c2ac82"}
                        />
                        <use
                          class="plot-building"
                          href={"#" + id + p.kind + p.level + (activity() === "running" ? "running" : "idle")}
                          style={
                            p.kind === "homes"
                              ? { "--brick": ["#c96942", "#cf8556", "#b6513c", "#e5975c"][variant() % 4] }
                              : {}
                          }
                        />
                        <Show when={activity() !== "running"}>
                          <use class="plot-alert" href={"#" + id + activity()} x="0" y="28" />
                        </Show>
                        <Show when={p.level > 1}>
                          <path
                            d={p.level === 2 ? "M34 22l7-9 7 2" : "M34 22l7-9 7 2M42 25l7-9 7 2"}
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
        </g>
        <path class="light-wash" d="M-7500-5000H7500V5000H-7500Z" pointer-events="none" />
        <For each={camera.visible()}>
          {({ i, at }) => {
            const plot = createMemo(() => plots()[i]);
            const terrain = () => land()[i];
            const vacant = () => !plot() && !roads().has(i) && !blueprint().has(i);
            const label = () =>
              t("city.lot", {
                number: i + 1,
                name: blueprint().has(i)
                  ? t("map.plan", { name: name(blueprint().get(i)!) })
                  : kind(i)
                    ? name(kind(i)!)
                    : developable(terrain())
                      ? t("city.free")
                      : t(`map.${terrain()}`),
              });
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
                aria-description={plot() ? t(`city.${status(i)}`) : t(`map.${terrain()}`)}
                aria-pressed={props.selected === i}
                data-cell={i}
                data-terrain={terrain()}
                transform={at}
                tabindex={hotkey() === i ? 0 : -1}
                classList={{
                  linked: linked().includes(i),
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
          <g transform={positions[target()!].at} pointer-events="none">
            <path d={diamond} fill="#ffffff" opacity=".23" />
            <use href={"#" + id + props.preview + "1idle"} opacity=".84" />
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
        <Button
          class="overview"
          variant="ghost"
          title={t("map.overview")}
          aria-label={t("map.overview")}
          onClick={(e) => {
            if (e.detail === 0) return camera.reset();
            const svg = e.currentTarget.querySelector("svg")!;
            const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse());
            camera.move(x, y, Math.max(1, zoom()));
          }}
        >
          <svg viewBox="-2450 -1260 4900 2520" aria-hidden="true">
            <path d="M0-1200L2400 0 0 1200-2400 0Z" fill="#9ebc64" stroke="#f7dfa3" stroke-width="28" />
            <For each={survey().paths}>{([fill, d]) => <path d={d} fill={fill} stroke={fill} stroke-width="8" />}</For>
            <For each={overviewPoints()}>
              {({ i, left, top }) => (
                <circle
                  cx={left}
                  cy={top}
                  r={roads().has(i) ? 39 : 58}
                  fill={plots()[i] ? "#f05425" : blueprint().has(i) ? "#abeaff" : "#244655"}
                />
              )}
            </For>
            <rect
              x={camera.camera().x - camera.width() / 2}
              y={camera.camera().y - camera.height() / 2}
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
              camera.reset();
              setCursor(homeCell);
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
