import { resolveTemplate, translator } from "@solid-primitives/i18n";
import { batch, createSignal } from "solid-js";
import { dict as en } from "./en";

type Dictionary = Record<keyof typeof en, string>;
export const languages = ["en", "uk", "ru"] as const;
type Locale = (typeof languages)[number];
const storageKey = "capital-city:language";

const [dictionary, setDictionary] = createSignal<Dictionary>(en);
export const t = translator(dictionary, resolveTemplate);
const [locale, setLocale] = createSignal<Locale>("en");
const [failed, setFailed] = createSignal(false);
export { locale, failed as languageFailed };

function preferredLanguage() {
  try {
    const saved = localStorage.getItem(storageKey);
    const match = languages.find((id) => id === saved);
    if (match) return match;
  } catch {
    // A private browser may disallow storage.
  }
  for (const candidate of navigator.languages) {
    const match = languages.find((id) => id === candidate.split("-")[0].toLowerCase());
    if (match) return match;
  }
  return "en";
}

const load = {
  en: async () => en,
  uk: async () => (await import("./uk")).default,
  ru: async () => (await import("./ru")).default,
} satisfies Record<Locale, () => Promise<Dictionary>>;

let latest = 0;
async function activate(id: Locale) {
  const request = ++latest;
  setFailed(false);
  let next: Dictionary;
  try {
    next = await load[id]();
  } catch {
    if (request === latest) setFailed(true);
    return false;
  }
  if (request !== latest) return false;
  batch(() => {
    setDictionary(next);
    setLocale(id);
    document.documentElement.lang = id;
    document.title = t("app.title") + " · " + t("app.description");
  });
  return true;
}

export const initializeLanguage = () => activate(preferredLanguage());

export async function chooseLanguage(value: string) {
  const id = languages.find((lang) => lang === value);
  if (!id || !(await activate(id))) return;
  try {
    localStorage.setItem(storageKey, id);
  } catch {
    // Keep the new language for this session.
  }
}
