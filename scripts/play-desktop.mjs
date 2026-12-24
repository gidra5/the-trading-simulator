import { startCity } from "./start-city.mjs";
import { _electron as electron } from "playwright";
import { mkdtemp, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import assert from "node:assert/strict";

const output = "test-results/capital-city";
await mkdir(output, { recursive: true });
const profile = await mkdtemp(join(tmpdir(), "capital-city-test-"));
const options = {
  executablePath: resolve(process.argv[2]),
  args: [`--user-data-dir=${profile}`, ...process.argv.slice(3)],
  timeout: 60000,
};
const errors = [];
for (let run = 0; run < 3; run++) {
  const app = await electron.launch(options);
  try {
    const page = await app.firstWindow();
    page.setDefaultTimeout(45000);
    page.on("pageerror", (e) => errors.push(e.message));
    const button = (name) => page.getByRole("button", { name, exact: true });
    if (run === 0) {
      await app.evaluate(({ shell }) => {
        globalThis.openedLinks = [];
        shell.openExternal = async (target) => globalThis.openedLinks.push(target);
      });
      await button("Play together").click();
      await page.getByRole("radio", { name: "Server", exact: true }).click();
      await button("Open online lobby").click();
      await page.keyboard.press("Escape");
      await page.evaluate(
        () => window.open("https://vmi3395973.contaboserver.net/partners?other", "_blank") && undefined,
      );
      assert.deepEqual(await app.evaluate(() => globalThis.openedLinks), [
        "https://vmi3395973.contaboserver.net/partners",
      ]);
      await startCity(page);
      await page.locator(".plan").first().click();
      await button("Lot 275 · Vacant lot").click();
      await button("Lot 275 · Market garden").waitFor();
      // Quit immediately, before the first periodic save.
    } else if (run === 1) {
      await button("Lot 275 · Market garden").click();
      await button("Move").click();
      await button("Lot 276 · Vacant lot").click();
      await button("Settings").click();
      await button("Save").click();
      await page.getByText("Checkpoint saved on this device.").waitFor();
    } else {
      await button("Lot 276 · Market garden").waitFor();
      await page.screenshot({ path: join(output, "desktop.png") });
      // Record the browser handoff without opening a browser on the test host.
      await app.evaluate(({ shell }) => {
        globalThis.openedLinks = [];
        shell.openExternal = async (target) => globalThis.openedLinks.push(target);
      });
      await button("Feedback").click();
      const link = page.getByRole("link", { name: /game#feedback$/ });
      await link.click();
      await page.evaluate(() => window.open("https://example.invalid/", "_blank") && undefined);
      assert.deepEqual(await app.evaluate(() => globalThis.openedLinks), [
        "https://vmi3395973.contaboserver.net/game#feedback",
      ]);
      assert.equal(app.windows().length, 1);
      await button("Close feedback").click();
    }
    console.log("Desktop session", run + 1, await page.title());
  } finally {
    await app.close();
  }
}
assert.deepEqual(errors, []);
console.log("Desktop quick exit and checkpoint passed");
