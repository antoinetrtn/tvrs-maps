import { expect, test } from "./helpers/fixtures.js";

test("les graduations accompagnent le geste et le viseur apparaît seulement en jeu", async ({
  page,
  isMobile,
}) => {
  test.setTimeout(180_000);
  await page.emulateMedia({ colorScheme: isMobile ? "dark" : "light", reducedMotion: "reduce" });
  await page.addInitScript(() => localStorage.setItem("tvrs-guest-mode", "true"));
  await page.goto("/");
  const dial = page.locator(".globe-dial");
  const sight = page.locator(".globe-sight .globe-cross");
  const card = page.locator(".ui-card--mode-deck.is-top-card");
  await expect(card).toBeVisible({ timeout: 45_000 });
  await expect(dial).toBeVisible({ timeout: 45_000 });
  await expect(dial).toHaveCSS("pointer-events", "none");
  await expect(sight).toHaveCount(0);
  await expect
    .poll(
      () =>
        dial.evaluate((el) => {
          const rect = el.getBoundingClientRect();
          const header = document.querySelector(".home-hero").getBoundingClientRect();
          const deck = document.querySelector(".home-stage-container").getBoundingClientRect();
          return (
            rect.width > Math.min(innerWidth, deck.top - header.bottom) * 0.75 &&
            rect.left >= 0 &&
            rect.right <= innerWidth &&
            rect.top >= header.bottom &&
            rect.bottom <= deck.top
          );
        }),
      { timeout: 30_000 }
    )
    .toBe(true);
  const ring = await dial.boundingBox();
  const x = ring.x + ring.width / 2;
  const y = ring.y + ring.height / 2;
  expect(await dial.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
  const longitude = () => page.evaluate(() => window.__TVRS_GLOBE_EL__.pointOfView().lng);
  const initial = await longitude();
  const ticks = dial.locator(".dial-ticks");
  await expect(ticks).toHaveCSS("opacity", "0");
  if (isMobile) {
    const session = await page.context().newCDPSession(page);
    for (let i = 0; i < 5; i++) {
      await session.send("Input.dispatchTouchEvent", {
        type: i ? "touchMove" : "touchStart",
        touchPoints: [{ x: x + 16 * i, y }],
      });
    }
    await expect(ticks).toHaveCSS("opacity", "0.88");
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 64, y, { steps: 4 });
    await expect(ticks).toHaveCSS("opacity", "0.88");
    await page.mouse.up();
  }
  await expect(ticks).toHaveCSS("opacity", "0");
  await expect
    .poll(async () => Math.abs((await longitude()) - initial), { timeout: 15_000 })
    .toBeGreaterThan(1);
  await card.locator(".ui-btn--cta").click();
  await expect(page.locator("#q-resp-field")).toBeVisible({ timeout: 45_000 });
  await expect(sight).toHaveCount(0);
  await expect(page.locator(".globe-label-element .globe-cross").first()).toBeVisible({
    timeout: 30_000,
  });
});
