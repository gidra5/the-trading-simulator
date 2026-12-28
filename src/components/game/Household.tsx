import { For, Show } from "solid-js";
import { BedSingle, Building2, House, Castle, Droplets, Shirt, Wrench, Sprout, Check } from "lucide-solid";
import { houses, clothes, improvements, projectGoal } from "../../economy/household";
import { ProgressionNode } from "../../progression/data";
import { actor, economy } from "../../routes/game/state";
import { t } from "../../i18n/game";
import { AttentionPip } from "../../ui-kit/AttentionPip";
import { Button } from "../../ui-kit/Button";
import { Collapse } from "../../ui-kit/Collapse";
import { Hint } from "../../ui-kit/Hint";
import { improvementReady } from "./attention";
import "./household.css";

const home = economy.office.household;
const h = home.read;
const stock = actor.inventory.resources;
const seals = { room: BedSingle, flat: Building2, cottage: House, townhouse: Castle };
export const housingStatus = () => {
  const house = h().house;
  if (!house) return t("house.open");
  const name = t(`house.house.${house}`);
  if (!h().enabled) return t("house.off", { name });
  const count = home.remaining();
  return count === 1 ? t("house.single", { name }) : t("house.status", { name, count });
};

function Housing() {
  const available = () => {
    const now = h().house;
    return now ? houses.slice(houses.indexOf(now) + 1) : houses;
  };
  return (
    <div class="home-list">
      <For each={available()}>
        {(house) => {
          const Icon = seals[house];
          return (
            <div>
              <strong>
                <Icon size={20} />
                {t(`house.house.${house}`)}
                <Hint label={t(`house.house.${house}`)}>
                  <p>{t(`house.effect.${house}`)}</p>
                  <p>{t(h().house ? "house.moveHint" : "house.lede")}</p>
                  <p>{t("house.rule")}</p>
                </Hint>
              </strong>
              <Button size="sm" disabled={!home.canMove(house)} onClick={() => home.move(house)}>
                {t(`house.move.${house}`)}
              </Button>
            </div>
          );
        }}
      </For>
    </div>
  );
}
function Pantry() {
  const missing = () => home.capacity() - h().water;
  const healthy = () => actor.needs.needs().Stress >= 100 && actor.needs.needs().Health >= 100;
  return (
    <div class="home-stock">
      <div>
        <strong>
          <Droplets size={18} />
          {t("house.water")}{" "}
          <Hint label={t("house.water")}>{t(h().improvement === "well" ? "house.wellUses" : "house.waterUses")}</Hint>
          <b>
            {h().water} / {home.capacity()}
          </b>
        </strong>
        <progress aria-label={t("house.water")} value={h().water} max={home.capacity()} />
        <div class="home-actions">
          <Button size="sm" disabled={!h().water || healthy()} onClick={home.drink}>
            {t("house.drink")}
          </Button>
          <Show when={missing()}>
            <Button size="sm" disabled={stock().Money < 1} onClick={() => home.refill(false)}>
              {t("house.refill", { count: Math.min(home.delivery(), missing()) })}
            </Button>
            <Button size="sm" disabled={stock().Commodities < 1} onClick={() => home.refill(true)}>
              {t("house.boil")}
            </Button>
          </Show>
        </div>
      </div>
      <Show when={actor.progression.isComplete(ProgressionNode.Tailoring)}>
        <div>
          <strong>
            <Shirt size={18} />
            {t("house.wear")} <Hint label={t("house.wear")}>{t("house.replace", { count: home.fullWear() })}</Hint>
            <b>
              {h().wear} / {home.fullWear()}
            </b>
          </strong>
          <progress aria-label={t("house.wear")} value={h().wear} max={home.fullWear()} />
          <For each={clothes}>
            {(id) => {
              const current = () => h().outfit === id;
              return (
                <div class="home-tailor" classList={{ equipped: current() }}>
                  <span>
                    <b>
                      <Show when={current()}>
                        <Check size={14} />
                      </Show>
                      {t(`house.outfit.${id}`)}
                    </b>
                    <small>{t(`house.bonus.${id}`)}</small>
                  </span>
                  <Show when={!current() || h().wear < home.fullWear()}>
                    <Button size="sm" disabled={stock().Money < (current() ? 2 : 4)} onClick={() => home.tailor(id)}>
                      {current() ? t("house.repair") : t("house.tailor", { name: t(`house.outfit.${id}`) })}
                    </Button>
                  </Show>
                </div>
              );
            }}
          </For>
        </div>
      </Show>
    </div>
  );
}
function Improvements() {
  return (
    <Show
      when={h().improvement}
      fallback={
        <Show
          when={h().shifts >= projectGoal}
          fallback={
            <small>
              <Wrench size={14} />
              {t("house.progress", { count: h().shifts, goal: projectGoal })}
            </small>
          }
        >
          <strong>
            <Wrench size={17} />
            {t("house.pick")}
          </strong>
          <div class="home-list home-projects">
            <For each={improvements}>
              {(id) => (
                <div>
                  <p>{t(`house.projectEffect.${id}`)}</p>
                  <Button size="sm" onClick={() => home.improve(id)}>
                    {t(`house.project.${id}`)}
                  </Button>
                </div>
              )}
            </For>
          </div>
        </Show>
      }
    >
      {(id) => (
        <strong class="met">
          <Sprout size={18} />
          {t(`house.projectEffect.${id()}`)}
        </strong>
      )}
    </Show>
  );
}
export function Household() {
  return (
    <Show when={home.visible()}>
      <Collapse
        class="household"
        description={improvementReady() ? t("house.pick") : undefined}
        title={
          <strong>
            <House size={18} />
            {housingStatus()}
            <Show when={improvementReady()}>
              <AttentionPip tone="ready" />
            </Show>
          </strong>
        }
      >
        <div class="household-details">
          <Show when={h().house} fallback={<Housing />}>
            {(house) => (
              <>
                <div class="home-intro">
                  <strong>
                    {t(`house.outfit.${h().outfit}`)}
                    <Hint label={t(`house.house.${house()}`)}>
                      <p>
                        {t(`house.effect.${house()}`)} {t(`house.bonus.${h().outfit}`)}
                      </p>
                      <p>{t("house.rule")}</p>
                    </Hint>
                  </strong>
                  <Button size="sm" aria-pressed={h().enabled} onClick={() => home.enable(!h().enabled)}>
                    {t(h().enabled ? "house.pause" : "house.resume")}
                  </Button>
                </div>
                <Pantry />
                <Show when={actor.progression.isComplete(ProgressionNode.Renovation)}>
                  <Improvements />
                </Show>
                <Show when={house() !== houses.at(-1)}>
                  <Collapse class="move-home" title={t("house.next")}>
                    <Housing />
                  </Collapse>
                </Show>
              </>
            )}
          </Show>
        </div>
      </Collapse>
    </Show>
  );
}
