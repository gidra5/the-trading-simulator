import { Check, Copy, DoorOpen, Globe2, KeyRound, Lock, RefreshCw, UsersRound } from "lucide-solid";
import { createSignal, For, onMount, Show } from "solid-js";
import { partnersUrl } from "../config";
import { t } from "../i18n/game";
import { actor, district } from "../routes/game/state";
import { gameSaves } from "../routes/game/saves";
import { Button } from "../ui-kit/Button";
import { confirmAction } from "../ui-kit/confirmAction";
import { Field } from "../ui-kit/Field";
import { Panel } from "../ui-kit/Panel";
import { TextInput } from "../ui-kit/TextInput";
import { online } from "./online";

export function WorldSettings() {
  const [name, rename] = createSignal(actor.meta.name());
  const [code, write] = createSignal("");
  const [copied, mark] = createSignal("");
  const normalized = () => code().toUpperCase().replace(/[-\s]/g, "");
  const active = () => district.state().campaign.started && district.state().campaign.mode === "classic";
  const disabled = () => online.busy() || gameSaves.busy() || !name().trim();
  const available = location.protocol !== "file:";
  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      mark(value);
    } catch {
      document.querySelector<HTMLInputElement>("#world-code")?.select();
    }
  };
  onMount(online.lobby);
  return (
    <Panel
      title={t("partners.title")}
      bodyClass="grid gap-3"
      actions={<UsersRound size={17} class="text-accent-primary" />}
    >
      <Show
        when={available}
        fallback={
          <>
            <small>{t("partners.desktop")}</small>
            <Button
              onClick={() =>
                window.open(partnersUrl, "_blank", "noopener,noreferrer")
              }
            >
              {t("partners.lobby")}
            </Button>
          </>
        }
      >
        <Show
          when={online.room()}
          fallback={
            <>
              <p class="text-text-secondary">{t("partners.about")}</p>
              <div class="grid gap-3 md:grid-cols-2">
                <div class="grid content-start gap-2">
                  <Field label={t("partners.name")}>
                    <TextInput
                      autocomplete="off"
                      maxLength={24}
                      value={name()}
                      onInput={(e) => rename(e.currentTarget.value)}
                    />
                  </Field>
                  <Button variant="primary" disabled={disabled()} onClick={() => online.open(name().trim(), active())}>
                    <Globe2 size={16} />
                    {t(active() ? "partners.create" : "partners.fresh")}
                  </Button>
                </div>
                <form
                  class="grid content-start gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!disabled() && normalized().length === 16) online.join(name().trim(), normalized());
                  }}
                >
                  <Field label={t("partners.code")}>
                    <TextInput
                      autocomplete="off"
                      autocapitalize="characters"
                      maxLength={24}
                      placeholder="0000 0000 0000 0000"
                      value={code()}
                      onInput={(e) => write(e.currentTarget.value)}
                    />
                  </Field>
                  <Button type="submit" disabled={disabled() || !/^[A-F0-9]{16}$/.test(normalized())}>
                    <KeyRound size={16} />
                    {t("partners.join")}
                  </Button>
                </form>
              </div>
              <small>{t(active() ? "partners.clone" : "partners.blank")}</small>
              <Show when={online.worlds().length}>
                <strong>{t("partners.resume")}</strong>
                <div class="flex flex-wrap gap-2">
                  <For each={online.worlds()}>
                    {(r) => (
                      <Button disabled={online.busy()} onClick={() => online.resume(r.id)}>
                        {t("partners.resumeName", { name: r.host, seed: r.seed })}
                      </Button>
                    )}
                  </For>
                </div>
              </Show>
            </>
          }
        >
          {(r) => (
            <>
              <div class="flex flex-wrap items-center justify-between gap-2">
                <strong class="text-accent-primary">
                  {t("partners.running", { name: actor.meta.name(), count: r().members.length })}
                </strong>
                <Button size="sm" disabled={online.busy()} onClick={() => online.disconnect()}>
                  <DoorOpen size={16} />
                  {t("partners.solo")}
                </Button>
              </div>
              <p>{t("partners.help")}</p>
              <Show when={r().code}>
                {(invite) => (
                  <div class="grid gap-2 rounded bg-surface-secondary p-3">
                    <Field label={t("partners.code")}>
                      <TextInput
                        id="world-code"
                        readonly
                        value={invite()}
                        class="font-mono tracking-widest"
                        onFocus={(e) => e.currentTarget.select()}
                      />
                    </Field>
                    <div class="flex flex-wrap gap-2">
                      <Button size="sm" variant="primary" onClick={() => void copy(invite())}>
                        <Show when={copied() === invite()} fallback={<Copy size={15} />}>
                          <Check size={15} />
                        </Show>
                        {t(copied() === invite() ? "partners.copied" : "partners.copy")}
                      </Button>
                      <Button size="sm" disabled={online.busy()} onClick={() => online.control("lock")}>
                        <Lock size={15} />
                        {t(r().locked ? "partners.unlock" : "partners.lock")}
                      </Button>
                      <Button size="sm" disabled={online.busy()} onClick={() => online.control("rotate")}>
                        <RefreshCw size={15} />
                        {t("partners.rotate")}
                      </Button>
                    </div>
                  </div>
                )}
              </Show>
              <For each={online.peers()}>
                {(p) => (
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <strong>
                      {p.name} · {p.company || t(`partners.seat.${p.seat}`)}
                    </strong>
                    <small>{t(p.online ? "partners.online" : "partners.away")}</small>
                    <Show when={r().code}>
                      <Button
                        size="sm"
                        onClick={async () => {
                          if (await confirmAction(t("partners.kickPrompt", { name: p.name }), true)) online.kick(p.seat);
                        }}
                      >
                        {t("partners.kick", { name: p.name })}
                      </Button>
                    </Show>
                  </div>
                )}
              </For>
              <Button
                size="sm"
                variant="ghost"
                class="justify-self-start text-danger"
                onClick={async () => {
                  if (await confirmAction(t(r().code ? "partners.deletePrompt" : "partners.leavePrompt"), true))
                    online.control("leave");
                }}
              >
                {t(r().code ? "partners.delete" : "partners.leave")}
              </Button>
            </>
          )}
        </Show>
        <small class="text-text-secondary">{t("partners.privacy")}</small>
        <Show when={online.error()}>
          {(error) => (
            <p role="alert" class="text-warning">
              {t(`partners.error.${error()}`)}
            </p>
          )}
        </Show>
      </Show>
    </Panel>
  );
}
