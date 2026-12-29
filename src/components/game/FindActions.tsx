import { Hint } from "../../ui-kit/Hint";
import { online } from "../../partners/online";
import { ArrowRight, CornerDownLeft, Search, X } from "lucide-solid";
import { createMemo, createSignal, For, Show } from "solid-js";
import { t } from "../../i18n/game";
import { Button } from "../../ui-kit/Button";
import { Dialog } from "../../ui-kit/Dialog";
import { TextInput } from "../../ui-kit/TextInput";
import type { Tab } from "./Header";
import "./find-actions.css";

const normalize = (text: string) => text.trim().replace(/\s+/g, " ");

// Compact tabs render both the full name and an aria-hidden abbreviation.
function visibleText(node: Node): string {
  if (node instanceof Text) return node.data;
  if (!(node instanceof HTMLElement) || node.getAttribute("aria-hidden") === "true" || !node.getClientRects().length)
    return "";
  return Array.from(node.childNodes, visibleText).join(" ");
}

export function FindActions(props: {
  tabs: readonly Tab[];
  workspace: HTMLElement;
  close: () => void;
  go: (tab: Tab) => void;
}) {
  type Choice = { name: string; hint: string; choose: () => void };
  const [query, type] = createSignal("");
  const [active, point] = createSignal(0);
  let rows!: HTMLDivElement;
  const tabs: Tab[] = [...props.tabs, ...(props.tabs.includes("market") ? ["account" as const] : []), "settings"];
  const choices: Choice[] = tabs.map((tab, i) => ({
    name: t(`tabs.${tab}`),
    hint: i < props.tabs.length && i < 10 ? String((i + 1) % 10) : t("find.tab"),
    choose: () => props.go(tab),
  }));
  // Use only enabled controls already revealed on the current page. Focus
  // lets the player review price and terms before committing to an action.
  for (const control of props.workspace.querySelectorAll<HTMLButtonElement>("button:enabled:not(.hint-trigger)")) {
    if (!control.getClientRects().length || control.closest("[inert], [aria-hidden=true]")) continue;
    const name = normalize(control.getAttribute("aria-label") || visibleText(control)) || normalize(control.title);
    if (!name) continue;
    const heading = control.closest("article,section")?.querySelector("h2,h3,h4");
    choices.push({
      name,
      hint: normalize(heading ? visibleText(heading) : "") || t("find.action"),
      choose() {
        control.focus({ preventScroll: true });
        control.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
        control.classList.add("found-action");
        control.addEventListener("blur", () => control.classList.remove("found-action"), { once: true });
      },
    });
  }
  const matches = createMemo(() => {
    const words = query().trim().toLowerCase().split(/\s+/);
    return choices.filter((c) => words.every((w) => (c.name + " " + c.hint).toLowerCase().includes(w)));
  });
  const choose = (result: Choice) => {
    props.close();
    queueMicrotask(result.choose);
  };
  const keys = (event: KeyboardEvent) => {
    const n = matches().length;
    if (!n || event.isComposing) return;
    if (event.key === "Enter") {
      event.preventDefault();
      choose(matches()[active()]);
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      point((active() + (event.key === "ArrowUp" ? -1 : 1) + n) % n);
      rows.children[active()].scrollIntoView({ block: "nearest" });
    }
  };
  return (
    <Dialog open={true} onOpenChange={props.close} class="find-actions">
      <div class="line">
        <div class="flex items-center gap-1">
          <h2>
            <Search size={20} />
            {t("find.title")}
          </h2>
          <Hint label={t("find.title")}>
            <p>{t(online.seat() ? "partners.search" : "find.guide")}</p>
            <p>{t("find.keys")}</p>
          </Hint>
        </div>
        <Button variant="icon" aria-label={t("city.cancel")} onClick={props.close}>
          <X size={19} />
        </Button>
      </div>
      <TextInput
        autofocus
        autocomplete="off"
        placeholder={t("find.prompt")}
        role="combobox"
        aria-expanded="true"
        aria-autocomplete="list"
        aria-label={t("find.title")}
        aria-controls="find-results"
        aria-activedescendant={matches().length ? "find-row-" + active() : undefined}
        onInput={(e) => {
          point(0);
          type(e.currentTarget.value);
          rows.scrollTop = 0;
        }}
        onKeyDown={keys}
      />
      <div ref={rows} id="find-results" class="find-results" role="listbox" aria-label={t("find.title")}>
        <For each={matches()}>
          {(result, i) => (
            <Button
              id={"find-row-" + i()}
              role="option"
              aria-selected={i() === active()}
              tabIndex={-1}
              variant="ghost"
              onMouseDown={(event) => event.preventDefault()}
              onMouseMove={() => point(i())}
              onClick={() => choose(result)}
            >
              <span>{result.name}</span>
              <small>{result.hint}</small>
              <Show when={i() === active()} fallback={<ArrowRight size={14} />}>
                <CornerDownLeft size={14} />
              </Show>
            </Button>
          )}
        </For>
      </div>
      <Show when={!matches().length}>
        <p role="status">{t("find.empty")}</p>
      </Show>
    </Dialog>
  );
}
