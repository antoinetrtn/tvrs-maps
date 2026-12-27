import { activeRenderer, expect, showMode, test } from "./helpers/fixtures.js";

async function inspectPixels(page, screenshot) {
  return page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const targets = {
      // Offshore Atlantic near Brazil after the cobalt tint blends with bathymetry.
      ocean: [18, 32, 156],
      land: [65, 89, 98],
      border: [168, 187, 188],
      selected: [48, 80, 90],
      selectedBorder: [236, 213, 151],
    };
    const counts = Object.fromEntries(Object.keys(targets).map((key) => [key, 0]));
    for (let i = 0; i < pixels.length; i += 4) {
      for (const [key, rgb] of Object.entries(targets)) {
        const tolerance = key === "border" ? 22 : key === "ocean" ? 14 : 9;
        if (rgb.every((v, j) => Math.abs(v - pixels[i + j]) <= tolerance)) counts[key]++;
      }
    }
    return counts;
  }, screenshot.toString("base64"));
}

test("Ardoise renders the selected country", async ({ page, isMobile }, testInfo) => {
  const renderer = testInfo.project.name.endsWith("-webgpu") ? "webgpu" : "webgl";
  test.setTimeout(180_000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      /shader|wgsl|glsl|validation error|render pipeline/i.test(message.text())
    ) {
      errors.push(message.text());
    }
  });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.addInitScript(() => localStorage.setItem("tvrs-guest-mode", "true"));
  await page.goto(`/?renderer=${renderer}`);
  const card = await showMode(page, "countries");
  await card.locator(".ui-btn--cta").click();
  const answer = page.locator("#q-resp-field");
  await expect(answer).toBeVisible();
  await expect.poll(() => activeRenderer(page), { timeout: 45_000 }).toBe(renderer);
  const info = isMobile ? page.locator(".score-pill") : page.locator(".ui-btn--hud-island");
  await info.click();
  const row = page.locator('.data-panel-row[data-country-key="Brazil"]');
  await row.scrollIntoViewIfNeeded();
  await row.click();
  if (isMobile) await info.click();
  await expect(row).toHaveClass(/selected/);
  const panelClose = page.locator(".game-data-panel .ui-icon-btn--panel-close");
  if (await panelClose.isVisible()) await panelClose.click();

  await page.waitForTimeout(2000);
  // Only sample the play area. A dark toolbar used to pass the ocean check by itself.
  const header = await page.locator(".top-hud-bar").boundingBox();
  const controls = await page.locator(".bottom-hud-islands").boundingBox();
  const y = Math.ceil(header.y + header.height);
  const screenshot = await page.screenshot({
    clip: { x: 0, y, width: page.viewportSize().width, height: Math.floor(controls.y) - y },
    path: test.info().outputPath(`graphite-${renderer}.png`),
  });
  await expect.poll(() => activeRenderer(page)).toBe(renderer);
  const counts = await inspectPixels(page, screenshot);
  console.info("Ardoise rendered pixel counts", renderer, counts);
  expect(counts.ocean).toBeGreaterThan(100);
  expect(counts.land).toBeGreaterThan(100);
  expect(counts.border).toBeGreaterThan(30);
  expect(counts.selected).toBeGreaterThan(100);
  expect(counts.selectedBorder).toBeGreaterThan(20);
  await answer.click();
  await expect(answer).toBeFocused();
  await page.screenshot({ path: testInfo.outputPath(`graphite-${renderer}-answer.png`) });
  expect(errors).toEqual([]);
});
