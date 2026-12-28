import { type CareerPath } from "../../progression/data";
import { Download, Shield, ShieldCheck } from "lucide-solid";
import { createSignal, For, Show } from "solid-js";
import { crests, foundingRecord } from "../../economy/campaign";
import { nightLineEnding } from "../../economy/story";
import type { Technology } from "../../economy/knowledge";
import { t } from "../../i18n/game";
import { district, settings } from "../../routes/game/state";
import { Button } from "../../ui-kit/Button";
import { Hint } from "../../ui-kit/Hint";
import { Dialog } from "../../ui-kit/Dialog";
import { Field } from "../../ui-kit/Field";
import { Panel } from "../../ui-kit/Panel";
import { Select } from "../../ui-kit/Select";
import { TextInput } from "../../ui-kit/TextInput";
import { formatMoney } from "./format";

const campaign = () => district.state().campaign;

const record = ({ deliveries, landmarks, medals }: ReturnType<typeof foundingRecord>) =>
  t("home.record", { deliveries, landmarks, medals });

export function Successor(props: { close: () => void; start: (handoff: () => void, path: CareerPath | null) => void }) {
  const [name, rename] = createSignal(t("home.firstName"));
  const honors = district.state().work.honors;
  const [skill, teach] = createSignal<CareerPath | null>(honors[0] ?? null);
  const books = district.academy().books;
  const [book, select] = createSignal<Technology | null>(books[0] ?? null);
  return (
    <Dialog open={true} onOpenChange={props.close} class="w-96">
      <form
        class="grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          props.start(district.succession(name().trim(), book()), skill());
        }}
      >
        <h2>{t("home.next")}</h2>
        <p>{t("home.heirText", { grant: formatMoney(district.nextLegacy() * 50) })}</p>
        <Field label={t("home.heir")}>
          <TextInput required maxlength={24} value={name()} onInput={(e) => rename(e.currentTarget.value)} />
        </Field>
        <Show when={honors.length}>
          <Field label={t("work.mentor")}>
            <Select
              value={skill() ?? ""}
              options={[
                { value: "", label: t("work.fresh") },
                ...honors.map((id) => ({ label: t(`progression.node.title.${id}`), value: id })),
              ]}
              onChange={(e) => teach((e.currentTarget.value || null) as CareerPath | null)}
            />
          </Field>
          <small>{t("work.mentorText")}</small>
        </Show>
        <Show when={books.length} fallback={<small>{t("home.library")}</small>}>
          <Field label={t("home.pick")}>
            <Select
              value={book() ?? ""}
              options={books.map((id) => ({ label: t(`school.tech.${id}`), value: id }))}
              onChange={(e) => select(e.currentTarget.value as Technology)}
            />
          </Field>
        </Show>
        <Button type="submit" variant={name().trim() ? "primary" : "secondary"} disabled={!name().trim()}>
          {t("home.succeed")}
        </Button>
        <Button type="button" onClick={props.close}>
          {t("city.cancel")}
        </Button>
      </form>
    </Dialog>
  );
}

