import { expect, showMode, test } from "./helpers/fixtures.js";

// Compare CSS pixels across phones and desktop, including on software GPUs.
test.use({ deviceScaleFactor: 1, locale: "fr-FR", actionTimeout: 60_000 });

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
      border: [168, 187, 188],
      selectedBorder: [236, 213, 151],
    };
    const counts = Object.fromEntries(Object.keys(targets).map((key) => [key, 0]));
    // Distinct low-exposure greens and ochres must survive even on the
    // selected country. A solid slate fill used to pass the old pixel test.
    let forest = 0,
      earth = 0,
      litForest = 0,
      lit = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      const r = pixels[i],
        g = pixels[i + 1],
        b = pixels[i + 2];
      if (g > r + 6 && g > b + 3 && g > 33 && g < 94) forest++;
      if (r > g + 8 && g > b + 6 && r > 64 && r < 145) earth++;
      // Exclude the amber selection hatch from the discovery measurement.
      if (g > 100 && g > r + 6 && g > b + 16) litForest++;
      if (g > 96 && g > b + 22 && r > b + 15) lit++;
      for (const [key, rgb] of Object.entries(targets)) {
        const tolerance = key === "border" ? 22 : key === "ocean" ? 14 : 9;
        if (rgb.every((v, j) => Math.abs(v - pixels[i + j]) <= tolerance)) counts[key]++;
      }
    }
    return { ...counts, forest, earth, lit, litForest };
  }, screenshot.toString("base64"));
}

async function checkVeil(page, selector, screenshot) {
  const bar = page.locator(selector);
  await expect(bar).toHaveClass(/\btvrs-veil\b/);
  const docked = await page.locator(".tvrs-dock").isVisible();
  const veil = await bar.evaluate((el) => {
    const layer = getComputedStyle(el, "::before");
    return {
      mask: layer.maskImage,
      blur: layer.backdropFilter,
      localBlur: getComputedStyle(el).backdropFilter,
      content: layer.content,
      rule: getComputedStyle(el, "::after").display,
    };
  });
  if (docked) {
    expect(veil.content).toBe("none");
    if (selector !== ".home-hero") expect(veil.localBlur).toBe("blur(4px)");
  } else {
    await expect(bar).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    expect(veil.mask).toContain("linear-gradient");
    expect(veil.blur).toContain("blur(");
    if (selector !== ".bottom-hud-islands") expect(veil.rule).toBe("none");
  }
  // Measure the composited pixels, including anything painted behind the bar.
  const box = await bar.boundingBox();
  const mean = await page.evaluate(
    async ({ data, box }) => {
      const img = new Image();
      img.src = "data:image/png;base64," + data;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(box.width);
      canvas.height = Math.floor(box.height);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, -Math.round(box.x), -Math.round(box.y));
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let light = 0;
      for (let i = 0; i < pixels.length; i += 4)
        light += pixels[i] * 0.21 + pixels[i + 1] * 0.72 + pixels[i + 2] * 0.07;
      return light / (canvas.width * canvas.height);
    },
    { data: screenshot.toString("base64"), box }
  );
  expect(mean).toBeLessThan(95);
}

