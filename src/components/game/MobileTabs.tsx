import {
  BadgeCheck,
  BriefcaseBusiness,
  Building2,
  ChartCandlestick,
  ChartColumn,
  Factory,
  Hammer,
  House,
  Landmark,
  LayoutGrid,
  Package,
  Pin,
  Settings,
  UsersRound,
  Wallet,
  X,
} from "lucide-solid";
import { createEffect, createMemo, createSignal, For, onCleanup, Show } from "solid-js";
import { t } from "../../i18n/game";
import { Button } from "../../ui-kit/Button";
import { Dialog } from "../../ui-kit/Dialog";
import { Radio } from "../../ui-kit/Radio";
import type { Tab } from "./Header";
import "./mobile-tabs.css";

const icons = {
  work: BriefcaseBusiness,
  crafting: Hammer,
  life: House,
  skills: BadgeCheck,
  economy: Building2,
  goods: Package,
  market: ChartCandlestick,
  account: ChartColumn,
  invest: Wallet,
  government: Landmark,
  neighbors: UsersRound,
  company: Factory,
  settings: Settings,
} as const;
const storageKey = "capital-city:pinned-tabs";
function readPins(): Tab[] {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export function MobileTabs(props: {
  active: Tab;
  tabs: readonly Tab[];
  go: (tab: Tab) => void;
  onOpenChange: (open: boolean) => void;
}) {
  const [pins, setPins] = createSignal(readPins());
  const [open, setOpen] = createSignal(false);
  const showMenu = (value: boolean) => {
    setOpen(value);
    props.onOpenChange(value);
  };
  onCleanup(() => props.onOpenChange(false));
  const options = createMemo(() => {
    const order = [...pins(), "work", "economy", "goods", "market", "government", "invest", "company"];
    const rank = (tab: Tab) => (order.includes(tab) ? order.indexOf(tab) : order.length);
    const tabs = [...props.tabs];
    if (tabs.length > 4 || pins().length) tabs.sort((a, b) => rank(a) - rank(b));
    return tabs.map((value) => {
      const Icon = icons[value];
      return {
        value,
        label: (
          <>
            <Icon aria-hidden="true" size={19} />
            <span>{t(`tabs.${value}`)}</span>
          </>
        ),
      };
    });
  });
  const toggle = (tab: Tab) => {
    const next = pins().includes(tab) ? pins().filter((id) => id !== tab) : [tab, ...pins()];
    setPins(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Pins remain usable for the session without local storage.
    }
  };
  let navigation!: HTMLElement;
  createEffect(() => {
    options();
    props.active;
    queueMicrotask(() =>
      navigation.querySelector('[aria-checked="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" }),
    );
  });
  return (
    <nav ref={navigation} class="mobile-tabs" aria-label={t("nav.title")}>
      <Radio options={options()} value={props.active} onChange={props.go} />
      <Button
        variant="ghost"
        class="tab-menu"
        aria-haspopup="dialog"
        aria-expanded={open()}
        onClick={() => showMenu(true)}
      >
        <LayoutGrid size={19} aria-hidden="true" />
        {t("nav.all")}
      </Button>
      <Dialog class="tab-sheet" open={open()} onOpenChange={showMenu}>
        <div class="line">
          <h2>{t("nav.title")}</h2>
          <Button variant="icon" aria-label={t("city.cancel")} onClick={() => showMenu(false)}>
            <X size={20} />
          </Button>
        </div>
        <p>{t("nav.hint")}</p>
        <div class="tab-choices">
          <For
            each={[...props.tabs, ...(props.tabs.includes("market") ? ["account" as const] : []), "settings" as const]}
          >
            {(tab) => {
              const Icon = icons[tab];
              const name = () => t(`tabs.${tab}`);
              const pinned = () => pins().includes(tab);
              return (
                <div class="tab-choice">
                  <Button
                    variant="ghost"
                    aria-current={props.active === tab ? "page" : undefined}
                    onClick={() => {
                      showMenu(false);
                      props.go(tab);
                    }}
                  >
                    <Icon aria-hidden="true" size={18} />
                    {name()}
                  </Button>
                  <Show when={props.tabs.includes(tab)}>
                    <Button
                      variant="icon"
                      aria-label={t("nav.pin", { name: name() })}
                      aria-pressed={pinned()}
                      onClick={() => toggle(tab)}
                    >
                      <Pin size={16} aria-hidden="true" fill={pinned() ? "currentColor" : "none"} />
                    </Button>
                  </Show>
                </div>
              );
            }}
          </For>
        </div>
      </Dialog>
    </nav>
  );
}
