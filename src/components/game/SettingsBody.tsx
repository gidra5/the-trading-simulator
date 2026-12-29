import { Hint } from "../../ui-kit/Hint";
import { LanguagePicker } from "./LanguagePicker";
import { Chronicle } from "./Chronicle";
import { WorldSettings } from "../../partners/WorldSettings";
import { online } from "../../partners/online";
import { Download, FolderOpen, RotateCcw, Save, Upload, UsersRound } from "lucide-solid";
import { For, Show, type Component } from "solid-js";
import { locale, t } from "../../i18n/game";
import { priceScaleKinds, quotePriceKinds, type PriceScaleKind, type QuotePriceKind } from "../../market";
import { ProgressionNode } from "../../progression/data";
import { gameSaves } from "../../routes/game/saves";
import { actor, settings } from "../../routes/game/state";
import { HistogramNormalization } from "../../settings/settings";
import { encodings, extensions, type StoreEncoding } from "../../storage/interface";
import { Button } from "../../ui-kit/Button";
import { confirmAction } from "../../ui-kit/confirmAction";
import { Checkbox } from "../../ui-kit/Checkbox";
import { Collapse } from "../../ui-kit/Collapse";
import { Field } from "../../ui-kit/Field";
import { Panel } from "../../ui-kit/Panel";
import { Range } from "../../ui-kit/Range";
import { Select } from "../../ui-kit/Select";
import { TextInput } from "../../ui-kit/TextInput";

const checkboxFieldClass = "flex! items-center justify-between gap-3";
const help = "font-body-primary-sm-rg text-text-secondary";
const intervals = [15, 30, 60, 180, 300] as const;
const reset = async () => {
  if (await confirmAction(t("saves.resetConfirm"), true)) void gameSaves.reset();
};
const volumeControls = [
  { channel: "master", get: settings.masterVolume, set: settings.setMasterVolume },
  { channel: "music", get: settings.musicVolume, set: settings.setMusicVolume },
  { channel: "effects", get: settings.effectsVolume, set: settings.setEffectsVolume },
] as const;
const setEncoding = (encoding: StoreEncoding) => {
  settings.setAutosaveEncoding(encoding);
  settings.setAutosaveFileName((name) => name.replace(/\.(json|bin)$/, "") + "." + extensions[encoding]);
};

