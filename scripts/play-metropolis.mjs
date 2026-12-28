import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { beginWork } from "./start-city.mjs";
import { controls } from "./career-controls.mjs";

// A working founder builds four city centers, hosts three fairs and teaches
// the family trade. All decisions use the same controls and prices a player sees.
const url = process.argv[2] ?? "http://127.0.0.1:4182/game";
const output = "test-results/capital-city/lifetimes";
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  locale: "en-US",
  reducedMotion: "reduce",
});
page.setDefaultTimeout(75000);
const errors = [];
page.on("pageerror", (e) => {
  errors.push(e.message);
  console.error(e.message);
});
const { button, click, tab, skip, cash, meter } = controls(page);
const photo = (name) => page.screenshot({ path: output + "/metropolis-" + name + ".png" });

// Each district has a central three-by-four block next to the station.
const areas = ["Riverside", "Ironworks", "Uptown", "Crown Heights"];
const garden = "Market garden",
  mill = "Sawmill",
  forge = "Tool shop",
  works = "Motor works",
  clinic = "Pharmacy",
  depot = "Freight depot",
  wind = "Windmill",
  homes = "Apartments",
  college = "Institute";
const blocks = [
  [forge, mill, wind, works, garden, mill, forge, works, depot, garden, clinic, clinic],
  [mill, forge, works, depot, forge, mill, forge, works, garden, clinic, wind, mill],
  [homes, homes, clinic, garden, homes, "City park", homes, college, mill, homes, college, garden],
  [mill, forge, works, depot, "Brokerage", wind, works, forge, garden, clinic, works, mill],
];
const priority = [9, 5, 10, 6, 1, 8, 4, 0, 2, 7, 11, 3];
const developed = new Set();
const playBlock = async (area) =>
  page.evaluate(
    ({ region, layout, order, upgrade }) => {
      const all = (selector) => Array.from(document.querySelectorAll(selector));
      const find = (selector, pattern) => all(selector).find((el) => pattern.test(el.textContent.trim()));
      const press = (selector, pattern) => find(selector, pattern)?.click();
      const money = () => Number(document.querySelector(".stockbar .money").textContent.replace(/[$,]/g, ""));
      const cell = (index) =>
        document.querySelector(
          `[data-cell="${region * 24 * 24 + (9 + Math.floor(index / 4)) * 24 + 9 + (index % 4)}"]`,
        );
      const select = (index) => cell(index).dispatchEvent(new MouseEvent("click", { bubbles: true }));
      const note = (index) => cell(index)?.getAttribute("aria-label") ?? "";
      const desk = (name) => document.querySelector(`[data-desk-button=${name}]`)?.click();
      desk("freight");
      for (const action of all(".manifest button")) if (action.isConnected && !action.disabled) action.click();
      press(".specialty", /Manufacturer/);
      const shipped = parseInt(find("aside small", / delivered$/)?.textContent || "0");
      const spent = [];
      const reserve = shipped >= 12 ? 150 : Math.min(20, shipped * 2);
      for (const index of order) {
        if (!note(index).endsWith("Vacant lot")) continue;
        const plan = all(".plan").find((p) => p.textContent.startsWith(layout[index]));
        if (!plan || plan.disabled) continue;
        const price = Number(plan.querySelector("b").textContent.replace(/[$,]/g, "")) || 0;
        if (price && money() < price + reserve) continue;
        plan.click();
        select(index);
        if (note(index).endsWith("Vacant lot")) throw new Error("Cannot place " + layout[index] + " on " + index);
        spent.push(layout[index]);
      }
      press(".hiring-hall button", /^Hire for all sites/);
      if (upgrade && shipped >= 3) {
        for (const index of order) {
          if (!/(Market garden|Sawmill)$/.test(note(index))) continue;
          select(index);
          for (let j = 0; j < 2; j++) {
            const improve = find(".construction-bar button", /^Upgrade ·/);
            if (
              !improve ||
              improve.disabled ||
              money() < reserve + Number(improve.textContent.split("$")[1].replace(",", ""))
            )
              break;
            improve.click();
          }
          document.querySelector('.construction-bar [aria-label="Close"]')?.click();
        }
      }
      desk("works");
      const build = find("aside button", /^Build ·/);
      const local = document.querySelector(".local-works button");
      const next = build ?? local;
      if (
        next &&
        !next.disabled &&
        (!next.textContent.includes("$") ||
          money() >= Number(next.textContent.split("$")[1].replace(",", "")) + reserve)
      )
        next.click();
      const medals = parseInt(find("aside small", /gold medals/)?.textContent ?? "0");
      if (medals < 3) press("aside button", /^Open the fair/);
      const completed = !!find(".local-works", /Landmark complete/);
      return {
        region,
        shipped,
        medals,
        spent,
        completed,
        stockpile: region === 3 && all(".works-level i.finished").length >= 2,
        target: next?.textContent,
        sites: order.filter((i) => note(i).includes(layout[i])).length,
      };
    },
    {
      region: area,
      upgrade: !developed.has(area),
      layout: blocks[area],
      order: area ? [...blocks[area].keys()] : priority,
    },
  );

