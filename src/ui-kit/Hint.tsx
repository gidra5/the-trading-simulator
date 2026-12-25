import { CircleHelp, X } from "lucide-solid";
import { createSignal, onCleanup, Show, type JSX } from "solid-js";
import { t } from "../i18n/game";
import { Button } from "./Button";
import { Dialog } from "./Dialog";
import "./hint.css";

type HintProps = { label: string; children: JSX.Element };

// Share one dialog across the page, including long catalogs. Keep each
// explanation lazy so only the one being read subscribes to game state.
const [current, show] = createSignal<HintProps>();
export const hintOpen = () => !!current();

export function Hint(props: HintProps) {
  onCleanup(() => {
    if (current() === props) show(undefined);
  });
  return (
    <Button
      type="button"
      variant="icon"
      class="hint-trigger"
      aria-label={t("hint.about", { name: props.label })}
      aria-haspopup="dialog"
      onClick={() => show(props)}
    >
      <CircleHelp size={18} aria-hidden="true" />
    </Button>
  );
}

export function HintHost() {
  const close = () => show(undefined);
  return (
    <Show when={current()}>
      {(hint) => (
        <Dialog open={true} onOpenChange={close} class="hint-sheet">
          <header>
            <h2>{hint().label}</h2>
            <Button type="button" variant="icon" aria-label={t("city.close")} onClick={close}>
              <X size={20} aria-hidden="true" />
            </Button>
          </header>
          <div class="hint-copy" data-dialog-description>
            {hint().children}
          </div>
        </Dialog>
      )}
    </Show>
  );
}
