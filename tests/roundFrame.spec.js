import { expect, showMode, test } from "./helpers/fixtures.js";

test("the Finistère demo stays fully visible on narrow screens", async ({ guestPage: page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await showMode(page, "departments");
  const pill = page.locator(".maps-demo .upgrade-pill").filter({ hasText: "Finistère" });
  await expect(pill).toBeInViewport({ ratio: 1, timeout: 15_000 });
});

test("the Maps header keeps game stats for the round and the keyboard clears the answer", async ({
  guestPage: page,
}) => {
  test.setTimeout(300_000);
  const home = page.locator(".home-hero");
  await expect(home.getByRole("heading", { name: "Maps" })).toBeVisible();
  await expect(home.locator('[aria-haspopup="dialog"]')).toHaveCount(2);
  await expect(home.locator(".home-rules,.match-clock")).toHaveCount(0);
  await expect(page.locator(".home-bottom-right button")).toHaveCount(0);
  await expect(page.locator(".card-actions button")).toHaveText("Jouer en solo");
  if (page.viewportSize().width <= 640) {
    const above = await page.locator(".mode-picker").boundingBox();
    const play = await page.locator(".card-actions .ui-btn--cta").boundingBox();
    const below = page.viewportSize().height;
    const gap = play.y - (above.y + above.height);
    expect(gap).toBeGreaterThanOrEqual(12);
    expect(below - (play.y + play.height)).toBeGreaterThanOrEqual(10);
  }
  await page.locator(".card-actions .ui-btn--cta").click({ timeout: 60_000 });
  const action = page.locator(".hud-round-action");
  await expect(action).toBeVisible();
  await expect(page.locator(".game-layout .globe-backdrop canvas")).toBeVisible();
  const checkFrame = async () => {
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const box = (selector) => document.querySelector(selector).getBoundingClientRect();
            const left = box(".hud-top-left");
            const stats = box(".hud-time");
            const right = box(".hud-round-action");
            const footer = box(".bottom-hud-islands");
            const answer = box(".input-island");
            const vv = window.visualViewport;
            return {
              scoreCentred: Math.abs(stats.left + stats.right - innerWidth) < 2,
              clearSides: left.right <= stats.left && stats.right <= right.left,
              touchTarget: right.width >= 44 && right.height >= 44,
              answerCentred: Math.abs(answer.left + answer.right - innerWidth) < 2,
              atKeyboard: Math.abs(footer.bottom - vv.offsetTop - vv.height) <= 1,
            };
          }),
        { timeout: 60_000 }
      )
      .toEqual({
        scoreCentred: true,
        clearSides: true,
        touchTarget: true,
        answerCentred: true,
        atKeyboard: true,
      });
  };
  await checkFrame();
  await action.click({ timeout: 60_000 });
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
      reachesKeyboard: parseFloat(layer.bottom) < 0 && parseFloat(layer.height) > el.offsetHeight,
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
