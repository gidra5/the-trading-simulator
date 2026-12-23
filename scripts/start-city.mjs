import assert from "node:assert/strict";

export async function beginWork(page) {
  await page.getByRole("button", { name: "Start working", exact: true }).click();
  assert.equal(await page.locator(".city-map").count(), 0);
  const papers = page.locator('[data-job="papers"] button').last();
  for (let i = 0; i < 10; i++) await papers.click();
  await page.getByRole("radio", { name: "Career", exact: true }).click();
}

export async function startCity(page) {
  await beginWork(page);
  await page.getByRole("button", { name: "Learn Entrepreneurship · $5.00" }).click();
  await page.locator(".city-map").waitFor();
}
