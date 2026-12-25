import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { controls } from "./career-controls.mjs";

const output = "test-results/capital-city/languages";
await mkdir(output, { recursive: true });
const target = process.argv[2] ?? "dist";
const offline = target.startsWith("file:");
const server = offline
  ? null
  : await preview({
      configFile: false,
      build: { outDir: target },
      preview: { host: "127.0.0.1", port: 4362, strictPort: true },
    });
const url = offline ? target : "http://127.0.0.1:4362/game";
const browser = await chromium.launch();
const errors = [];
const packs = new Set();
const open = async (locale) => {
  const page = await browser.newPage({
    locale,
    viewport: { width: 320, height: 680 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    const pack = r.url().match(/\/assets\/(uk|ru)-.*\.js$/);
    if (pack) packs.add(pack[1]);
  });
  page.setDefaultTimeout(30000);
  await page.goto(url);
  return page;
};
const page = await open("de-DE");
const { click, tab } = controls(page);
const picker = page.locator(".language-picker select:visible");
const choose = async (id) => {
  await picker.selectOption(id);
  await page.locator("html[lang=" + id + "]").waitFor({ state: "attached" });
  assert.equal(await picker.inputValue(), id);
};
const money = () => page.locator(".stockbar .money").innerText();
const shot = async (name) => {
  await page.screenshot({ path: output + "/" + name + ".png", animations: "disabled" });
  const overflow = await page.evaluate(() =>
    Array.from(
      document.querySelectorAll(
        ".city-poster,.city-program,.mode-pick,.founder-fields,.game-title,.marquee,.workspace,.workspace > div,.workspace button,.game-shell,.topbar",
      ),
    )
      .filter((el) => el.clientWidth && el.scrollWidth > el.clientWidth + 1)
      .map((el) => [el.className.toString().slice(0, 32), el.scrollWidth - el.clientWidth]),
  );
  if (overflow.length) console.log(name, overflow);
  assert.deepEqual(overflow, []);
};
try {
  await page.getByRole("button", { name: "Choose a scenario" }).waitFor();
  assert.equal(await picker.inputValue(), "en");
  assert.equal(packs.size, 0);
  for (const [id, scenario, name, port] of [
    ["ru", "Выбрать сценарий", "Алекс Эллис", "Вольный торговый порт"],
    ["uk", "Вибрати сценарій", "Алекс Елліс", "Вільний торговий порт"],
  ]) {
    await choose(id);
    if (!offline && id === "ru") assert.deepEqual([...packs], ["ru"]);
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
      await shot(id + "-" + width + "-title");
      await click(scenario);
      assert.equal(await page.locator(".mode-pick").count(), 6);
      assert.equal(await page.locator(".founder-fields input").first().inputValue(), name);
      await page.locator(".mode-pick").filter({ hasText: port }).tap();
      await shot(id + "-" + width + "-setup");
      await page.keyboard.press("Escape");
    }
  }
  await page.setViewportSize({ width: 320, height: 680 });
  await click("Почати працювати");
  await click("Працювати за наймом");
  await tab("Робота");
  const shift = page.locator('[data-job="papers"]').getByRole("button", { name: /Взяти зміну/ });
  for (let i = 0; i < 3; i++) await shift.tap();
  await click("Пауза");
  const earned = await money();
  assert.match(earned, /,\d\d\s\$/);
  await click("Усі");
  const sheet = page.getByRole("dialog", { name: "Усі вкладки" });
  await sheet.getByRole("button", { name: "Закріпити «Дозвілля»" }).tap();
  const firstTab = page.locator(".mobile-tabs").getByRole("radio").first();
  assert.equal(await firstTab.innerText(), "Дозвілля");
  await sheet.getByRole("button", { name: "Налаштування", exact: true }).tap();
  await click("Зберегти");
  await page.getByText("Контрольну точку збережено на цьому пристрої.").waitFor();
  await shot("uk-settings");
  await choose("ru");
  await page.getByText("Контрольная точка сохранена на этом устройстве.").waitFor();
  await shot("ru-settings");
  assert.equal(await firstTab.innerText(), "Досуг");
  await tab("Работа");
  assert.equal(await money(), earned);
  await click("Главное меню");
  await page
    .locator(".marquee")
    .getByText(/Алекс Елліс/)
    .waitFor();
  await page.locator(".marquee").getByRole("button", { name: "Продолжить" }).tap();
  await page.reload();
  await tab("Работа");
  assert.equal(await money(), earned);
  await click("Настройки");
  await choose("en");
  await tab("Work");
  assert.match(await money(), /\$\d+\.\d\d/);
  await page.reload();
  await tab("Work");
  assert.equal(await page.locator("html").getAttribute("lang"), "en");
  assert.equal(await firstTab.innerText(), "After hours");
  for (const [system, id] of [
    ["uk-UA", "uk"],
    ["ru-RU", "ru"],
  ]) {
    const fresh = await open(system);
    await fresh.locator(".marquee .language-picker select").waitFor();
    assert.equal(await fresh.locator("html").getAttribute("lang"), id);
    await fresh.close();
  }
  // A blocked language download must leave the current game and preference usable.
  if (!offline) {
    await page.route("**/assets/uk-*.js", (route) => route.abort());
    await click("Settings");
    await picker.selectOption("uk");
    await page.locator(".language-picker [role=alert]").waitFor();
    assert.equal(await picker.inputValue(), "en");
    assert.equal(await page.evaluate(() => localStorage.getItem("capital-city:language")), "en");
    await tab("Work");
    await page.unroute("**/assets/uk-*.js");
  }
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "languages", { value: ["de-DE", "uk-UA", "ru-RU"] });
    for (const method of ["getItem", "setItem"]) {
      const original = Storage.prototype[method];
      Storage.prototype[method] = function (key, ...args) {
        if (key === "capital-city:language") throw new DOMException("Storage denied", "SecurityError");
        return original.call(this, key, ...args);
      };
    }
  });
  await page.reload();
  await click("Налаштування");
  await choose("ru");
  await tab("Работа");
  await page.reload();
  await tab("Робота");
  assert.deepEqual(errors, []);
  console.log("Language detection, manual selection, setup, save and live switching passed", [...packs]);
} catch (e) {
  console.error(errors, (await page.locator("body").innerText()).slice(-800));
  await page.screenshot({ path: output + "/failure.png" });
  throw e;
} finally {
  await browser.close();
  await server?.close();
}
