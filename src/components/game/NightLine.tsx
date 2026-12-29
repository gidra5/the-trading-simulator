import { BadgeCheck, Clock3, Handshake, TrainFront, Users } from "lucide-solid";
import { createSignal, For, Show } from "solid-js";
import { Dynamic } from "solid-js/web";
import { jobSkills } from "../../economy/jobs";
import { cycleMs } from "../../economy/district";
import { chapters, nightLineEnding, type createStory } from "../../economy/story";
import { ProgressionNode, type CareerPath } from "../../progression/data";
import { t } from "../../i18n/game";
import { actor, district } from "../../routes/game/state";
import { Button } from "../../ui-kit/Button";
import { Collapse } from "../../ui-kit/Collapse";
import { Field } from "../../ui-kit/Field";
import { Select } from "../../ui-kit/Select";
import { formatMoney } from "./format";
import "./night-line.css";

type Guide = ReturnType<typeof createStory>;
type Task = Parameters<Guide["terms"]>[0];
const amount = (task: Task, n: number) => (task === "Investment" ? formatMoney(n / 100) : String(n));
const cycle = () => district.state().cycle;

type StoryProps = { guide: Guide };
const requirements: Partial<Record<Task, ProgressionNode>> = {
  ...jobSkills,
  Engineering: ProgressionNode.Auctions,
  Science: ProgressionNode.Library,
  Government: ProgressionNode.Legislation,
};

function Choices(props: StoryProps) {
  const g = props.guide;
  const available = (task: Task) => {
    const skill = requirements[task];
    return !skill || actor.progression.isComplete(skill);
  };
  const paths = () => g.paths().filter(available);
  const [chosen, setChosen] = createSignal<CareerPath>(paths()[0]);
  const path = () => (paths().includes(chosen()) ? chosen() : paths()[0]);
  return (
    <>
      <div class="night-choices">
        <For each={["local", "express"] as const}>
          {(route) => {
            const task = () => (route === "local" ? g.local() : path());
            const terms = () => g.terms(task());
            return (
              <Show when={route === "local" ? available(g.local()) : paths().length}>
                <div data-route={route}>
                  <span class="kicker">
                    <Dynamic component={route === "local" ? Users : Handshake} size={15} />
                    {t(`night.${route}`)}
                  </span>
                  <h4>{t(`night.choice.${g.chapter()}.${route}`)}</h4>
                  <Show when={route === "express" && paths().length > 1}>
                    <Field label={t("night.license")}>
                      <Select
                        value={path()}
                        options={paths().map((id) => ({ value: id, label: t(`progression.node.title.${id}`) }))}
                        onChange={(event) => setChosen(event.currentTarget.value as CareerPath)}
                      />
                    </Field>
                  </Show>
                  <div class="line flex-wrap">
                    <strong>{t(`night.task.${task()}`)}</strong>
                    <b>{t("night.goal", { target: amount(task(), terms().target) })}</b>
                  </div>
                  <small>
                    <Clock3 size={14} />
                    {terms().cycles
                      ? t("night.time", { cycles: terms().cycles, seconds: (terms().cycles * cycleMs) / 1000 })
                      : t("night.untimed")}
                  </small>
                  <p>{t(`night.bonus.${g.chapter()}.${route}`)}</p>
                  <Button size="sm" onClick={() => g.accept(task())}>
                    {t(`night.route.${route}`)} <b>+{formatMoney(terms().prize)}</b>
                  </Button>
                </div>
              </Show>
            );
          }}
        </For>
      </div>
      <small>{t("night.start")}</small>
    </>
  );
}