async function postcard() {
  const city = district.state();
  const data = foundingRecord(city, settings.seed());
  const image = new Image();
  image.src = "/capital-city.webp";
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 1600;
  canvas.height = 900;
  const c = canvas.getContext("2d")!;
  c.drawImage(image, 0, 0, 1600, 900);
  const shade = c.createLinearGradient(0, 0, 900, 0);
  shade.addColorStop(0, "#041325");
  shade.addColorStop(0.6, "#061524d8");
  shade.addColorStop(1, "#08172900");
  c.fillStyle = shade;
  c.fillRect(0, 0, 900, 900);
  c.strokeStyle = "#f5ba66";
  c.lineWidth = 2;
  for (const inset of [26, 32]) c.strokeRect(inset, inset, 1600 - 2 * inset, 900 - 2 * inset);
  const line = (s: string, y: number, font: string, color = "#ffedc3") => {
    c.font = font;
    c.fillStyle = color;
    c.fillText(s, 98, y, 640);
  };
  line(t("app.title").toUpperCase(), 178, "bold 86px Georgia");
  line(t(`home.mode.${city.campaign.mode}`).toUpperCase(), 245, "bold 32px sans-serif", "#ffbe59");
  line(t("home.current", { name: data.name, number: data.generation }), 335, "32px Georgia");
  const rows = [
    [t("home.total"), formatMoney(data.revenue)],
    [t("work.paid"), formatMoney(data.wages)],
    [t("work.stamps"), data.honors.length],
    [t("saves.cycle"), city.cycle],
    [t("saves.worldSeed"), data.seed],
  ];
  rows.forEach(([label, value], i) => line(label + "   " + value, 439 + i * 56, "bold 31px sans-serif"));
  line(record(data), 791, "bold 29px sans-serif", "#ffbe59");
  const a = document.createElement("a");
  a.download = "Capital-City-" + data.seed + ".png";
  a.href = canvas.toDataURL("image/png");
  a.click();
}

export function Postcard() {
  const [error, setError] = createSignal(false);
  return (
    <>
      <Button onClick={() => void postcard().catch(() => setError(true))}>
        <Download size={16} />
        {t("home.card")}
      </Button>
      <Show when={error()}>
        <small role="alert">{t("home.cardError")}</small>
      </Show>
    </>
  );
}

export function FamilyAlbum() {
  return (
    <Panel class="family-album" title={t("home.history")} bodyClass="grid gap-3">
      <b>{t("home.current", { name: campaign().name, number: campaign().generation })}</b>
      <span>{t(`home.mode.${campaign().mode}`)}</span>
      <Show when={campaign().inherited}>
        {(id) => <small>{t("home.book", { title: t(`school.tech.${id()}`) })}</small>}
      </Show>
      <Show when={nightLineEnding(district.state().work.story)}>
        {(ending) => <small>{t("night.album", { ending: t(`night.ending.${ending()}`) })}</small>}
      </Show>
      <div class="grid gap-2">
        <div class="flex items-center gap-2">
          <h3 class="reward">
            {t("crest.title")} · {district.crests().length}/{crests.length}
          </h3>
          <Hint label={t("crest.title")}>
            <small class="text-text-secondary">{t("crest.hint")}</small>
            <For each={crests}>
              {(id) => {
                const active = () => district.crests().includes(id);
                return (
                  <div class="grid gap-1 border-t border-border pt-2">
                    <div class="line" classList={{ reward: active() }}>
                      <b class="flex items-center gap-2">
                        <Show when={active()} fallback={<Shield size={16} />}>
                          <ShieldCheck size={16} />
                        </Show>
                        {t(`crest.${id}`)}
                      </b>
                      <small>{t(active() ? "crest.active" : "crest.locked")}</small>
                    </div>
                    <small>{t(`crest.${id}.detail`)}</small>
                  </div>
                );
              }}
            </For>
          </Hint>
        </div>
        <For each={district.crests()}>
          {(id) => (
            <b class="reward flex items-center gap-2">
              <ShieldCheck size={16} /> {t(`crest.${id}`)}
            </b>
          )}
        </For>
      </div>
      <Postcard />
      <For each={campaign().ancestors}>
        {(a) => (
          <div class="grid gap-1">
            <strong>{t("home.current", { name: a.name, number: a.generation })}</strong>
            <small>{record(a)}</small>
            <Show when={a.ending}>
              {(ending) => <small>{t("night.album", { ending: t(`night.ending.${ending()}`) })}</small>}
            </Show>
            <small>
              {t("work.paid")} · {formatMoney(a.wages)}
            </small>
            <For each={a.honors}>{(id) => <small class="reward">{t(`progression.node.title.${id}`)}</small>}</For>
            <small>
              {formatMoney(a.revenue)} · {t("saves.worldSeed")} {a.seed}
            </small>
          </div>
        )}
      </For>
      <Show when={campaign().ancestors.length}>
        <small>{t("home.last")}</small>
      </Show>
    </Panel>
  );
}
