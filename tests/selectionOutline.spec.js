import { expect, openLearnPanel, showMode, test } from "./helpers/fixtures.js";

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

for (const renderer of ["webgl", "webgpu"]) {
  test(`Brazil selection renders on ${renderer}`, async ({ page, isMobile }) => {
    test.setTimeout(90_000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (
        message.type() === "error" &&
        /shader|wgsl|glsl|validation error|render pipeline/i.test(message.text())
      ) {
        errors.push(message.text());
      }
    });
    await page.addInitScript(() => localStorage.setItem("tvrs-guest-mode", "true"));
    await page.goto(`/?renderer=${renderer}`);
    if (renderer === "webgpu") {
      const adapter = await page.evaluate(async () => Boolean(await navigator.gpu?.requestAdapter()));
      test.skip(!adapter, "No WebGPU adapter on this runner; manual validation still required");
    }

    await page.locator("canvas").first().waitFor({ timeout: 30_000 });
    const card = await showMode(page, "countries");
    await page.locator(".ui-icon-btn--dock-settings").click();
    const settings = page.locator(".sheet-panel.settings-panel");
    await expect(settings.getByRole("switch", { name: "WebGPU" })).toHaveAttribute(
      "aria-checked",
      String(renderer === "webgpu")
    );
    await settings.locator(".ui-icon-btn--panel-close").click();
    await card.locator(".ui-btn--tile:not(.ui-btn--tile-train)").click();
    await openLearnPanel(page);

    const row = page.locator('.data-panel-row[data-country-key="Brazil"]');
    await page.locator(".data-panel-search-input").fill("Brésil");
    await expect(row).toBeVisible();
    await row.click();
    if (isMobile) await openLearnPanel(page);
    await expect(row).toHaveClass(/selected/);
    if (isMobile) await page.locator(".game-data-panel .ui-icon-btn--panel-close").click();

    // Capture only after camera and selection animation have settled.
    await page.waitForTimeout(1800);
    const canvas = page.locator("canvas").first();
    await expect(canvas).toBeVisible();
    await page.screenshot({ path: test.info().outputPath(`brazil-${renderer}.png`) });
    expect(errors).toEqual([]);
  });
}
