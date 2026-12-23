import { Bell } from "lucide-solid";
import { Show } from "solid-js";

export function Notice(props: { message: string }) {
  return (
    <div role="status" aria-atomic="true">
      <Show when={props.message}>
        <div class="inline-flex max-w-full items-center gap-2 rounded-lg border border-solid border-border bg-surface-primary px-3 py-2 font-body-primary-sm-semi text-text-primary shadow-xl">
          <Bell size={16} aria-hidden="true" class="shrink-0 text-accent-primary" />
          {props.message}
        </div>
      </Show>
    </div>
  );
}
