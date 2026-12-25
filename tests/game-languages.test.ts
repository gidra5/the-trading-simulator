import { expect, test } from "vitest";
import { dict as en } from "../src/i18n/game/en";
import ru from "../src/i18n/game/ru";
import uk from "../src/i18n/game/uk";

const variables = (text: string) => text.match(/{{[^}]+}}|[$%]/g)?.sort() ?? [];

for (const [language, catalog] of Object.entries({ uk, ru })) {
  test(`${language} has every game message and preserves substitutions and units`, () => {
    expect(Object.keys(catalog).sort()).toEqual(Object.keys(en).sort());
    const errors = [];
    for (const id of Object.keys(en) as (keyof typeof en)[]) {
      const value = catalog[id];
      if (!value.trim() || variables(value).join() !== variables(en[id]).join()) errors.push(id);
    }
    expect(errors).toEqual([]);
  });
}
