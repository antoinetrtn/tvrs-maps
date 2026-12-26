import { expect, test } from "./helpers/fixtures.js";

test("the Maps header keeps game stats for the round and the keyboard clears the answer", async ({
  guestPage: page,
}) => {
  test.setTimeout(180_000);
  const home = page.locator(".home-hero");
  await expect(home.getByRole("heading", { name: "Maps" })).toBeVisible();
  await expect(home.locator('[aria-haspopup="dialog"]')).toBeVisible();
  await expect(home.locator(".home-rules,.match-clock")).toHaveCount(0);
  await expect(page.locator(".home-bottom-right button")).toHaveCount(3);
  await page.locator(".card-actions .ui-btn--cta").click();
  const action = page.locator(".hud-round-action");
  await expect(action).toBeVisible();
  await expect(page.locator(".game-layout .globe-backdrop canvas")).toBeVisible();
  const checkFrame = async () => {
    await expect
      .poll(
        () =>
          page.locator(".top-hud-bar").evaluate(() => {
            const box = (selector) => document.querySelector(selector).getBoundingClientRect();
            const left = box(".hud-top-left");
            const stats = box(".hud-time");
            const right = box(".hud-round-action");
            const footer = box(".bottom-hud-islands");
            const answer = box(".input-island");
            const vv = window.visualViewport;
            return (
              Math.abs(stats.left + stats.right - innerWidth) < 2 &&
              left.right <= stats.left &&
              stats.right <= right.left &&
              right.width >= 44 &&
              right.height >= 44 &&
              Math.abs(answer.left + answer.right - innerWidth) < 2 &&
              Math.abs(footer.bottom - vv.offsetTop - vv.height) <= 1
            );
          }),
        { timeout: 20000 }
      )
      .toBe(true);
  };
  await checkFrame();
  await action.click();
  await expect(action).toHaveAttribute("data-running", "true");
  await page.setViewportSize({ width: 390, height: 844 });
  await checkFrame();
  await page.locator("#q-resp-field").focus();
  await page.setViewportSize({ width: 390, height: 410 });
  await expect(page.locator(".keyboard-mode")).toBeVisible();
  await checkFrame();
  const bar = page.locator(".bottom-hud-islands");
  const fade = await bar.evaluate((el) => {
    const layer = getComputedStyle(el, "::before");
    const gap =
      el.getBoundingClientRect().bottom - el.querySelector("form").getBoundingClientRect().bottom;
    return {
      reachesKeyboard: layer.bottom === "0px" && parseFloat(layer.height) > el.offsetHeight,
      masked: layer.maskImage.includes("linear-gradient"),
      gap,
    };
  });
  expect(fade.reachesKeyboard).toBe(true);
  expect(fade.masked).toBe(true);
  expect(fade.gap).toBeGreaterThanOrEqual(8);
  await page.setViewportSize({ width: 320, height: 568 });
  await checkFrame();
  await page.setViewportSize({ width: 844, height: 390 });
  await checkFrame();
});