const trade = async (stockpile) =>
  page.evaluate(
    (reserves) => {
      // Only the five freight goods have production reserves.
      const panels = [...document.querySelectorAll(".commodity")].slice(0, reserves.length);
      const change = (input, value) => {
        input.value = String(value);
        input.dispatchEvent(new Event("input", { bubbles: true }));
      };
      panels.forEach((panel, index) => {
        const line = panel.querySelector(".freight-rule");
        if (line) {
          line.querySelector("button").click();
          change(line.querySelector("input"), reserves[index]);
          line.querySelector("button.button-primary").click();
        } else {
          const sell = panel.querySelector("button.sale");
          for (
            let n = 0;
            n < 12 && sell && !sell.disabled && parseInt(panel.querySelector("strong").textContent) >= 36;
            n++
          )
            sell.click();
        }
      });
      return (
        panels.length === reserves.length && panels.every((panel) => panel.querySelector(".freight-rule.shipping"))
      );
    },
    // Leave room for local production until the Spire reaches its last stage.
    stockpile ? [900, 420, 550, 720, 680] : [66, 62, 46, 54, 24],
  );

const travel = async (area) => {
  if (!(await button("City directory").count())) return false;
  await click("City directory");
  const district = page.locator(".directory article").nth(area);
  const go = district.getByRole("button");
  const name = await go.innerText();
  const cost = name.includes("$") ? Number(name.split("$")[1].replace(",", "")) : 0;
  if ((await go.isEnabled()) && (!cost || (await cash()) > (cost + 300) * 100)) {
    await go.click();
    await page.locator("dialog[aria-modal=true]").waitFor({ state: "hidden" });
    return true;
  }
  await page.locator(".directory").getByRole("button", { name: "Close" }).click();
  return false;
};

const company = async (tower, deliveries) => {
  await tab("Company");
  if (await button("Register for free").count()) {
    await page.getByLabel("Company name").fill("Union Industries");
    await click("Register for free");
  }
  return page.evaluate(
    ({ tower, deliveries }) => {
      const money = Number(document.querySelector(".stockbar .money").textContent.replace(/[$,]/g, ""));
      for (const worker of document.querySelectorAll(".staff-file:not(.onShift)")) {
        if (
          (worker.innerText.includes("Engineer") && money > 320) ||
          (worker.innerText.includes("Dispatcher") && money > 350 && deliveries >= 12)
        )
          worker.querySelector("button").click();
      }
      if (!tower) return;
      const ready = [...document.querySelectorAll(".project-offer")].filter(
        (offer) => offer.innerText.includes("Completed 0") && !offer.querySelector(".stock span:not(.met)"),
      );
      ready[0]?.querySelector("button").click();
      [...document.querySelectorAll(".project-body button")]
        .find((b) => b.textContent.includes("Send available supplies"))
        ?.click();
      const projects = [...document.querySelectorAll(".project-offer")];
      return projects.length === 3 && projects.every((row) => !row.innerText.includes("Completed 0"));
    },
    { tower, deliveries },
  );
};

const study = async () => {
  await tab("Career");
  await tab("Institute");
  return page.evaluate(() => {
    const find = (pts) =>
      [...document.querySelectorAll(".tech-lines button")].find((b) => b.textContent === `Study · ${pts} pts`);
    for (const points of [36, 28, 48, 100, 140, 240, 320, 110]) {
      const offer = find(points);
      if (offer?.disabled) break;
      offer?.click();
    }
    const choices = [...document.querySelectorAll(".opportunities button")];
    const priority = ["Rail priority", "Seed cooperative", "Precision tools", "Storage easement", "Night school"];
    choices.sort((a, b) => {
      const order = (option) => priority.findIndex((name) => option.textContent.includes(name));
      return (order(a) < 0 ? 99 : order(a)) - (order(b) < 0 ? 99 : order(b));
    });
    choices[0]?.click();
    return document.querySelectorAll(".tech-lines article.known").length;
  });
};

