import { createMemo } from "solid-js";
import { locale } from "../i18n/game";
import { themeColors } from "./theme";

export function Sparkline(props: { values: number[]; label: string; color: string }) {
  const chart = createMemo(() => {
    const values = props.values;
    const min = Math.min(...values),
      max = Math.max(...values);
    const step = max === 0 ? 1 : 10 ** Math.floor(Math.log10((max - min || max) / 2));
    const low = Math.max(0, Math.floor(min / step) * step - (min === max ? step : 0));
    const high = Math.ceil(max / step) * step + (min === max ? step : 0);
    const points = values.map((value, i) => ({
      x: values.length === 1 ? 246 : 4 + (242 * i) / (values.length - 1),
      y: 58 - (50 * (value - low)) / (high - low),
    }));
    return { low, high, path: points.map((p) => p.x + "," + p.y).join(" "), last: points.at(-1)! };
  });
  const bound = (n: number) => n.toLocaleString(locale(), { notation: "compact", maximumSignificantDigits: 5 });
  return (
    <svg role="img" aria-label={props.label} viewBox="0 0 310 66" class="block w-full">
      <path d="M4 8H246 M4 33H246 M4 58H246" stroke={themeColors.border} stroke-dasharray="3 4" />
      <g fill={themeColors.text.secondary} font-size="11">
        <text x="254" y="12">
          {bound(chart().high)}
        </text>
        <text x="254" y="62">
          {bound(chart().low)}
        </text>
      </g>
      <polyline points={chart().path} fill="none" stroke={props.color} stroke-width="2.5" stroke-linejoin="round" />
      <circle cx={chart().last.x} cy={chart().last.y} r="3.5" fill={props.color} />
    </svg>
  );
}
