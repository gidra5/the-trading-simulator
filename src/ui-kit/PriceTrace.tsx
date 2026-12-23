import { createMemo, createSignal, createUniqueId } from "solid-js";
import { Range } from "./Range";
import "./price-trace.css";

type Point = { cycle: number; value: number };

export function PriceTrace(props: { label: string; points: readonly Point[]; describe: (point: Point) => string }) {
  const gradient = createUniqueId();
  // Keep the inspected cycle steady as the live window moves underneath it.
  // Selecting the last point resumes following the market.
  const [picked, setPicked] = createSignal<number | null>(null);
  const last = () => props.points.length - 1;
  const cursor = () =>
    picked() === null
      ? last()
      : Math.max(
          0,
          props.points.findIndex((p) => p.cycle >= picked()!),
        );
  const readout = () => props.describe(props.points[cursor()]);
  const trace = createMemo(() => {
    const values = props.points.map((p) => p.value);
    const high = Math.max(...values);
    const low = Math.min(...values);
    const coords = values.map((value, i) => ({
      x: last() ? (100 * i) / last() : 100,
      y: high === low ? 50 : 9 + (82 * (high - value)) / (high - low),
    }));
    const path = coords.map(({ x, y }, i) => (i ? "L" : "M") + x + "," + y).join(" ");
    return { path, coords };
  });
  const point = () => trace().coords[cursor()];
  return (
    <figure class="price-trace" aria-label={props.label}>
      <div class="price-trace-plot">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id={gradient} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="currentColor" stop-opacity=".36" />
              <stop offset="100%" stop-color="currentColor" stop-opacity=".02" />
            </linearGradient>
          </defs>
          <path
            d="M0,10 H100 M0,50 H100 M0,90 H100"
            vector-effect="non-scaling-stroke"
            stroke="currentColor"
            stroke-opacity=".23"
            stroke-dasharray="3 4"
          />
          <path d={trace().path + " L100,100 L0,100 Z"} fill={last() ? "url(#" + gradient + ")" : "none"} />
          <path
            d={trace().path}
            stroke="currentColor"
            stroke-width="2"
            fill="none"
            stroke-linejoin="round"
            vector-effect="non-scaling-stroke"
          />
        </svg>
        <span class="price-trace-guide" style={{ left: point().x + "%" }}>
          <span style={{ top: point().y + "%" }} />
        </span>
        <Range
          class="price-trace-range"
          min={0}
          max={last()}
          value={cursor()}
          disabled={!last()}
          aria-label={props.label}
          aria-valuetext={readout()}
          onChange={(i) => setPicked(i === last() ? null : props.points[i].cycle)}
        />
      </div>
      <figcaption>{readout()}</figcaption>
    </figure>
  );
}
