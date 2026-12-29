import { Hint } from "../ui-kit/Hint";
import { Check, Copy, DoorOpen, Globe2, KeyRound, Lock, RefreshCw } from "lucide-solid";
import { createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { partnersUrl } from "../config";
import { t } from "../i18n/game";
import { actor, district } from "../routes/game/state";
import { gameSaves } from "../routes/game/saves";
import { Button } from "../ui-kit/Button";
import { confirmAction } from "../ui-kit/confirmAction";
import { Field } from "../ui-kit/Field";
import { Panel } from "../ui-kit/Panel";
import { Radio } from "../ui-kit/Radio";
import { Textarea } from "../ui-kit/Textarea";
import { TextInput } from "../ui-kit/TextInput";
import { online } from "./online";

function CopyButton(props: { quiet: boolean; value: string; select: () => void }) {
  const [copied, mark] = createSignal("");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(props.value);
      mark(props.value);
    } catch {
      props.select();
    }
  };
  return (
    <Button size="sm" variant={props.quiet ? "secondary" : "primary"} onClick={copy}>
      <Show when={copied() === props.value} fallback={<Copy size={15} />}>
        <Check size={15} />
      </Show>
      {t(copied() === props.value ? "partners.copied" : "partners.copy")}
    </Button>
  );
}

function Code(props: { quiet: boolean; label: string; value: string }) {
  let field!: HTMLTextAreaElement;
  return (
    <div class="grid min-w-0 content-start gap-2">
      <Field label={props.label}>
        <Textarea
          ref={field}
          readonly
          spellcheck={false}
          class="font-mono break-all"
          value={props.value}
          onFocus={(e) => e.currentTarget.select()}
        />
      </Field>
      <div>
        <CopyButton quiet={props.quiet} value={props.value} select={() => field.select()} />
      </div>
    </div>
  );
}

function DirectLobby(props: { active: boolean; quiet: boolean }) {
  const [host, rename] = createSignal(actor.meta.name());
  const [guest, change] = createSignal(actor.meta.name());
  const [invite, write] = createSignal("");
  const busy = () => online.busy() || gameSaves.busy();
  const canHost = () => !busy() && !!host().trim();
  onCleanup(() => {
    if (!online.room() && online.starting()) online.cancelJoin();
  });
  return (
    <Show
      when={online.p2p().reply}
      fallback={
        <>
          <div class="grid gap-4 md:grid-cols-2">
            <div class="grid min-w-0 content-start gap-2">
              <strong>{t("partners.host")}</strong>
              <Field label={t("partners.name")}>
                <TextInput
                  autocomplete="off"
                  maxLength={24}
                  value={host()}
                  onInput={(e) => rename(e.currentTarget.value)}
                />
              </Field>
              <Button
                variant={canHost() && !props.quiet ? "primary" : "secondary"}
                disabled={!canHost()}
                onClick={async () => {
                  if (!online.p2p().saved || (await confirmAction(t("partners.replace"), true)))
                    void online.openP2p(host().trim(), props.active);
                }}
              >
                {t(props.active ? "partners.hostThis" : "partners.hostFresh")}
              </Button>
              <Show when={online.p2p().saved}>
                <Button disabled={busy()} onClick={online.resumeP2p}>
                  {t("partners.resumeHost")}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  class="text-danger"
                  disabled={busy()}
                  onClick={async () => {
                    if (await confirmAction(t("partners.discardPrompt"), true)) void online.discardP2p();
                  }}
                >
                  {t("partners.discard")}
                </Button>
              </Show>
            </div>
            <div class="grid min-w-0 content-start gap-2">
              <strong>{t("partners.join")}</strong>
              <Field label={t("partners.name")}>
                <TextInput
                  autocomplete="off"
                  maxLength={24}
                  value={guest()}
                  onInput={(e) => change(e.currentTarget.value)}
                />
              </Field>
              <Field label={t("partners.invite")}>
                <Textarea
                  spellcheck={false}
                  maxLength={64000}
                  value={invite()}
                  onInput={(e) => write(e.currentTarget.value)}
                />
              </Field>
              <Button
                disabled={busy() || !invite().trim() || !guest().trim()}
                onClick={() => online.joinP2p(guest().trim(), invite())}
              >
                {t("partners.createReply")}
              </Button>
            </div>
          </div>
        </>
      }
    >
      {(reply) => (
        <>
          <p role="status">{t("partners.waiting")}</p>
          <Code quiet={props.quiet} label={t("partners.reply")} value={reply()} />
          <Button onClick={online.cancelJoin}>{t("partners.cancelJoin")}</Button>
        </>
      )}
    </Show>
  );
}

