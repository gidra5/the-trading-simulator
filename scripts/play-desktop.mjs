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
    await page.locator(".city-map").waitFor();
    if (run === 0) {
      await button("Start building").click();
      await page.locator(".plan").first().click();
      await button("Lot 6 · Vacant lot").click();
      await button("Lot 6 · Market garden").waitFor();
      // Quit immediately, before the first periodic save.
    } else if (run === 1) {
      await button("Lot 6 · Market garden").click();
      await button("Move").click();
      await button("Lot 7 · Vacant lot").click();
      await button("Settings").click();
      await button("Save").click();
      await page.getByText("Checkpoint saved on this device.").waitFor();
    } else {
      await button("Lot 7 · Market garden").waitFor();
      await page.screenshot({ path: join(output, "desktop.png") });
    }
    console.log("Desktop session", run + 1, await page.title());
  } finally {
    await app.close();
  }
}
assert.deepEqual(errors, []);
console.log("Desktop quick exit and checkpoint passed");
