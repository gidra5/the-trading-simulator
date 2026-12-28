import { Bell } from "lucide-solid";
import { Show } from "solid-js";
import "./notice.css";

export function Notice(props: { message: string }) {
  return (
    <div role="status" aria-atomic="true">
      <Show when={props.message} keyed>
        {(message) => (
          <div class="notice inline-flex max-w-full items-center gap-2 rounded bg-surface-primary px-3 py-2 font-body-primary-sm-semi text-text-primary">
            <Bell size={16} aria-hidden="true" class="shrink-0 text-accent-primary" />
            {message}
          </div>
        )}
      </Show>
    </div>
  );
}
