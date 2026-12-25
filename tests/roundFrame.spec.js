import { expect, test } from "./helpers/fixtures.js";

test("the round keeps the home frame and centres the counters independently of the sticker", async ({
  guestPage: page,
}) => {
  test.setTimeout(120_000);
  const height = await page.locator(".home-hero").evaluate((el) => el.offsetHeight);
  await expect(page.locator(".home-bottom-right")).toHaveCSS("height", height + "px");
  await page.locator(".card-actions .ui-btn--cta").click();
  const action = page.locator(".hud-round-action");
  await expect(action).toHaveAttribute("data-tvrs-sticker", "");
  await expect(page.locator(".top-hud-bar")).toHaveCSS("height", height + "px");
  await expect(page.locator(".bottom-hud-islands")).toHaveCSS("height", height + "px");
  const checkFrame = async () => {
    await expect
      .poll(
        () =>
          page.locator(".top-hud-bar").evaluate((bar) => {
            const box = (selector) => document.querySelector(selector).getBoundingClientRect();
            const left = box(".hud-top-left");
            const stats = box(".hud-time");
            const right = box(".hud-round-action");
            const footer = box(".bottom-hud-islands");
            return (
              Math.abs(stats.left + stats.right - innerWidth) < 2 &&
              left.right <= stats.left &&
              stats.right <= right.left &&
              right.width >= 44 &&
              right.width <= 120 &&
              right.height >= 44 &&
              footer.height === bar.offsetHeight &&
              Math.abs(footer.bottom - innerHeight) <= 1
            );
          }),
        { timeout: 15000 }
      )
      .toBe(true);
  };
  await checkFrame();
  await action.click();
  await expect(action).toHaveAttribute("data-running", "true");
  await expect(action).not.toHaveAttribute("data-tvrs-sticker", "");
  await checkFrame();
  await page.setViewportSize({ width: 320, height: 568 });
  await checkFrame();
  await page.setViewportSize({ width: 844, height: 390 });
  await checkFrame();
});
