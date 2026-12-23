import { KeyRound, TrainFront, ArrowLeft, Plus, ChevronRight, RefreshCw } from "lucide-solid";
import { createSignal, For, Show } from "solid-js";
import { t } from "../i18n/game";
import { Button } from "../ui-kit/Button";
import { Field } from "../ui-kit/Field";
import { TextInput } from "../ui-kit/TextInput";
import { CityPoster, Skyline } from "../ui-kit/CityPoster";
import { connectCity } from "./session";
import { Partnership } from "./Partnership";
import "./partners.css";

export default function PartnersPage() {
  const session = connectCity();
  const [code, write] = createSignal("");
  const normalized = () => code().toUpperCase().replace(/[-\s]/g, "");
  return (
    <Show
      when={session.room() && session.city()}
      fallback={
        <main class="game-title">
          <CityPoster>
            <div class="city-program union-lobby">
              <Button variant="ghost" size="sm" onClick={() => location.assign("/game")}>
                <ArrowLeft size={16} />
                {t("partners.home")}
              </Button>
              <div class="brass-rule">
                <Skyline />
              </div>
              <h1>{t("partners.title")}</h1>
              <p>{t("partners.about")}</p>
              <Show when={session.rooms().length}>
                <strong class="line">
                  <TrainFront size={16} />
                  {t("partners.resume")}
                </strong>
                <div class="union-resume">
                  <For each={session.rooms()}>
                    {(room) => (
                      <Button
                        disabled={session.busy()}
                        onClick={() => session.send({ op: "sync", id: room.id, version: -1 })}
                      >
                        <i data-seat={room.seat} />
                        <span>{t("partners.summary", { seed: room.seed, count: room.deliveries })}</span>
                        <ChevronRight size={16} />
                      </Button>
                    )}
                  </For>
                </div>
              </Show>
              <Button
                variant="primary"
                class="play-city"
                disabled={!session.linked() || session.busy()}
                onClick={() => session.send({ op: "create" })}
              >
                <Plus size={18} />
                {t("partners.create")}
              </Button>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (normalized().length === 16) void session.send({ op: "join", code: normalized() });
                }}
              >
                <Field label={t("partners.code")}>
                  <TextInput
                    autocomplete="off"
                    placeholder="0000-0000-0000-0000"
                    maxlength={24}
                    value={code()}
                    onInput={(e) => write(e.currentTarget.value)}
                  />
                </Field>
                <Button type="submit" disabled={!session.linked() || session.busy() || normalized().length !== 16}>
                  <KeyRound size={15} />
                  {t("partners.join")}
                </Button>
              </form>
              <Show when={session.error()}>{(error) => <p role="alert">{t(`partners.error.${error()}`)}</p>}</Show>
              <Show when={!session.linked() && !session.busy()}>
                <Button onClick={session.lobby}>
                  <RefreshCw size={15} />
                  {t("partners.retry")}
                </Button>
              </Show>
              <small>{t("partners.privacy")}</small>
            </div>
          </CityPoster>
        </main>
      }
    >
      <Partnership session={session} />
    </Show>
  );
}
