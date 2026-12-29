import { Hint } from "../../ui-kit/Hint";
import { ArrowLeft, ArrowRight, BookOpen, Dices, Map, Play, UsersRound } from "lucide-solid";
import { createSignal, For, Match, onCleanup, onMount, Show, Switch } from "solid-js";
import { challenges, modes, type Mode } from "../../economy/campaign";
import { t } from "../../i18n/game";
import { createRngSeed, validRngSeed } from "../../rng";
import { district, settings } from "../../routes/game/state";
import { Button } from "../../ui-kit/Button";
import { confirmAction } from "../../ui-kit/confirmAction";
import { CityPoster, Skyline } from "../../ui-kit/CityPoster";
import { Field } from "../../ui-kit/Field";
import { TextInput } from "../../ui-kit/TextInput";
import { LanguagePicker } from "./LanguagePicker";
import { bestFinish } from "./challengeRecords";
import { formatAmount } from "./format";
import "./title.css";

const campaign = () => district.state().campaign;
const rule = (mode: Mode) => {
  const goal = challenges[mode];
  if (!goal) return t(`home.rule.${mode}`);
  return t(`home.rule.${mode}`, {
    target: goal.target,
    snow: challenges.winter.snow,
    prosperity: challenges.commons.prosperity,
    worth: formatAmount(challenges.freeport.target),
  });
};

export function Title(props: {
  worlds: () => void;
  resume: () => void;
  start: (mode: Mode, seed: number, name: string) => void;
}) {
  const [page, go] = createSignal<"main" | "setup" | "guide">("main");
  const [mode, select] = createSignal<Mode>("classic");
  const [name, rename] = createSignal<string>();
  const [seed, setSeed] = createSignal(String(campaign().started ? createRngSeed() : settings.seed()));
  const dailySeed = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  const chosen = () => (mode() === "rush" ? dailySeed : seed());
  const validSeed = () => validRngSeed(chosen());
  const back = () => go("main");
  const begin = async () => {
    if (campaign().started && !(await confirmAction(t("home.replace"), true))) return;
    props.start(mode(), Number(chosen()), name()?.trim() || t("home.default"));
  };
  onMount(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || (e.target as Element).closest?.("[role=dialog]")) return;
      if (page() !== "main") back();
      else if (campaign().started) props.resume();
    };
    window.addEventListener("keydown", escape);
    onCleanup(() => window.removeEventListener("keydown", escape));
  });
  return (
    <div class="game-title">
      <CityPoster>
        <Switch>
          <Match when={page() === "main"}>
            <div class="marquee">
              <div class="brass-rule">
                <Skyline />
              </div>
              <h1 aria-label={t("app.title")}>
                {t("home.title1")}
                <span>{t("home.title2")}</span>
              </h1>
              <div class="brass-rule">
                <span>◆</span>
              </div>
              <Show when={campaign().started}>
                <p>{t("home.current", { name: campaign().name, number: campaign().generation })}</p>
              </Show>
              <nav>
                <Button
                  class="play-city"
                  variant="primary"
                  onClick={() =>
                    campaign().started ? props.resume() : props.start("classic", settings.seed(), t("home.default"))
                  }
                >
                  <Play size={16} fill="currentColor" />
                  {t(campaign().started ? "home.resume" : "home.start")}
                </Button>
                <Button onClick={() => go("setup")}>
                  <Map size={19} />
                  {t(campaign().started ? "home.new" : "home.setup")}
                </Button>
                <Button onClick={props.worlds}>
                  <UsersRound size={19} />
                  {t("partners.lobby")}
                </Button>
                <Button onClick={() => go("guide")}>
                  <BookOpen size={19} />
                  {t("home.guide")}
                </Button>
              </nav>
              <LanguagePicker />
            </div>
          </Match>
          <Match when={page() === "setup"}>
            <form
              class="city-program"
              onSubmit={(e) => {
                e.preventDefault();
                if (validSeed()) void begin();
              }}
            >
              <Button type="button" variant="ghost" size="sm" onClick={back}>
                <ArrowLeft size={16} />
                {t("home.back")}
              </Button>
              <div class="line">
                <h2>{t("home.setup")}</h2>
                <Hint label={t("home.setup")}>
                  <For each={modes}>
                    {(m) => (
                      <p>
                        <strong>{t(`home.mode.${m}`)}</strong>
                        <br />
                        {rule(m)}
                      </p>
                    )}
                  </For>
                  <p>
                    <strong>{t("home.seed")}</strong>
                    <br />
                    {t("home.seedHint")}
                  </p>
                </Hint>
              </div>
              <div class="scenario-grid">
                <For each={modes}>
                  {(m) => (
                    <Button type="button" class="mode-pick" aria-pressed={mode() === m} onClick={() => select(m)}>
                      <b>{t(`home.mode.${m}`)}</b>
                      <Show when={challenges[m]}>
                        {(goal) => (
                          <span class="mode-deadline">
                            {t("home.terms", { cycles: goal().cycles, prize: formatAmount(goal().prize) })}
                          </span>
                        )}
                      </Show>
                    </Button>
                  )}
                </For>
              </div>
              <div class="founder-fields">
                <Field label={t("home.founder")}>
                  <TextInput
                    maxlength={24}
                    value={name() ?? t("home.default")}
                    onInput={(e) => rename(e.currentTarget.value)}
                  />
                </Field>
                <Field label={t("home.seed")}>
                  <TextInput
                    inputmode="numeric"
                    pattern="[0-9]+"
                    required
                    maxlength={10}
                    value={chosen()}
                    readOnly={mode() === "rush"}
                    onInput={(e) => setSeed(e.currentTarget.value)}
                  />
                </Field>
                <Button
                  type="button"
                  aria-label={t("home.random")}
                  disabled={mode() === "rush"}
                  onClick={() => setSeed(String(createRngSeed()))}
                >
                  <Dices size={17} />
                </Button>
              </div>
              <Show when={challenges[mode()]}>
                <p class="selected-objective" aria-live="polite">
                  {rule(mode())}
                </p>
              </Show>
              <div class="scenario-best" aria-live="polite">
                <Show when={challenges[mode()] && bestFinish(mode(), Number(chosen()))}>
                  {(cycle) => t("home.best", { cycle: cycle() })}
                </Show>
              </div>
              <Button
                type="submit"
                class="play-city"
                variant={validSeed() ? "primary" : "secondary"}
                disabled={!validSeed()}
              >
                {t("home.open")}
                <ArrowRight size={17} />
              </Button>
            </form>
          </Match>
          <Match when={page() === "guide"}>
            <div class="city-program">
              <h2>{t("home.guide")}</h2>
              <For each={["build", "career", "work", "grow", "keys"] as const}>
                {(k) => (
                  <section>
                    <h3>{t(`home.guide.${k}`)}</h3>
                    <p>{t(`home.help.${k}`)}</p>
                  </section>
                )}
              </For>
              <Button onClick={back}>
                <ArrowLeft size={18} />
                {t("home.back")}
              </Button>
            </div>
          </Match>
        </Switch>
      </CityPoster>
    </div>
  );
}
