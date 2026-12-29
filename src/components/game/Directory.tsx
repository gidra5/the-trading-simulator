import { Hint } from "../../ui-kit/Hint";
import {
  BookMarked,
  BookmarkPlus,
  Check,
  ChevronDown,
  Factory,
  Flag,
  Landmark,
  LocateFixed,
  TrainFront,
  TreePine,
  X,
} from "lucide-solid";
import { createMemo, createSignal, For, Show } from "solid-js";
import { Dynamic } from "solid-js/web";
import {
  offsetOf,
  boroughs,
  canAnnex,
  concessions,
  levelOf,
  type Borough,
  type Expansion,
} from "../../economy/metropolis";
import { ProgressionNode as N } from "../../progression/data";
import { actor, district } from "../../routes/game/state";
import { t } from "../../i18n/game";
import { AttentionPip } from "../../ui-kit/AttentionPip";
import { Button } from "../../ui-kit/Button";
import { worldPosition, worldId, worldMin, worldMax } from "../../economy/world";
import { Field } from "../../ui-kit/Field";
import { TextInput } from "../../ui-kit/TextInput";
import { Dialog } from "../../ui-kit/Dialog";
import { landmarkReady, otherReadyLandmark } from "./attention";
import { formatMoney } from "./format";
import { Stock } from "./EconomyBody";
import type { MapFounder } from "./sharedMap";

const icons = { riverside: TrainFront, foundry: Factory, uptown: TreePine, heights: Landmark };
const { state } = district;
const metro = () => state().metro;
export function Directory(props: { jump: (i: number) => void; founders: MapFounder[]; inspect: (i: number) => void }) {
  const [open, setOpen] = createSignal(false);
  const [label, setLabel] = createSignal("");
  const here = () => metro().bookmarks.find((b) => b.i === metro().center);
  const show = () => {
    setLabel(here()?.name ?? "");
    setOpen(true);
  };
  const visibleBoroughs = () => (actor.progression.isComplete(N.CityPlanning) ? boroughs : metro().open);
  const permits = (area: Borough) => area !== "riverside" && !metro().open.includes(area) && canAnnex(state(), area);
  const canBuy = (area: Borough) =>
    permits(area) && actor.inventory.resources().Money >= concessions[area as Expansion].price;
  const nextBuy = createMemo(() => visibleBoroughs().find(canBuy));
  const ready = createMemo(() => {
    const expansion = nextBuy();
    const landmark = otherReadyLandmark();
    return (
      [
        expansion && `${t("borough.next")} · ${t(`borough.${expansion}`)}`,
        landmark && `${t(`borough.landmark.${landmark}`)} · ${t("desk.build")}`,
      ]
        .filter(Boolean)
        .join(" · ") || undefined
    );
  });
  const position = () => worldPosition(metro().center);
  const locate = (i: number) => {
    props.jump(i);
    setOpen(false);
  };
  const travel = (area: Borough) => {
    if (!metro().open.includes(area) && area !== "riverside") district.annex(area);
    locate(offsetOf(area) + 276);
  };
  return (
    <>
      <Button
        size="sm"
        class="map-label travel"
        aria-label={t("borough.directory")}
        aria-description={ready()}
        onClick={show}
      >
        <Dynamic component={icons[metro().current]} size={16} />
        {t(`borough.${metro().current}`)}
        <span class="map-coordinates">
          {position().x}, {position().y}
        </span>
        <Show when={visibleBoroughs().some(permits)}>
          <b>{t("borough.next")}</b>
        </Show>
        <Show when={ready()}>
          <AttentionPip tone="ready" />
        </Show>
        <ChevronDown size={16} />
      </Button>
      <Dialog open={open()} onOpenChange={setOpen} class="directory">
        <div class="line">
          <div class="flex items-center gap-1">
            <h2>{t("borough.directory")}</h2>
            <Hint label={t("borough.directory")}>{t("borough.guide")}</Hint>
          </div>
          <Button variant="icon" aria-label={t("city.close")} onClick={() => setOpen(false)}>
            <X size={20} />
          </Button>
        </div>
        <div class="line flex-wrap">
          <strong>{t("borough.progress", { done: boroughs.filter((b) => levelOf(state(), b) === 3).length })}</strong>
          <b>{formatMoney(actor.inventory.resources().Money)}</b>
        </div>
        <form
          class="map-lookup"
          onSubmit={(event) => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            const coordinate = (axis: "x" | "y") => {
              const raw = String(fields.get(axis) ?? "").trim();
              return raw ? Number(raw) : NaN;
            };
            const cell = worldId(coordinate("x"), coordinate("y"));
            if (cell !== -1) locate(cell);
          }}
        >
          <For each={["x", "y"] as const}>
            {(axis) => (
              <Field label={t(`map.${axis}`)}>
                <TextInput
                  name={axis}
                  type="number"
                  step={1}
                  required
                  min={worldMin}
                  max={worldMax}
                  value={position()[axis]}
                />
              </Field>
            )}
          </For>
          <Button size="sm" type="submit">
            <LocateFixed size={15} />
            {t("map.locate")}
          </Button>
        </form>
        <Show when={props.founders.length}>
          <details class="city-bookmarks" open>
            <summary>
              <Flag size={16} /> {t("sharedMap.founders", { count: props.founders.length })}
            </summary>
            <For each={props.founders}>
              {(peer) => (
                <div class="city-bookmark">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      const { sites } = peer;
                      props.inspect(sites[(sites.indexOf(metro().center) + 1) % sites.length]);
                      setOpen(false);
                    }}
                  >
                    <Flag size={15} color={peer.color} fill={peer.color} />
                    <span>{peer.label}</span>
                    <small>
                      {peer.roads.includes(peer.sites[0])
                        ? t("sharedMap.road")
                        : peer.sites.length === 1
                          ? t("borough.oneLot")
                          : t("borough.lots", { count: peer.sites.length })}
                    </small>
                    <LocateFixed size={15} />
                  </Button>
                </div>
              )}
            </For>
          </details>
        </Show>
        <details class="city-bookmarks">
          <summary>
            <BookMarked size={16} /> {t("map.places", { count: metro().bookmarks.length })}
          </summary>
          <Show when={here() || metro().bookmarks.length < 16} fallback={<small>{t("map.pinLimit")}</small>}>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                district.bookmark(metro().center, label());
              }}
            >
              <TextInput
                value={label()}
                onInput={(e) => setLabel(e.currentTarget.value)}
                maxlength={32}
                aria-label={t("map.placeName")}
                placeholder={t("map.placeName")}
              />
              <Button size="sm" type="submit" disabled={!label().trim() || here()?.name === label().trim()}>
                <BookmarkPlus size={16} />
                {t(here() ? "map.rename" : "map.pin")}
              </Button>
            </form>
          </Show>
          <For each={metro().bookmarks}>
            {(b) => {
              const at = worldPosition(b.i);
              return (
                <div class="city-bookmark">
                  <Button variant="ghost" size="sm" onClick={() => locate(b.i)}>
                    <span>{b.name}</span>
                    <small>
                      {at.x}, {at.y}
                    </small>
                  </Button>
                  <Button
                    variant="icon"
                    aria-label={t("map.removePin", { name: b.name })}
                    onClick={() => district.bookmark(b.i, null)}
                  >
                    <X size={15} />
                  </Button>
                </div>
              );
            }}
          </For>
        </details>
        <For each={visibleBoroughs()}>
          {(b) => {
            const count = () => district.local(b).length;
            const owns = () => metro().open.includes(b);
            const here = () => metro().current === b;
            const build = () => owns() && landmarkReady(b);
            return (
              <article classList={{ here: here() }}>
                <Dynamic component={icons[b]} size={23} />
                <div>
                  <h3>{t(`borough.${b}`)}</h3>
                  <small class="inline-flex items-center gap-2">
                    {t(`borough.landmark.${b}`)} · {levelOf(state(), b)}/3
                    <Show when={build()}>
                      <AttentionPip tone="ready" />
                    </Show>
                  </small>
                  <p>{t(`borough.perk.${b}`)}</p>
                  <Show
                    when={owns()}
                    fallback={
                      <Show when={!permits(b) && b !== "riverside"}>
                        <small>
                          {b === "heights"
                            ? t("borough.last")
                            : t("borough.more", { amount: concessions[b as Expansion].deliveries })}
                        </small>
                      </Show>
                    }
                  >
                    <small>
                      {count() === 1 ? t("borough.oneLot") : t("borough.lots", { count: count() })} ·{" "}
                      {t("borough.tenants", { count: metro().population[b], capacity: district.housing(b) })}
                    </small>
                  </Show>
                </div>
                <Button
                  size="sm"
                  variant={nextBuy() === b ? "primary" : "secondary"}
                  attention={nextBuy() === b ? "ready" : undefined}
                  aria-description={build() ? t("desk.build") : undefined}
                  disabled={!owns() && !canBuy(b)}
                  onClick={() => travel(b)}
                >
                  {owns()
                    ? t("borough.visit")
                    : t("borough.rights", { price: formatMoney(concessions[b as Expansion].price) })}
                </Button>
              </article>
            );
          }}
        </For>
      </Dialog>
    </>
  );
}

