import type { JSX } from "solid-js";
import "./city-poster.css";

export function CityPoster(props: { children: JSX.Element }) {
  return (
    <div class="city-poster">
      <img src="/capital-city.webp" alt="" draggable={false} />
      <div class="poster-frame" aria-hidden="true" />
      <div class="poster-print">{props.children}</div>
    </div>
  );
}

export function Skyline() {
  return (
    <svg viewBox="0 0 90 44" fill="currentColor" aria-hidden="true">
      <path d="M43 11h4V7h-1V0h-2v7h-1zM40 11h10v5h3v25H37V16h3zM27 21h7v20H23V25h4zM57 18h8v6h3v17H56V18zM12 30h8v11h-8zM71 29h7v12h-7zM0 43h90v1H0z" />
      <path stroke="#102130" stroke-width="2" d="M42 17v21m6-21v21M29 26v12m33-14v14" />
    </svg>
  );
}
