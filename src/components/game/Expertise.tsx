import { Compass } from "lucide-solid";
import { createMemo, For, Show } from "solid-js";
import { tagOf } from "../../economy/expertise";
import type { Subject } from "../../economy/knowledge";
import { t } from "../../i18n/game";
import { district } from "../../routes/game/state";
import { Changes } from "../../ui-kit/Changes";
import { Collapse } from "../../ui-kit/Collapse";
import { formatPriceChange } from "./format";
import "./expertise.css";

export function tagName(subject: Subject) {
  const { family, field } = tagOf(subject);
  return t(`expertise.family.${family}`) + " › " + t(`expertise.field.${field}`);
}

const effects = ["learning", "stamina", "quality", "speed"] as const;
const trees = ["skill", "engineering", "science"] as const;

export function Expertise() {
  const profile = district.expertise;
  const title = () => {
    const { lead, combo, specialty } = profile();
    if (combo) return t(`expertise.pair.${combo.name}`);
    if (specialty) return t(`expertise.field.${specialty}`);
    return lead ? t(`expertise.family.${lead}`) : t("expertise.neutral");
  };
  const summary = () =>
    trees
      .map((tree) => {
        const lead = profile().leads[tree];
        return t(`expertise.tree.${tree}`) + " · " + (lead ? t(`expertise.family.${lead}`) : t("expertise.neutral"));
      })
      .join("   /   ");
  // Collapse fields with identical modifiers so a general penalty appears once.
  const groups = createMemo(() => {
    const rows = profile().breakdown();
    const families = new Set(rows.map(({ family }) => family));
    return [...families].map((family) => {
      const byEffect = new Map<string, typeof rows>();
      for (const row of rows.filter((entry) => entry.family === family)) {
        const key = effects.map((effect) => row.effects[effect]).join(",");
        const group = byEffect.get(key);
        if (group) group.push(row);
        else byEffect.set(key, [row]);
      }
      return { family, groups: [...byEffect.values()] };
    });
  });
  return (
    <Collapse
      class="expertise"
      title={
        <strong>
          <Compass size={18} />
          {t("expertise.title")} · {title()}
        </strong>
      }
    >
      <p>{t("expertise.how")}</p>
      <Show when={profile().lead} fallback={<p>{t("expertise.balanced")}</p>}>
        <p>{summary()}</p>
        <Show when={profile().combo}>
          {(combo) => (
            <p>
              {t("expertise.combined", {
                first: t(`expertise.family.${combo().a}`),
                second: t(`expertise.family.${combo().b}`),
                effect: t(`expertise.effect.${combo().bonus}`),
              })}
            </p>
          )}
        </Show>
        <p>{t("expertise.rates")}</p>
        <div class="expertise-fields">
          <For each={groups()}>
            {(group) => (
              <section>
                <h2>{t(`expertise.family.${group.family}`)}</h2>
                <For each={group.groups}>
                  {(rows) => (
                    <div class="py-1">
                      <p>{rows.map(({ tag }) => t(`expertise.field.${tag}`)).join(" · ")}</p>
                      <Changes
                        entries={effects
                          .filter((key) => rows[0].effects[key] !== 0)
                          .map((key) => {
                            const value = rows[0].effects[key];
                            const change = key === "learning" || key === "stamina" ? -value : value;
                            return {
                              label: t(`expertise.effect.${key}`) + " " + formatPriceChange(change),
                              positive: value > 0,
                            };
                          })}
                      />
                    </div>
                  )}
                </For>
              </section>
            )}
          </For>
        </div>
      </Show>
    </Collapse>
  );
}
