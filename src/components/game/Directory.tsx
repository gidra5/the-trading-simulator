import { Check, ChevronDown, Factory, Landmark, MapPin, TrainFront, TreePine, X } from "lucide-solid";
import { createEffect, createMemo, createSignal, For, on, Show } from "solid-js";
import { Dynamic } from "solid-js/web";
import { boroughs, canAnnex, concessions, levelOf, type Borough, type Expansion } from "../../economy/metropolis";
import { actor, district } from "../../routes/game/state";
import { t } from "../../i18n/game";
import { Button } from "../../ui-kit/Button";
import { Dialog } from "../../ui-kit/Dialog";
import { formatMoney } from "./format";
import { Stock } from "./EconomyBody";

const icons = { riverside: TrainFront, foundry: Factory, uptown: TreePine, heights: Landmark };
const { state } = district;
const metro = () => state().metro;
export function Directory(props: { clear: () => void }) {
  const [open, setOpen] = createSignal(false);
  const permits = (area: Borough) => area !== "riverside" && !metro().open.includes(area) && canAnnex(state(), area);
  const travel = (area: Borough) => {
    props.clear();
    if (metro().open.includes(area)) district.visit(area);
    else if (area !== "riverside") district.annex(area);
    setOpen(false);
  };
  return (
    <>
      <Show
        when={district.permits() >= 4}
        fallback={
          <div class="map-label">
            <MapPin size={16} />
            {t("borough.riverside")}
          </div>
        }
      >
        <Button size="sm" class="map-label travel" aria-label={t("borough.directory")} onClick={() => setOpen(true)}>
          <Dynamic component={icons[metro().current]} size={16} />
          {t(`borough.${metro().current}`)}
          <Show when={boroughs.some(permits)}>
            <b>{t("borough.next")}</b>
          </Show>
          <ChevronDown size={16} />
        </Button>
      </Show>
      <Dialog open={open()} onOpenChange={setOpen} class="directory">
        <div class="line">
          <h2>{t("borough.directory")}</h2>
          <Button variant="icon" aria-label={t("city.close")} onClick={() => setOpen(false)}>
            <X size={20} />
          </Button>
        </div>
        <div class="line">
          <strong>{t("borough.progress", { done: boroughs.filter((b) => levelOf(state(), b) === 3).length })}</strong>
          <b>{formatMoney(actor.inventory.resources().Money)}</b>
        </div>
        <p>{t("borough.guide")}</p>
        <For each={boroughs}>
          {(b) => {
            const owns = () => metro().open.includes(b);
            const here = () => metro().current === b;
            return (
              <article classList={{ here: here() }}>
                <Dynamic component={icons[b]} size={23} />
                <div>
                  <h3>{t(`borough.${b}`)}</h3>
                  <small>
                    {t(`borough.landmark.${b}`)} · {levelOf(state(), b)}/3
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
                      {t("borough.lots", { count: district.local(b).filter(Boolean).length })} ·{" "}
                      {t("borough.tenants", { count: metro().population[b], capacity: district.housing(b) })}
                    </small>
                  </Show>
                </div>
                <Button
                  size="sm"
                  variant={owns() ? "secondary" : "primary"}
                  disabled={
                    here() ||
                    (!owns() && (!permits(b) || actor.inventory.resources().Money < concessions[b as Expansion].price))
                  }
                  onClick={() => travel(b)}
                >
                  {owns()
                    ? t(here() ? "borough.here" : "borough.visit")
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

export function LocalWorks(props: { area: Expansion }) {
  const site = () => district.site(props.area);
  const [output, setOutput] = createSignal<number>();
  createEffect(
    on(
      createMemo(() => state().cycle),
      (cycle, lastCycle, previous: number | undefined) => {
        const units = metro().production[props.area];
        setOutput(previous === undefined || cycle !== lastCycle! + 1 ? undefined : units - previous);
        return units;
      },
    ),
  );
  return (
    <section class="local-works">
      <Show
        when={site()}
        fallback={
          <strong class="met">
            <Check size={16} /> {t("borough.complete")}
          </strong>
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
              <Show when={project().plan.source === "production"}>
                <small>
                  {t("desk.here", { name: t(`borough.${props.area}`) })}
                  <Show when={output() !== undefined}>
                    <b>{t("desk.output", { count: output()! })}</b>
                  </Show>
                </small>
              </Show>
              <small classList={{ "text-success": project().localBuilt }}>
                {t("borough.need", { building: t(`building.${project().plan.local}`) })}
              </small>
            </Show>
            <Stock cargo={project().remaining ?? project().plan.cargo} />
            <Button size="sm" disabled={!project().ready} variant="primary" onClick={() => district.fund(props.area)}>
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
