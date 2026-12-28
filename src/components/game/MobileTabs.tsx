import { Hint } from "../../ui-kit/Hint";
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
import { AttentionPip } from "../../ui-kit/AttentionPip";
import { Dialog } from "../../ui-kit/Dialog";
import { Radio } from "../../ui-kit/Radio";
import type { Tab } from "./Header";
import { combineAttention, type TabAttention } from "./attention";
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
  attention: TabAttention;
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
  const available = createMemo<Tab[]>(() => [
    ...props.tabs,
    ...(props.tabs.includes("market") ? ["account" as const] : []),
    "settings",
  ]);
  const favorites = createMemo(() => pins().filter((tab) => available().includes(tab)));
  const fixed = () => Math.min(2, favorites().length);
  const options = createMemo(() => {
    const order: Tab[] = ["work", "economy", "goods", "market", "government", "invest", "company"];
    const rest = props.tabs.filter((tab) => !favorites().includes(tab));
    const rank = (tab: Tab) => (order.includes(tab) ? order.indexOf(tab) : order.length);
    if (props.tabs.length > 4 || favorites().length) rest.sort((a, b) => rank(a) - rank(b));
    return [...favorites(), ...rest].map((value) => {
      const Icon = icons[value];
      const short = value === "account" || value === "settings";
      return {
        value,
        get badge() {
          return props.attention(value);
        },
        get description() {
          return props.attention(value)?.reason;
        },
        label: (
          <>
            <Icon aria-hidden="true" size={19} />
            <span classList={{ "tab-full-name": short }}>{t(`tabs.${value}`)}</span>
            {short && <span aria-hidden="true">{t(`nav.short.${value}`)}</span>}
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
  const [hidden, setHidden] = createSignal<Tab[]>([], { equals: (a, b) => a.join() === b.join() });
  const offBar = createMemo(() => combineAttention(hidden().map(props.attention)));
  createEffect(() => {
    const tabs = options();
    const pinned = fixed();
    const bar = navigation.querySelector('[role="radiogroup"]')!;
    // Scrolled tabs can also disappear behind either sticky favorite.
    const measure = () => {
      const { left, right } = bar.getBoundingClientRect();
      const start = pinned ? bar.children[pinned - 1].getBoundingClientRect().right : left;
      setHidden(
        tabs
          .filter((_, i) => {
            if (i < pinned) return false;
            const box = bar.children[i].getBoundingClientRect();
            return box.left < start - 1 || box.right > right + 1;
          })
          .map((tab) => tab.value),
      );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    bar.addEventListener("scroll", measure);
    onCleanup(() => {
      observer.disconnect();
      bar.removeEventListener("scroll", measure);
    });
  });
  createEffect(() => {
    const index = options().findIndex((option) => option.value === props.active);
    if (index < fixed()) return;
    queueMicrotask(() =>
      navigation.querySelector('[aria-checked="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" }),
    );
  });
  return (
    <nav ref={navigation} class="mobile-tabs" data-fixed={fixed()} aria-label={t("nav.title")}>
      <Radio options={options()} value={props.active} onChange={props.go} />
      <Button
        variant="ghost"
        class="tab-menu"
        aria-description={offBar()?.reason}
        title={offBar()?.reason}
        aria-haspopup="dialog"
        aria-expanded={open()}
        onClick={() => showMenu(true)}
      >
        <LayoutGrid size={19} aria-hidden="true" />
        {t("nav.all")}
        <Show when={offBar()}>{(badge) => <AttentionPip tone={badge().tone} count={badge().count} />}</Show>
      </Button>
      <Dialog class="tab-sheet" open={open()} onOpenChange={showMenu}>
        <div class="line">
          <div class="flex items-center gap-1">
            <h2>{t("nav.title")}</h2>
            <Hint label={t("nav.title")}>{t("nav.hint")}</Hint>
          </div>
          <Button variant="icon" aria-label={t("city.cancel")} onClick={() => showMenu(false)}>
            <X size={20} />
          </Button>
        </div>
        <div class="tab-choices">
          <For each={available()}>
            {(tab) => {
              const Icon = icons[tab];
              const name = () => t(`tabs.${tab}`);
              const pinned = () => pins().includes(tab);
              return (
                <div class="tab-choice">
                  <Button
                    variant="ghost"
                    aria-description={props.attention(tab)?.reason}
                    title={props.attention(tab)?.reason}
                    aria-current={props.active === tab ? "page" : undefined}
                    onClick={() => {
                      showMenu(false);
                      props.go(tab);
                    }}
                  >
                    <Icon aria-hidden="true" size={18} />
                    {name()}
                    <Show when={props.attention(tab)}>
                      {(badge) => <AttentionPip tone={badge().tone} count={badge().count} />}
                    </Show>
                  </Button>
                  <Button
                    variant="icon"
                    aria-label={t("nav.pin", { name: name() })}
                    aria-pressed={pinned()}
                    onClick={() => toggle(tab)}
                  >
                    <Pin size={16} aria-hidden="true" fill={pinned() ? "currentColor" : "none"} />
                  </Button>
                </div>
              );
            }}
          </For>
        </div>
      </Dialog>
    </nav>
  );
}