function Invite(props: { quiet: boolean }) {
  const [answer, write] = createSignal("");
  const room = () => online.room()!;
  const space = () => room().members.length < 4;
  return (
    <>
      <div class="flex flex-wrap gap-2">
        <Show when={!room().locked && !online.p2p().offer && (space() || room().members.some((m) => !m.online))}>
          <Button
            variant={!online.busy() && !props.quiet ? "primary" : "secondary"}
            disabled={online.busy()}
            onClick={() => {
              write("");
              void online.createOffer();
            }}
          >
            {t(space() ? "partners.inviteGuest" : "partners.reconnectGuest")}
          </Button>
        </Show>
        <Button disabled={online.busy()} onClick={() => online.control("lock")}>
          <Lock size={15} />
          {t(room().locked ? "partners.unlock" : "partners.lock")}
        </Button>
      </div>
      <Show when={online.p2p().offer}>
        {(offer) => (
          <div class="grid gap-3 rounded bg-surface-secondary p-3">
            <p>{t("partners.sendCode")}</p>
            <div class="grid gap-3 md:grid-cols-2">
              <Code quiet={props.quiet} label={t("partners.invite")} value={offer()} />
              <div class="grid min-w-0 content-start gap-2">
                <Field label={t("partners.guestReply")}>
                  <Textarea
                    spellcheck={false}
                    maxLength={64000}
                    value={answer()}
                    onInput={(e) => write(e.currentTarget.value)}
                  />
                </Field>
                <div class="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    disabled={online.busy() || online.p2p().waiting || !answer().trim()}
                    onClick={() => online.acceptReply(answer())}
                  >
                    {t(online.p2p().waiting ? "partners.connecting" : "partners.connect")}
                  </Button>
                  <Button size="sm" onClick={online.cancelOffer}>
                    {t("city.cancel")}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </Show>
    </>
  );
}

export function WorldSettings(props: { quiet: boolean }) {
  let serverCode!: HTMLInputElement;
  const [name, rename] = createSignal(actor.meta.name());
  const [code, write] = createSignal("");
  const normalized = () => code().toUpperCase().replace(/[-\s]/g, "");
  const validCode = () => /^[A-F0-9]{16}$/.test(normalized());
  const active = () => district.state().campaign.started && district.state().campaign.mode === "classic";
  const disabled = () => online.busy() || gameSaves.busy() || !name().trim();
  const available = location.protocol !== "file:";
  const modes = ["server", "p2p"] as const;
  const [mode, select] = createSignal<(typeof modes)[number]>(online.transport() ?? (available ? "server" : "p2p"));
  const direct = () => (online.transport() ?? mode()) === "p2p";
  onMount(() => online.lobby(mode()));
  return (
    <Panel
      title={t("partners.title")}
      bodyClass="grid gap-3"
      actions={
        <Hint label={t("partners.title")}>
          <p>{t(direct() ? "partners.directAbout" : "partners.about")}</p>
          <Show when={!online.room()}>
            <p>{t(active() ? "partners.clone" : "partners.blank")}</p>
          </Show>
          <p>{t(direct() ? "partners.directHelp" : "partners.help")}</p>
          <Show when={available || direct()}>
            <p>{t(direct() ? "partners.directPrivacy" : "partners.privacy")}</p>
          </Show>
        </Hint>
      }
    >
      <Show
        when={online.room()}
        fallback={
          <>
            <Radio
              value={mode()}
              options={modes.map((value) => ({ value, label: t(`partners.mode.${value}`) }))}
              onChange={(value) => {
                if (value === mode()) return;
                if (direct()) online.cancelJoin();
                select(value);
                online.lobby(value);
              }}
            />
            <Show when={!direct()} fallback={<DirectLobby active={active()} quiet={props.quiet} />}>
              <Show
                when={available}
                fallback={
                  <>
                    <small>{t("partners.desktop")}</small>
                    <Button onClick={() => window.open(partnersUrl, "_blank", "noopener,noreferrer")}>
                      {t("partners.external")}
                    </Button>
                  </>
                }
              >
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
                    <Button
                      variant={!disabled() && !props.quiet ? "primary" : "secondary"}
                      disabled={disabled()}
                      onClick={() => online.open(name().trim(), active())}
                    >
                      <Globe2 size={16} />
                      {t(active() ? "partners.create" : "partners.fresh")}
                    </Button>
                  </div>
                  <form
                    class="grid content-start gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!disabled() && validCode()) online.join(name().trim(), normalized());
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
                    <Button type="submit" disabled={disabled() || !validCode()}>
                      <KeyRound size={16} />
                      {t("partners.join")}
                    </Button>
                  </form>
                </div>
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
              </Show>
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
            <Show when={direct() && online.isHost()}>
              <Invite quiet={props.quiet} />
            </Show>
            <Show when={r().code}>
              {(invite) => (
                <div class="grid gap-2 rounded bg-surface-secondary p-3">
                  <Field label={t("partners.code")}>
                    <TextInput
                      id="world-code"
                      ref={serverCode}
                      readonly
                      value={invite()}
                      class="font-mono tracking-widest"
                      onFocus={(e) => e.currentTarget.select()}
                    />
                  </Field>
                  <div class="flex flex-wrap gap-2">
                    <CopyButton quiet={props.quiet} value={invite()} select={() => serverCode.select()} />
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
                  <Show when={online.isHost()}>
                    <Button
                      size="sm"
                      onClick={async () => {
                        if (
                          await confirmAction(
                            t(direct() ? "partners.directKick" : "partners.kickPrompt", { name: p.name }),
                            true,
                          )
                        )
                          online.kick(p.seat);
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
                if (await confirmAction(t(online.isHost() ? "partners.deletePrompt" : "partners.leavePrompt"), true))
                  online.control("leave");
              }}
            >
              {t(online.isHost() ? (direct() ? "partners.deleteHost" : "partners.delete") : "partners.leave")}
            </Button>
          </>
        )}
      </Show>
      <Show when={online.error()}>
        {(error) => (
          <p role="alert" class="text-warning">
            {t(`partners.error.${error()}`)}
          </p>
        )}
      </Show>
    </Panel>
  );
}