export function LocalWorks(props: { area: Expansion; output: number | undefined; primary: boolean }) {
  const site = () => district.site(props.area);
  return (
    <section class="local-works">
      <Show
        when={site()}
        fallback={
          <Show
            when={metro().open.includes(props.area)}
            fallback={<small>{t("borough.locked", { name: t(`borough.${props.area}`) })}</small>}
          >
            <strong class="met">
              <Check size={16} /> {t("borough.complete")}
            </strong>
          </Show>
        }
      >
        {(project) => (
          <>
            <Show when={!project().remaining}>
              <div class="line" classList={{ met: project().value >= project().plan.amount }}>
                <span>{t(`borough.goal.${project().plan.source}`)}</span>
                <b>
                  {project().value}/{project().plan.amount}
                </b>
              </div>
              <small classList={{ "text-success": project().localBuilt }}>
                {t("borough.need", { building: t(`building.${project().plan.local}`) })}
              </small>
            </Show>
            <Show when={project().plan.source === "production" && project().value < project().plan.amount}>
              <small>
                {t("desk.here", { name: t(`borough.${props.area}`) })}
                <Show when={props.output !== undefined}>
                  <b>{t("desk.output", { count: props.output! })}</b>
                </Show>
              </small>
            </Show>
            <Stock cargo={project().remaining ?? project().plan.cargo} />
            <Button
              size="sm"
              disabled={!project().ready}
              variant={props.primary ? "primary" : "secondary"}
              attention={props.primary ? "ready" : undefined}
              onClick={() => district.fund(props.area)}
            >
              {project().remaining
                ? t("borough.supply")
                : t("borough.permit", { amount: formatMoney(project().plan.cash) })}
            </Button>
            <Show when={!project().remaining}>
              <small>{t("borough.partial")}</small>
            </Show>
          </>
        )}
      </Show>
    </section>
  );
}
