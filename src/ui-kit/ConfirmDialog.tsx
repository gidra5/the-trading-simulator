import { Show, type Component } from "solid-js";
import { t } from "../i18n/game";
import { Button } from "./Button";
import { createConfirmHost } from "./confirmAction";
import { Dialog } from "./Dialog";

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  danger: boolean;
  onResult: (confirmed: boolean) => void;
};

export const ConfirmDialog: Component<ConfirmDialogProps> = (props) => (
  <Dialog class="w-96" open={props.open} onOpenChange={(open) => !open && props.onResult(false)}>
    <div class="grid gap-4">
      <h2>{props.title}</h2>
      <p>{props.message}</p>
      <div class="flex justify-end gap-2">
        <Button variant="ghost" onClick={() => props.onResult(false)}>
          {t("city.cancel")}
        </Button>
        <Button variant={props.danger ? "danger" : "primary"} onClick={() => props.onResult(true)}>
          {props.confirmLabel}
        </Button>
      </div>
    </div>
  </Dialog>
);

export const ConfirmHost: Component = () => {
  const { pending, finish } = createConfirmHost();
  return (
    <Show when={pending()}>
      {(request) => (
        <ConfirmDialog
          open={true}
          title={t("common.confirm")}
          confirmLabel={t("common.confirm")}
          message={request().message}
          danger={request().danger}
          onResult={finish}
        />
      )}
    </Show>
  );
};
