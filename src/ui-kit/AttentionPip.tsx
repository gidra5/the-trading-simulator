import "./attention.css";

export type AttentionTone = "ready" | "notice" | "urgent";

export function AttentionPip(props: { tone: AttentionTone; count?: number }) {
  return <span class="attention-pip" aria-hidden="true" data-tone={props.tone} data-count={props.count} />;
}
