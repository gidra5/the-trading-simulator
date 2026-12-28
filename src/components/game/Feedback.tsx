import { MessageSquare, Send, X } from "lucide-solid";
import { createSignal, For, Match, onCleanup, onMount, Show, Switch } from "solid-js";
import { feedbackUrl } from "../../config";
import { locale, t } from "../../i18n/game";
import { Button } from "../../ui-kit/Button";
import { Dialog } from "../../ui-kit/Dialog";
import { Field } from "../../ui-kit/Field";
import { Radio } from "../../ui-kit/Radio";
import { Select } from "../../ui-kit/Select";
import { Textarea } from "../../ui-kit/Textarea";
import "./feedback.css";

const categories = ["bug", "feature", "other"] as const;
const statuses = ["new", "reviewing", "planned", "resolved", "declined", "answered"] as const;
type Kind = (typeof categories)[number];
type FeedbackItem = {
  id: number;
  kind: Kind;
  message: string;
  status: (typeof statuses)[number];
  answer: string | null;
  createdAt: string;
  updatedAt: string;
};
type Failure = "cookies" | "invalid" | "limited" | "unavailable";
const live = feedbackUrl;
const endpoint = "/api/feedback";

const eligible = () =>
  location.protocol === "https:" ||
  (location.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname));

const date = (value: string) => new Date(value).toLocaleString(locale(), { dateStyle: "medium", timeStyle: "short" });

function History(props: { items: FeedbackItem[] }) {
  return (
    <div class="feedback-history">
      <For each={props.items} fallback={<p>{t("feedback.none")}</p>}>
        {(item) => (
          <article>
            <div class="line flex-wrap">
              <strong>
                {t(`feedback.kind.${item.kind}`)} · #{item.id}
              </strong>
              <small class="feedback-status">{t(`feedback.status.${item.status}`)}</small>
            </div>
            <time datetime={item.createdAt}>{date(item.createdAt)}</time>
            <p dir="auto">{item.message}</p>
            <Show when={item.answer}>
              <section>
                <div class="line flex-wrap">
                  <strong>{t("feedback.answer")}</strong>
                  <time datetime={item.updatedAt}>{date(item.updatedAt)}</time>
                </div>
                <p dir="auto">{item.answer}</p>
              </section>
            </Show>
          </article>
        )}
      </For>
    </div>
  );
}

