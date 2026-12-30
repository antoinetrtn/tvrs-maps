import { expect, test } from "./helpers/fixtures.js";

test.use({ reducedMotion: "reduce" });

// The globe is exercised in roundFrame.spec.js. This spec checks the real
// home, settings and local fonts without waiting on the WebGL renderer.
test.beforeEach(async ({ page }) => {
  await page.route(/\/GlobeMap(?:\.jsx|-[\w-]+\.js)(?:\?.*)?$/, (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: 'document.querySelector(".globe-start").dataset.ready = "true"; export default () => null;',
    })
  );
});

test("Maps keeps the shared title and reading faces through nested labels", async ({
  guestPage: page,
  isMobile,
}) => {
  await page.emulateMedia({ colorScheme: isMobile ? "dark" : "light" });
  const title = page.locator(".home-hero-title span");
  const launch = page.locator(".tvrs-launch > .tvrs-inverse span").first();
  const mode = page.locator(
    isMobile ? '.tvrs-reel [aria-current="true"] span' : '.tvrs-dock [aria-current="true"]'
  );
  await expect(title).toHaveCSS("font-family", /Crimson Pro/);
  await expect(launch).toHaveCSS("font-family", /Crimson Pro/);
  await expect(launch).toHaveCSS("font-weight", "400");
  await expect(mode).toHaveCSS("font-family", /Archivo/);
  await page.locator(".maps-tools").getByRole("button", { name: "Réglages" }).press("Enter");
  const sheet = page.locator(".settings-panel.open");
  await expect(sheet).toBeVisible();
  await expect(sheet.locator(".panel-title")).toHaveCSS("font-family", /Crimson Pro/);
  await expect(sheet.locator(".ui-settings-label").first()).toHaveCSS("font-family", /Archivo/);
  await expect(sheet.locator(".ui-option-label").first()).toHaveCSS("font-family", /Archivo/);
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family);
  });
  expect(fonts).toContainEqual(expect.stringMatching(/Crimson Pro/));
  expect(fonts).toContainEqual(expect.stringMatching(/Archivo/));
});
