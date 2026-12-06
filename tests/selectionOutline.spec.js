import { expect, openLearnPanel, showMode, test } from "./helpers/fixtures.js";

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

function altitude(page) {
  return page.evaluate(() => window.__TVRS_GLOBE_EL__.pointOfView().altitude);
}

async function pinch(session, center, from, to) {
  const points = (distance) =>
    [-1, 1].map((side, id) => ({
      id,
      x: center.x + side * distance,
      y: center.y,
    }));
  await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points(from) });
  for (let step = 1; step <= 8; step++) {
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: points(from + ((to - from) * step) / 8),
    });
  }
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

test("Brazil selection renders at three camera altitudes", async ({ page, isMobile }, testInfo) => {
  test.setTimeout(180_000);
  const renderer = testInfo.project.name.endsWith("-webgpu") ? "webgpu" : "webgl";
  const errors = [];
  const gpuError =
    /shader|wgsl|glsl|validation error|render pipeline|GPUDevice|device lost|popErrorScope|Instance reference no longer exists|WebGPU.*fall(?:ing)? back/i;
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    const type = message.type();
    const text = message.text();
    if (
      type === "warning" &&
      text === "THREE.WebGLRenderer: KHR_parallel_shader_compile extension not supported."
    ) {
      return;
    }
    if ((type === "error" || type === "warning") && gpuError.test(text)) errors.push(text);
  });
  await page.addInitScript(() => localStorage.setItem("tvrs-guest-mode", "true"));
  await page.goto(`/?renderer=${renderer}`);
  await expect.poll(() => activeRenderer(page), { timeout: 45_000 }).toBe(renderer);

  const card = await showMode(page, "countries");
  await card.locator(".ui-btn--tile:not(.ui-btn--tile-train)").click();
  await openLearnPanel(page);
  const row = page.locator('.data-panel-row[data-country-key="Brazil"]');
  await page.locator(".data-panel-search-input").fill("Brésil");
  await expect(row).toBeVisible();
  await row.click();
  if (isMobile) await openLearnPanel(page);
  await expect(row).toHaveClass(/selected/);
  if (isMobile) await page.locator(".game-data-panel .ui-icon-btn--panel-close").click();

  const canvas = page.locator("canvas").first();
  await expect(canvas).toBeVisible();
  const bounds = await canvas.boundingBox();
  const center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
  const session = isMobile ? await page.context().newCDPSession(page) : null;
  if (!isMobile) await page.mouse.move(center.x, center.y);

  async function capture(label) {
    // Let the selection tween or the zoom damping finish before sampling the frame.
    await page.waitForTimeout(1800);
    expect(await activeRenderer(page)).toBe(renderer);
    const measured = await altitude(page);
    const path = testInfo.outputPath(`brazil-${renderer}-${label}.png`);
    await page.screenshot({ path, timeout: 60_000 });
    await testInfo.attach(`${label}, altitude ${measured.toFixed(3)}`, {
      path,
      contentType: "image/png",
    });
    return measured;
  }

  const initial = await capture("initial");
  if (isMobile) await pinch(session, center, 35, 95);
  else await page.mouse.wheel(0, -350);
  const near = await capture("near");
  expect(near).toBeLessThan(initial - 0.02);
  if (isMobile) await pinch(session, center, 110, 25);
  else await page.mouse.wheel(0, 700);
  const far = await capture("far");
  expect(far).toBeGreaterThan(initial + 0.02);
  expect(errors).toEqual([]);
});
