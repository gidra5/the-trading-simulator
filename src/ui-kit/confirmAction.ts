import { createSignal, onCleanup } from "solid-js";

type PendingConfirm = {
  message: string;
  danger: boolean;
  resolve: (confirmed: boolean) => void;
};

const [pending, setPending] = createSignal<PendingConfirm | null>(null);
let mounted = false;

export const confirmAction = (message: string, danger = false): Promise<boolean> => {
  if (!mounted) return Promise.resolve(globalThis.window?.confirm?.(message) ?? false);
  return new Promise((resolve) => {
    setPending((current) => {
      current?.resolve(false);
      return { message, danger, resolve };
    });
  });
};

export function createConfirmHost() {
  mounted = true;
  onCleanup(() => {
    mounted = false;
    finish(false);
  });
  const finish = (confirmed: boolean) => {
    const current = pending();
    setPending(null);
    current?.resolve(confirmed);
  };
  return { pending, finish };
}