export function NightLine(props: StoryProps & { quiet: boolean }) {
  const g = props.guide;
  const data = g.story;
  const count = () => data().finished.length;
  const ending = () => nightLineEnding(data());
  const lead = () => {
    const result = ending();
    if (result) return t(`night.ending.${result}`);
    const active = data().active;
    if (active) {
      if (g.fulfilled(active)) return t("night.secured");
      return amount(active.task, g.value(active)) + " / " + amount(active.task, g.terms(active.task).target);
    }
    return t("night.issue", { number: count() + 1 });
  };
  const plot = () => {
    const chapter = g.chapter();
    if (chapter === "platform") return t("night.plot.platform");
    return t(`night.plot.${chapter}.${data().finished.at(-1)!}`);
  };
  return (
    <Collapse
      class="night-line"
      open={!!data().active || g.canAid()}
      badge={g.canSignOff() || g.canAid() ? { tone: "ready" } : null}
      description={g.canSignOff() ? t("night.secured") : g.canAid() ? t("night.relief") : undefined}
      title={
        <span class="night-heading">
          <TrainFront size={18} />
          {t("night.title")}
          <span>{lead()}</span>
        </span>
      }
    >
      <div class="night-edition">
        <header class="line">
          <span class="kicker">{t("night.edition")}</span>
          <div class="night-track" aria-hidden="true">
            <For each={chapters}>
              {(_, i) => <i classList={{ served: i() < count(), upcoming: i() === count() }} />}
            </For>
          </div>
        </header>
        <Show
          when={ending()}
          fallback={
            <Show
              when={g.available()}
              fallback={<p class="night-deck">{t("night.next", { cycles: Math.max(0, data().next - cycle()) })}</p>}
            >
              <div class="line flex-wrap">
                <h3>{t(`night.entry.${g.chapter()}`)}</h3>
                <b class="night-stamp">{t(`night.mood.${g.mood()}`)}</b>
              </div>
              <p class="night-deck">{plot()}</p>
              <Show when={g.canAid()}>
                <div class="line flex-wrap">
                  <Button size="sm" variant={props.quiet || g.canSignOff() ? "secondary" : "primary"} onClick={g.aid}>
                    {t("night.relief")}
                  </Button>
                  <small>{t("night.assist")}</small>
                </div>
              </Show>
              <Show
                when={data().active}
                fallback={
                  <>
                    <p>{data().late ? t("night.late") : t(`night.notice.${g.mood()}`)}</p>
                    <Choices {...props} />
                  </>
                }
              >
                {(a) => {
                  const task = () => a().task;
                  const terms = () => g.terms(task());
                  return (
                    <div class="night-assignment">
                      <div class="line flex-wrap">
                        <strong>{t(`night.choice.${g.chapter()}.${terms().route}`)}</strong>
                        <small>
                          {g.fulfilled(a())
                            ? t("night.secured")
                            : a().due
                              ? t("night.timer", { seconds: Math.max(0, ((a().due - cycle()) * cycleMs) / 1000) })
                              : t("night.untimed")}
                        </small>
                      </div>
                      <div class="line flex-wrap">
                        <span>{t(`night.task.${task()}`)}</span>
                        <b>
                          {amount(task(), g.value(a()))} / {amount(task(), terms().target)}
                        </b>
                      </div>
                      <progress aria-label={t(`night.task.${task()}`)} value={g.value(a())} max={terms().target} />
                      <div class="line flex-wrap">
                        <p>{t(`night.bonus.${g.chapter()}.${terms().route}`)}</p>
                        <Button
                          variant={g.canSignOff() && !props.quiet ? "primary" : "secondary"}
                          size="sm"
                          attention={g.canSignOff() && !props.quiet ? "ready" : undefined}
                          disabled={!g.canSignOff()}
                          onClick={g.signOff}
                        >
                          {t("night.collect", { amount: formatMoney(terms().prize) })}
                        </Button>
                      </div>
                      <Show when={g.fulfilled(a()) && !g.canSignOff()}>
                        <small>{t("night.bankWait")}</small>
                      </Show>
                    </div>
                  );
                }}
              </Show>
            </Show>
          }
        >
          {(id) => (
            <>
              <h3>{t(`night.ending.${id()}`)}</h3>
              <p class="night-deck">{t(`night.final.${id()}`)}</p>
              <small>{t("night.legacy")}</small>
            </>
          )}
        </Show>
        <Show when={count()}>
          <footer>
            <span class="kicker">{t("night.record")}</span>
            <For each={data().finished}>
              {(route, i) => (
                <div>
                  <BadgeCheck size={16} />
                  <span>
                    <b>{t(`night.choice.${chapters[i()]}.${route}`)}</b> · {t(`night.bonus.${chapters[i()]}.${route}`)}
                  </span>
                </div>
              )}
            </For>
          </footer>
        </Show>
      </div>
    </Collapse>
  );
}