async function recover() {
  await tab("After hours");
  if ((await meter("Sleep")) < 70) {
    await click("Sleep · 60s");
    await page.locator("dialog[aria-modal=true]").waitFor({ state: "hidden" });
  }
  for (const [need, action] of [
    ["Food", "Eat food"],
    ["Health", "Use medicine"],
  ]) {
    for (let i = 0; i < 3 && (await meter(need)) < 86 && (await button(action).isEnabled()); i++) await click(action);
  }
  await tab("City");
}

try {
  await page.goto(url);
  await beginWork(page);
  await click("Pause");
  await click("Learn Entrepreneurship · $5.00");
  await tab("Work");
  const library = page.locator("[data-job=library]");
  await library.getByText("Clock in").click();
  await library.getByRole("button", { name: /Take a shift/ }).evaluate((button) => {
    for (let i = 0; i < 80; i++) button.click();
  });
  await tab("City");
  let tower = false,
    finished = false,
    area = 0,
    research = 0,
    elapsed = 0,
    deliveries = 0;
  let medals = 0,
    configured = null,
    companyComplete = false;
  const completed = new Set();
  for (let turn = 0; turn < 140 && !finished; turn++) {
    if (elapsed >= 300) {
      await recover();
      elapsed = 0;
    }
    const block = await playBlock(area);
    if (block.sites === 12) developed.add(area);
    deliveries = block.shipped;
    medals = Math.max(medals, block.medals);
    if (turn % 3 === 0 || block.spent.length)
      console.log(
        turn,
        areas[area],
        block.sites,
        "sites ·",
        deliveries,
        "deliveries ·",
        medals,
        "medals ·",
        block.target,
        (await page.locator(".stockbar").innerText()).replaceAll("\n", " "),
      );
    if (block.completed && !completed.has(area)) {
      completed.add(area);
      console.log("LANDMARK", areas[area]);
      await photo("complete-" + area);
    }
    if (await button("Keep playing").count()) {
      await photo(tower ? "victory" : "tower");
      if (tower) {
        assert.ok(await page.getByText("The skyline is yours", { exact: true }).isVisible());
        finished = true;
      }
      tower = true;
      await click("Keep playing");
      await page.getByRole("dialog").waitFor({ state: "hidden" });
      if (finished) break;
      await tab("Work");
      await click("Become a partner");
      await click("Collect honor");
      await tab("City");
      console.log("Exchange Tower built and Entrepreneurship mastered");
    }
    if (!companyComplete && deliveries >= 4 && (!tower || turn % 3 === 0))
      companyComplete = await company(tower, deliveries);
    if (deliveries >= 5 && research < 8) research = await study();
    if (deliveries > 0 && configured !== block.stockpile) {
      await tab("Goods");
      if (await trade(block.stockpile)) configured = block.stockpile;
    }
    await tab("City");
    if (tower && block.sites === 12) {
      const next = [1, 2, 3].find((index) => !completed.has(index));
      if (next && next !== area && (await travel(next))) area = next;
    }
    const seconds = deliveries < 3 ? 24 : deliveries < 12 ? 36 : !tower || medals < 3 ? 60 : 120;
    await skip(seconds);
    elapsed += seconds;
  }
  assert.ok(finished, "The final borough must be complete");
  assert.equal(medals, 3);
  assert.equal(completed.size, 3);
  await tab("Work");
  await click("Start a new generation · $350.00");
  await page.getByRole("dialog").locator("input").fill("Rose");
  await click("Pass on the business");
  await tab("Work");
  await page.getByText("Rose · 10 shifts").waitFor();
  assert.equal(await cash(), 35000);
  await page.locator("[data-honor=Entrepreneur]").waitFor();
  await click("Settings");
  await page.getByText("Rose · Generation 2").waitFor();
  await page.getByText(/4 landmarks · 3 gold medals/).waitFor();
  await photo("heir");
  assert.deepEqual(errors, []);
  console.log("Four landmarks, three gold medals and an inherited business passed");
} catch (e) {
  console.error(e, errors, (await page.locator("body").innerText()).slice(0, 3200));
  await photo("failure");
  throw e;
} finally {
  await browser.close();
}
