import { expect, showMode, test } from "./helpers/fixtures.js";

test.use({
  launchOptions: {
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--enable-unsafe-webgpu",
      "--ignore-gpu-blocklist",
      "--no-sandbox",
    ],
  },
});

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
      ocean: [16, 17, 20],
      land: [59, 62, 67],
      border: [146, 150, 155],
      selected: [73, 60, 43],
      selectedBorder: [242, 202, 131],
    };
    const counts = Object.fromEntries(Object.keys(targets).map((key) => [key, 0]));
    for (let i = 0; i < pixels.length; i += 4) {
      for (const [key, rgb] of Object.entries(targets)) {
        const tolerance = key === "border" ? 22 : 9;
        if (rgb.every((v, j) => Math.abs(v - pixels[i + j]) <= tolerance)) counts[key]++;
      }
    }
    return counts;
  }, screenshot.toString("base64"));
}

for (const renderer of ["webgl", "webgpu"]) {
  test(`Graphite actual game render on ${renderer}`, async ({ page, isMobile }) => {
    test.setTimeout(90_000);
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
    await page.addInitScript(() => {
      localStorage.setItem("tvrs-guest-mode", "true");
      // Record successful context creation for the actual globe canvas, not just
      // navigator.gpu availability or the requested renderer preference.
      const native = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        const context = native.call(this, type, ...args);
        if (context && /^(webgpu|webgl2?)$/.test(type)) this.dataset.testContext = type;
        return context;
      };
    });
    await page.goto(`/?renderer=${renderer}`);
    const card = await showMode(page, "countries");
    await card.locator(".ui-btn--cta").click();
    await expect(page.locator("#q-resp-field")).toBeVisible();

    const canvas = page.locator(".globe-container canvas").first();
    await expect(canvas).toBeVisible();
    await expect(canvas).toHaveAttribute(
      "data-test-context",
      renderer === "webgpu" ? "webgpu" : /webgl2?/,
      { timeout: 30_000 }
    );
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
    const screenshot = await page.screenshot({ path: test.info().outputPath(`graphite-${renderer}.png`) });
    await expect(canvas).toHaveAttribute(
      "data-test-context",
      renderer === "webgpu" ? "webgpu" : /webgl2?/
    );
    const counts = await inspectPixels(page, screenshot);
    console.info("Graphite rendered pixel counts", renderer, counts);
    expect(counts.ocean).toBeGreaterThan(100);
    expect(counts.land).toBeGreaterThan(100);
    expect(counts.border).toBeGreaterThan(30);
    expect(counts.selected).toBeGreaterThan(100);
    expect(counts.selectedBorder).toBeGreaterThan(20);
    expect(errors).toEqual([]);
  });
}
