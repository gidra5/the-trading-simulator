import { For } from "solid-js";
import "./changes.css";

export function Changes(props: { entries: readonly { label: string; positive: boolean }[] }) {
  return (
    <div class="changes">
      <For each={props.entries}>
        {(entry) => (
          <span class="delta" classList={{ credit: entry.positive }}>
            {entry.label}
          </span>
        )}
      </For>
    </div>
  );
}