export const SettingsBody: Component<{ worlds: () => void; quiet: boolean }> = (props) => {
  const canSave = () => !!gameSaves.checkpoint() && !gameSaves.busy();
  const lastSaved = () => {
    const date = settings.lastSaveAt();
    return date ? new Date(date).toLocaleString(locale()) : t("settings.saveLoad.neverSaved");
  };
  const priceScaleOptions = () => priceScaleKinds.map((value) => ({ value, label: t(`settings.scale.${value}`) }));
  const quotePriceKindOptions = () =>
    quotePriceKinds.map((value) => ({ value, label: t(`settings.quotePriceKind.${value}`) }));
  const normalizationOptions = () =>
    [HistogramNormalization.Linear, HistogramNormalization.Logarithmic].map((value) => ({
      value,
      label: t(`settings.normalization.${value}`),
    }));
  return (
    <div class="h-full overflow-auto p-4">
      <div class="mx-auto grid max-w-5xl gap-4">
        <div class="line flex-wrap">
          <LanguagePicker />
          <Show when={!online.seat()}>
            <Button onClick={props.worlds} aria-haspopup="dialog">
              <UsersRound size={17} aria-hidden="true" />
              {t("partners.title")}
            </Button>
          </Show>
        </div>
        <Show when={online.seat()}>
          <WorldSettings quiet={props.quiet} />
        </Show>
        <Show when={!online.seat()}>
          <Panel
            title={t("saves.checkpoint")}
            bodyClass="grid gap-4"
            actions={<Hint label={t("saves.checkpoint")}>{t("saves.checkpointHint")}</Hint>}
          >
            <div class="flex flex-wrap gap-2">
              <Button
                variant={canSave() && !props.quiet ? "primary" : "secondary"}
                onClick={gameSaves.save}
                disabled={!canSave()}
              >
                <Save aria-hidden="true" class="h-4 w-4" />
                {t("settings.saveLoad.save")}
              </Button>
              <Button onClick={gameSaves.load} disabled={!canSave()}>
                <FolderOpen aria-hidden="true" class="h-4 w-4" />
                {t("settings.saveLoad.load")}
              </Button>
            </div>
            <div class="flex flex-wrap items-center gap-4 rounded bg-surface-secondary p-3">
              <Field label={t("settings.features.autosave")} class={checkboxFieldClass}>
                <Checkbox
                  checked={settings.autosaveEnabled()}
                  onInput={(e) => gameSaves.toggle(e.currentTarget.checked)}
                />
              </Field>
              <Show when={settings.autosaveEnabled()}>
                <Field class={checkboxFieldClass} label={t("saves.every")}>
                  <Select
                    value={String(settings.autosaveIntervalMinutes() * 60)}
                    options={intervals.map((seconds) => ({
                      value: String(seconds),
                      label: t(`saves.interval.${seconds}`),
                    }))}
                    onChange={(e) => settings.setAutosaveIntervalMinutes(Number(e.currentTarget.value) / 60)}
                  />
                </Field>
              </Show>
              <span class={help}>{t("settings.saveLoad.lastSaved", { date: lastSaved() })}</span>
            </div>
            <Show when={gameSaves.warning()}>
              <div role="alert" class="flex flex-wrap items-center gap-3 text-warning">
                {gameSaves.warning()}
                <Show when={gameSaves.damaged()}>
                  <Button variant="danger" onClick={gameSaves.recover}>
                    {t("saves.resume")}
                  </Button>
                </Show>
              </div>
            </Show>
            <Show when={gameSaves.message()}>
              <p class="font-body-primary-sm-rg break-words text-accent-primary" role="status">
                {gameSaves.message()}
              </p>
            </Show>
          </Panel>
        </Show>
        <div
          class="grid items-start gap-4"
          style={{ "grid-template-columns": "repeat(auto-fit, minmax(min(100%, 20rem), 1fr))" }}
        >
          <Show when={!online.seat()}>
            <Panel
              title={t("saves.files")}
              actions={<Hint label={t("saves.files")}>{t("saves.fileHelp")}</Hint>}
              bodyClass="grid gap-3"
            >
              <div class="flex flex-wrap gap-2">
                <Button disabled={gameSaves.busy()} onClick={gameSaves.exportFile}>
                  <Download aria-hidden="true" class="h-4 w-4" />
                  {t("settings.importExport.export")}
                </Button>
                <Button disabled={gameSaves.busy()} onClick={gameSaves.importFile}>
                  <Upload aria-hidden="true" class="h-4 w-4" />
                  {t("settings.importExport.import")}
                </Button>
              </div>
              <Collapse title={t("saves.options")} class="bg-surface-secondary">
                <div class="grid gap-3">
                  <Field label={t("settings.autosave.fileName")}>
                    <TextInput
                      value={settings.autosaveFileName()}
                      onChange={(e) => {
                        const name = e.currentTarget.value.trim().replace(/[\\/]/g, "-") || "capital-city";
                        settings.setAutosaveFileName(name);
                        setEncoding(settings.autosaveEncoding());
                        e.currentTarget.value = settings.autosaveFileName();
                      }}
                    />
                  </Field>
                  <Field label={t("settings.autosave.encoding")}>
                    <Select
                      options={encodings.map((value) => ({ value, label: t(`storage.serializer.${value}`) }))}
                      value={settings.autosaveEncoding()}
                      onChange={(e) => setEncoding(e.currentTarget.value as StoreEncoding)}
                    />
                  </Field>
                  <Show when={"showDirectoryPicker" in window}>
                    <div class="flex flex-wrap gap-2">
                      <For each={["write", "read"] as const}>
                        {(action) => (
                          <Button disabled={gameSaves.busy()} onClick={() => void gameSaves.folder(action)}>
                            {t(`saves.folder.${action}`)}
                          </Button>
                        )}
                      </For>
                    </div>
                  </Show>
                </div>
              </Collapse>
            </Panel>
          </Show>
          <Panel title={t("settings.panels.audio")} bodyClass="grid gap-4">
            <For each={volumeControls}>
              {(item) => (
                <Field label={t(`settings.audio.${item.channel}`)} class="grid-cols-[5rem_1fr] items-center">
                  <div class="flex min-w-0 items-center gap-3">
                    <Range class="min-w-0 flex-1" max={100} min={0} value={item.get()} onChange={item.set} />
                    <span class="font-mono-primary-xs-rg w-10 text-right text-text-primary">
                      {Math.round(item.get())}%
                    </span>
                  </div>
                </Field>
              )}
            </For>
          </Panel>
        </div>
        <Show when={actor.progression.isComplete(ProgressionNode.Trading)}>
          <Panel title={t("settings.panels.marketDisplay")}>
            <div
              class="grid gap-4"
              style={{ "grid-template-columns": "repeat(auto-fit, minmax(min(100%, 15rem), 1fr))" }}
            >
              <Field class={checkboxFieldClass} label={t("settings.display.heatmap")}>
                <Checkbox
                  checked={settings.isHeatmapEnabled()}
                  onInput={(event) => settings.setIsHeatmapEnabled(event.currentTarget.checked)}
                />
              </Field>
              <Field class={checkboxFieldClass} label={t("settings.display.histogram")}>
                <Checkbox
                  checked={settings.isHistogramEnabled()}
                  onInput={(event) => settings.setIsHistogramEnabled(event.currentTarget.checked)}
                />
              </Field>
              <Field class={checkboxFieldClass} label={t("settings.display.cumulativeHistogram")}>
                <Checkbox
                  checked={settings.isHistogramCumulative()}
                  onInput={(event) => settings.setIsHistogramCumulative(event.currentTarget.checked)}
                />
              </Field>
              <Field label={t("settings.display.priceScale")}>
                <Select
                  options={priceScaleOptions()}
                  value={settings.priceScale()}
                  onChange={(event) => settings.setPriceScale(event.currentTarget.value as PriceScaleKind)}
                />
              </Field>
              <Field label={t("settings.display.quotePriceKind")}>
                <Select
                  options={quotePriceKindOptions()}
                  value={settings.quotePriceKind()}
                  onChange={(event) => settings.setQuotePriceKind(event.currentTarget.value as QuotePriceKind)}
                />
              </Field>
              <Field label={t("settings.display.histogramNormalization")}>
                <Select
                  options={normalizationOptions()}
                  value={settings.histogramNormalization()}
                  onChange={(event) =>
                    settings.setHistogramNormalization(event.currentTarget.value as HistogramNormalization)
                  }
                />
              </Field>
              <Field label={t("settings.display.heatmapNormalization")}>
                <Select
                  options={priceScaleOptions()}
                  value={settings.heatmapNormalization()}
                  onChange={(event) => settings.setHeatmapNormalization(event.currentTarget.value as PriceScaleKind)}
                />
              </Field>
              <Field class={checkboxFieldClass} label={t("settings.performance.fpsCounter")}>
                <Checkbox
                  checked={settings.showFrameRate()}
                  onInput={(e) => settings.setShowFrameRate(e.currentTarget.checked)}
                />
              </Field>
              <Field label={t("settings.display.candleInterval")}>
                <TextInput
                  type="number"
                  min={0.1}
                  max={60}
                  step={0.1}
                  value={settings.candleInterval() / 1000}
                  onChange={(e) => {
                    if (e.currentTarget.validity.valid && e.currentTarget.value)
                      settings.setCandleInterval(Math.round(e.currentTarget.valueAsNumber * 1000));
                    e.currentTarget.value = String(settings.candleInterval() / 1000);
                  }}
                />
              </Field>
              <Show when={settings.isHistogramEnabled() && !settings.isHistogramCumulative()}>
                <Field label={t("settings.display.histogramWindowFraction")}>
                  <TextInput
                    type="number"
                    min={0.001}
                    max={1}
                    step={0.001}
                    value={settings.histogramWindowFraction()}
                    onChange={(e) => {
                      if (e.currentTarget.validity.valid && e.currentTarget.value)
                        settings.setHistogramWindowFraction(e.currentTarget.valueAsNumber);
                      e.currentTarget.value = String(settings.histogramWindowFraction());
                    }}
                  />
                </Field>
              </Show>
            </div>
          </Panel>
        </Show>
        <Chronicle />
        <Show when={!online.seat()}>
          <div class="flex items-center gap-2">
            <Button variant="danger" onClick={reset} disabled={gameSaves.busy()}>
              <RotateCcw aria-hidden="true" class="h-4 w-4" />
              {t("settings.saveLoad.reset")}
            </Button>
            <Hint label={t("saves.reset")}>{t("saves.resetHint")}</Hint>
          </div>
        </Show>
      </div>
    </div>
  );
};