test("first globe, dark veils and dimmed terrain survive both themes", async ({
  page,
  isMobile,
}, testInfo) => {
  const renderer = testInfo.project.name.endsWith("-webgpu") ? "webgpu" : "webgl";
  test.setTimeout(300_000);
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
  await page.emulateMedia({ colorScheme: "light" });
  await page.addInitScript(() => localStorage.setItem("tvrs-guest-mode", "true"));
  // Hold geometry back and check the same press covers the entire startup.
  let resume;
  const gate = new Promise((resolve) => {
    resume = resolve;
  });
  await page.route("**/countries-50m-low.json", async (route) => {
    await gate;
    await route.continue();
  });
  try {
    await page.goto(`/?renderer=${renderer}`, { waitUntil: "domcontentloaded" });
    const print = page.locator('.globe-start[data-ready="false"]');
    await expect(print).toBeVisible({ timeout: 45000 });
    await expect(
      page.getByRole("status").filter({ hasText: "Chargement de la carte" })
    ).toHaveClass(/sr-only/);
    await expect(page.locator(".geo-status-wrapper")).toHaveCount(0);
    await expect(print.locator(".meter")).toBeVisible();
    await expect(print).toHaveCSS("background-color", "rgb(248, 247, 239)");
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(print).toHaveCSS("background-color", "rgb(30, 37, 41)");
    await expect(print.locator(".meter")).toHaveCSS("color", "rgb(242, 239, 225)");
    await page.emulateMedia({ colorScheme: "light" });
    await expect(print).toHaveCSS("background-color", "rgb(248, 247, 239)");
    await expect(print.locator(".meter")).toHaveCSS("color", "rgb(16, 16, 16)");
    await expect(print.locator(".meter > i")).toBeVisible();
    const reduced = await page.evaluate(
      () => matchMedia("(prefers-reduced-motion: reduce)").matches
    );
    await expect(print.locator(reduced ? "img.tvrs-film" : "canvas.tvrs-film")).toBeVisible();
    await print.locator("img").evaluate((img) => img.decode());
    expect(
      await print.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return (
          r.width === innerWidth &&
          r.height === innerHeight &&
          document.elementFromPoint(2, 2) === el
        );
      })
    ).toBe(true);
    await print.screenshot({ scale: "css", path: testInfo.outputPath("first.png") });
  } finally {
    resume();
  }
  await expect(page.locator('.globe-start[data-ready="true"]')).toHaveCount(1, { timeout: 45000 });
  await expect(page.locator(".globe-start")).toBeHidden({ timeout: 45000 });
  const home = await page.screenshot({ scale: "css", path: testInfo.outputPath("home-light.png") });
  await checkVeil(page, ".home-hero", home);
  const card = await showMode(page, "solo");
  await card.locator(".ui-btn--cta").click();
  const answer = page.locator("#q-resp-field");
  await expect(answer).toBeVisible();
  await expect.poll(() => activeRenderer(page), { timeout: 45_000 }).toBe(renderer);
  const info = isMobile ? page.locator(".score-pill") : page.locator(".ui-btn--hud-island");
  await info.click();
  const row = page.locator('.data-panel-row[data-country-key="Brazil"]');
  await row.scrollIntoViewIfNeeded({ timeout: 60_000 });
  await row.click();
  if (isMobile) await info.click();
  await expect(row).toHaveClass(/selected/);
  const panelClose = page.locator(".game-data-panel .ui-icon-btn--panel-close");
  if (await panelClose.isVisible()) await panelClose.click();

  await page.waitForTimeout(2000);
  const framing = await page.evaluate(() => window.__TVRS_GLOBE_EL__.pointOfView());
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
  expect(counts.earth).toBeGreaterThan(300);
  expect(counts.border).toBeGreaterThan(30);
  expect(counts.forest).toBeGreaterThan(300);
  expect(counts.selectedBorder).toBeGreaterThan(20);
  for (const colorScheme of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme });
    const frame = await page.screenshot({
      scale: "css",
      path: testInfo.outputPath("round-" + colorScheme + ".png"),
    });
    await checkVeil(page, ".top-hud-bar", frame);
    await checkVeil(page, ".bottom-hud-islands", frame);
    for (const arrow of [".prev-btn", ".next-btn"]) {
      const ink = isMobile
        ? "rgb(246, 243, 231)"
        : await page
            .locator(".maps-game-dock .tvrs-switch")
            .evaluate((el) => getComputedStyle(el).color);
      await expect(page.locator(arrow + " svg")).toHaveCSS("color", ink);
    }
  }
  await answer.click();
  await expect(answer).toBeFocused();
  await page.screenshot({ path: testInfo.outputPath(`graphite-${renderer}-answer.png`) });
  await answer.fill("Brésil");
  await answer.press("Enter");
  await expect(page.locator(".score-pill")).toHaveText("1", { timeout: 15000 });
  await page.waitForTimeout(2400);
  // Play flies to a different neighbour after the answer. Measure the same
  // patch of Brazil in both shots, regardless of the next random country.
  await page.evaluate((pov) => {
    window.__TVRS_GLOBE_EL__.pointOfView(pov, 0);
  }, framing);
  await page.waitForFunction((pov) => {
    const current = window.__TVRS_GLOBE_EL__.pointOfView();
    return Math.abs(current.lat - pov.lat) < 0.1 && Math.abs(current.lng - pov.lng) < 0.1;
  }, framing);
  const after = await inspectPixels(
    page,
    await page.screenshot({
      clip: { x: 0, y, width: page.viewportSize().width, height: Math.floor(controls.y) - y },
      path: testInfo.outputPath("discovery.png"),
    })
  );
  expect(after.litForest).toBeGreaterThan(counts.litForest * 1.15 + 150);
  expect(errors).toEqual([]);
});

async function activeRenderer(page) {
  return page.evaluate(async () => {
    const renderer = window.__TVRS_GLOBE_EL__?.renderer();
    if (!renderer?.domElement.isConnected) return null;
    if (renderer.isWebGPURenderer && renderer.hasInitialized()) {
      if (renderer.backend.isWebGLBackend) return "webgl-fallback";
      if (renderer.backend.isWebGPUBackend && renderer.backend.device) {
        const lost = await Promise.race([
          renderer.backend.device.lost.then(() => true),
          new Promise((resolve) => setTimeout(resolve, 0, false)),
        ]);
        return lost ? "webgpu-device-lost" : "webgpu";
      }
    }
    if (renderer.isWebGLRenderer && !renderer.getContext().isContextLost()) return "webgl";
    return null;
  });
}
