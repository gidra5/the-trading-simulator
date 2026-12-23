import { BookOpen, GraduationCap, Check, Award, ChevronRight } from "lucide-solid";
import { For, Show } from "solid-js";
import { district, actor } from "../../routes/game/state";
import { research, techs, thresholds } from "../../economy/knowledge";
import { t } from "../../i18n/game";
import { Button } from "../../ui-kit/Button";
import { formatMoney } from "./format";
const { academy, learned, offered } = district;

export function Academy() {
  const tutorLeft = () => academy().tutorUntil - district.state().cycle;
  return (
    <div class="academy">
      <Show when={offered().length}>
        <h2>
          <Award size={20} />
          {t("school.perks", { amount: formatMoney(thresholds[academy().perks.length]) })}
        </h2>
        <p>{t("school.pick")}</p>
        <div class="opportunities">
          <For each={offered()}>
            {(p) => (
              <Button onClick={() => district.selectPerk(p)}>
                <strong>{t(`school.perk.${p}`)}</strong>
                <span>{t(`school.effect.${p}`)}</span>
              </Button>
            )}
          </For>
        </div>
      </Show>
      <For each={academy().perks}>
        {(p) => (
          <div class="line">
            <strong>
              <Award size={15} />
              {t(`school.perk.${p}`)}
            </strong>
            <small>{t(`school.effect.${p}`)}</small>
          </div>
        )}
      </For>
      <Show when={district.state().deliveries >= 5}>
        <h2>
          <GraduationCap size={21} />
          {t("school.title")}
        </h2>
        <div class="line">
          <strong class="reward">{t("school.points", { count: academy().points })}</strong>
          <Button
            size="sm"
            disabled={tutorLeft() > 0 || actor.inventory.resources().Money < 250}
            onClick={district.tutor}
          >
            {tutorLeft() > 0 ? t("school.session", { count: tutorLeft() }) : t("school.tutor")}
          </Button>
        </div>
        <p>{t("school.hint")}</p>
        <Show when={learned("library")}>
          <p>{t("school.library", { amount: formatMoney(district.perk("endowment") ? 28 : 14) })}</p>
        </Show>
        <div class="tech-lines">
          <For each={techs}>
            {(tech) => {
              const { prior, points } = research[tech];
              return (
                <article classList={{ known: learned(tech) }}>
                  <div>
                    <strong>
                      <Show when={learned(tech)} fallback={<BookOpen size={16} />}>
                        {" "}
                        <Check size={16} />
                      </Show>
                      {t(`school.tech.${tech}`)}
                    </strong>
                    <p>{t(`school.benefit.${tech}`)}</p>
                  </div>
                  <Show
                    when={!learned(tech)}
                    fallback={
                      <Show when={learned("library")}>
                        <Show when={!academy().books.includes(tech)} fallback={<small>{t("school.printed")}</small>}>
                          <Button size="sm" disabled={academy().points < 40} onClick={() => district.publish(tech)}>
                            {t("school.book")}
                          </Button>
                        </Show>
                      </Show>
                    }
                  >
                    <Show
                      when={!prior || learned(prior)}
                      fallback={
                        <small>
                          <ChevronRight size={14} />
                          {t("school.need", { name: t(`school.tech.${prior!}`) })}
                        </small>
                      }
                    >
                      <Button size="sm" disabled={academy().points < points} onClick={() => district.learn(tech)}>
                        {t("school.buy", { count: points })}
                      </Button>
                    </Show>
                  </Show>
                </article>
              );
            }}
          </For>
        </div>
      </Show>
    </div>
  );
}