export function Feedback(props: { onOpenChange: ((open: boolean) => void) | null }) {
  const [open, setOpen] = createSignal(false);
  const [state, setState] = createSignal<"loading" | "ready" | "offline" | "unavailable">("loading");
  const [view, setView] = createSignal<"compose" | "history">("compose");
  const [items, setItems] = createSignal<FeedbackItem[]>([]);
  const [kind, pick] = createSignal<Kind>("bug");
  const [draft, write] = createSignal("");
  const [sending, setSending] = createSignal(false);
  const [sent, setSent] = createSignal(false);
  const [error, setError] = createSignal<Failure | null>(null);
  const length = () => draft().trim().length;
  const valid = () => Array.from(draft().trim()).length >= 5 && length() <= 2000;
  let loading: AbortController | undefined;
  const release = () => {
    loading?.abort();
    props.onOpenChange?.(false);
  };
  onCleanup(release);

  const request = async (post: boolean) => {
    const controller = new AbortController();
    if (!post) loading = controller;
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(endpoint, {
        method: post ? "POST" : "GET",
        mode: "same-origin",
        credentials: "same-origin",
        cache: "no-store",
        referrerPolicy: "strict-origin",
        redirect: "error",
        signal: controller.signal,
        headers: post ? { "Content-Type": "application/json" } : {},
        body: post ? JSON.stringify({ kind: kind(), message: draft().trim() }) : undefined,
      });
      if (
        !post &&
        (response.status === 404 ||
          (response.ok && !response.headers.get("content-type")?.includes("application/json")))
      ) {
        setState("offline");
        return;
      }
      if (!response.ok) {
        if (post)
          setError(
            response.status === 428
              ? "cookies"
              : response.status === 429
                ? "limited"
                : response.status === 400
                  ? "invalid"
                  : "unavailable",
          );
        else setState("unavailable");
        return;
      }
      const result: { items: FeedbackItem[] } = await response.json();
      // Only known enum values may select a translation key.
      setItems(result.items.filter((item) => categories.includes(item.kind) && statuses.includes(item.status)));
      setState("ready");
      if (post) {
        write("");
        setSent(true);
        setView("history");
      }
    } catch {
      if (post) setError("unavailable");
      else if (loading === controller) setState("unavailable");
    } finally {
      clearTimeout(timeout);
      if (post) setSending(false);
    }
  };

  const toggle = (show: boolean) => {
    setOpen(show);
    if (!show) return release();
    props.onOpenChange?.(true);
    if (sending()) return;
    setError(null);
    setSent(false);
    if (!eligible()) return setState("offline");
    setState("loading");
    void request(false);
  };
  onMount(() => {
    if (!props.onOpenChange) toggle(true);
  });
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    if (!valid() || sending() || state() !== "ready") return;
    setSending(true);
    setError(null);
    void request(true);
  };
  return (
    <>
      <Button
        class="feedback-trigger"
        title={t("feedback.open")}
        aria-label={t("feedback.open")}
        aria-haspopup="dialog"
        size="sm"
        variant="ghost"
        onClick={() => toggle(true)}
      >
        <MessageSquare size={16} aria-hidden="true" />
        <span>{t("feedback.open")}</span>
      </Button>
      <Dialog class="feedback-sheet" open={open()} onOpenChange={toggle}>
        <div class="line">
          <h2>
            <MessageSquare size={20} aria-hidden="true" />
            {t("feedback.open")}
          </h2>
          <Button variant="icon" aria-label={t("feedback.close")} onClick={() => toggle(false)}>
            <X size={20} />
          </Button>
        </div>
        <Switch>
          <Match when={state() === "loading"}>
            <p role="status">{t("feedback.loading")}</p>
          </Match>
          <Match when={state() === "offline"}>
            <p>{t("feedback.offline")}</p>
            <a href={live} target="_blank" rel="noopener noreferrer">
              {live}
            </a>
          </Match>
          <Match when={state() === "unavailable"}>
            <p role="alert">{t("feedback.unavailable")}</p>
          </Match>
          <Match when={state() === "ready"}>
            <p>{t("feedback.private")}</p>
            <Radio<"compose" | "history">
              value={view()}
              onChange={(v) => {
                setSent(false);
                setView(v);
              }}
              options={[
                { value: "compose", label: t("feedback.compose") },
                { value: "history", label: t("feedback.history") },
              ]}
            />
            <Show when={sent()}>
              <strong role="status" class="met">
                {t("feedback.sent")}
              </strong>
            </Show>
            <Show when={view() === "compose"} fallback={<History items={items()} />}>
              <form onSubmit={submit}>
                <Field label={t("feedback.category")}>
                  <Select
                    value={kind()}
                    disabled={sending()}
                    options={categories.map((value) => ({ value, label: t(`feedback.kind.${value}`) }))}
                    onChange={(event) => pick(event.currentTarget.value as Kind)}
                  />
                </Field>
                <Field label={t("feedback.message")}>
                  <Textarea
                    value={draft()}
                    rows={5}
                    maxlength={2000}
                    required
                    disabled={sending()}
                    aria-describedby="feedback-help"
                    placeholder={t(`feedback.prompt.${kind()}`)}
                    onInput={(event) => {
                      write(event.currentTarget.value);
                      setError(null);
                    }}
                  />
                </Field>
                <div class="line">
                  <small id="feedback-help">{t("feedback.minimum")}</small>
                  <small>{length()}/2000</small>
                </div>
                <Show when={error()}>{(reason) => <small role="alert">{t(`feedback.error.${reason()}`)}</small>}</Show>
                <Button
                  type="submit"
                  variant={valid() && !sending() ? "primary" : "secondary"}
                  disabled={!valid() || sending()}
                >
                  <Send size={16} aria-hidden="true" />
                  {t(sending() ? "feedback.sending" : "feedback.send")}
                </Button>
              </form>
            </Show>
          </Match>
        </Switch>
      </Dialog>
    </>
  );
}
