import clsx from "clsx";
import { createMemo, For, Show, type JSX } from "solid-js";
import { AttentionPip, type AttentionTone } from "./AttentionPip";
import { buttonSizes, buttonVariants } from "./Button";

type RadioOption<Value extends string> = {
  label: JSX.Element;
  badge?: { tone: AttentionTone; count: number } | null;
  description?: string;
  value: Value;
};

type RadioProps<Value extends string> = {
  class?: string;
  onChange: (value: Value) => void;
  options: readonly RadioOption<Value>[];
  value: Value;
};

export function Radio<Value extends string>(props: RadioProps<Value>) {
  let group!: HTMLDivElement;
  const entry = createMemo(() =>
    Math.max(
      0,
      props.options.findIndex((option) => option.value === props.value),
    ),
  );
  const navigate = (event: KeyboardEvent, index: number) => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    const count = props.options.length;
    let next: number;
    switch (event.key) {
      case "Home":
        next = 0;
        break;
      case "End":
        next = count - 1;
        break;
      case "ArrowLeft":
      case "ArrowUp":
        next = (index + count - 1) % count;
        break;
      case "ArrowRight":
      case "ArrowDown":
        next = (index + 1) % count;
        break;
      default:
        return;
    }
    event.preventDefault();
    (group.children[next] as HTMLButtonElement).focus();
    props.onChange(props.options[next].value);
  };
  return (
    <div ref={group} class={clsx("inline-flex items-center gap-1", props.class)} role="radiogroup">
      <For each={props.options}>
        {(option, index) => {
          const isActive = () => props.value === option.value;

          return (
            <button
              aria-checked={isActive()}
              aria-description={option.description}
              title={option.description}
              class={clsx(
                "inline-flex appearance-none items-center justify-center gap-2 rounded border transition disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2",
                buttonSizes.md,
                isActive() && buttonVariants.primary,
                !isActive() && buttonVariants.ghost,
              )}
              role="radio"
              type="button"
              tabIndex={index() === entry() ? 0 : -1}
              onKeyDown={(event) => navigate(event, index())}
              onClick={() => props.onChange(option.value)}
            >
              {option.label}
              <Show when={option.badge}>{(badge) => <AttentionPip tone={badge().tone} count={badge().count} />}</Show>
            </button>
          );
        }}
      </For>
    </div>
  );
}
