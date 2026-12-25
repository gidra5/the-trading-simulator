import { Languages } from "lucide-solid";
import { Show } from "solid-js";
import { chooseLanguage, languageFailed, languages, locale, t } from "../../i18n/game";
import { Select } from "../../ui-kit/Select";

export function LanguagePicker() {
  return (
    <div class="language-picker">
      <Languages size={18} aria-hidden="true" />
      <Select
        aria-label={t("settings.language.label")}
        value={locale()}
        options={languages.map((value) => ({ value, label: t(`settings.language.${value}`) }))}
        onChange={async (event) => {
          const field = event.currentTarget;
          await chooseLanguage(field.value);
          field.value = locale();
        }}
      />
      <Show when={languageFailed()}>
        <small role="alert">{t("settings.language.failed")}</small>
      </Show>
    </div>
  );
}
