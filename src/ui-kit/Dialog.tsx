import clsx from "clsx";
import { createUniqueId, onCleanup, onMount, Show, type Component, type JSX } from "solid-js";
import { createAnimatedPresence } from "./animation";

type DialogProps = {
  children: JSX.Element;
  class?: string;
  onOpenChange: (open: boolean) => void;
  open: boolean;
};

const mountDialog = (dialog: HTMLDialogElement) => {
  onMount(() => {
    const title = dialog.querySelector("h1, h2, h3, [role=heading]") ?? dialog.querySelector("span");
    const description =
      dialog.querySelector("[data-dialog-description]") ?? dialog.querySelector("p") ?? title?.nextElementSibling;
    if (title) {
      title.id ||= createUniqueId();
      dialog.setAttribute("aria-labelledby", title.id);
    }
    if (description?.matches("[data-dialog-description], p, span")) {
      description.id ||= createUniqueId();
      dialog.setAttribute("aria-describedby", description.id);
    }

    // The browser makes the rest of the page inert and remembers the opener.
    dialog.showModal();
  });
  onCleanup(() => dialog.close());
};

const cycleFocus: JSX.EventHandler<HTMLDialogElement, KeyboardEvent> = (event) => {
  if (event.key !== "Tab") return;

  const controls = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>("button, input, select, textarea, a[href], [tabindex]"),
  ).filter((element) => element.tabIndex >= 0 && !element.matches(":disabled") && element.getClientRects().length);
  const first = controls[0];
  const last = controls.at(-1);
  if (!first || (event.shiftKey ? event.target === first : event.target === last)) {
    event.preventDefault();
    (event.shiftKey ? last : first)?.focus();
  }
};

export const Dialog: Component<DialogProps> = (props) => {
  const presence = createAnimatedPresence({
    exitDurationMs: 140,
    open: () => props.open,
  });

  return (
    <Show when={presence.isRendered()}>
      <dialog
        ref={mountDialog}
        class="fixed inset-0 m-0 flex h-full w-full max-w-none items-center justify-center border-none bg-black-high/70 p-4"
        style={{ "max-height": "none" }}
        data-dialog-backdrop
        data-dialog-state={presence.state()}
        role="dialog"
        aria-modal="true"
        onCancel={(event) => {
          event.preventDefault();
          props.onOpenChange(false);
        }}
        onKeyDown={(event) => {
          if (props.open) cycleFocus(event);
          else event.preventDefault();
        }}
        onMouseDown={(event) => {
          if (event.target !== event.currentTarget) return;
          event.preventDefault();
          props.onOpenChange(false);
        }}
      >
        <div
          class={clsx(
            "max-h-[90dvh] overflow-auto rounded-lg border border-solid border-border bg-surface-primary p-4 text-text-primary shadow-xl",
            props.class,
          )}
          data-dialog-content
          data-dialog-state={presence.state()}
        >
          {props.children}
        </div>
      </dialog>
    </Show>
  );
};
