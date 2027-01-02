import { measureCartography, parisWindow } from "./measureCartography.js";
import { expect, showMode, test } from "./helpers/fixtures.js";

// The cover must work before the renderer, React, or the motion module starts.
const firstPaint = test.extend({ javaScriptEnabled: false, reducedMotion: "reduce" });
firstPaint("the loading screen follows the system before scripts run", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const cover = page.locator('.globe-start[data-ready="false"]');
  const sign = cover.locator("img.tvrs-film");
  const meter = cover.locator(".meter");
  await expect(cover).toBeVisible();
  await expect(cover).toHaveCSS("background-color", "rgb(30, 37, 41)");
  await expect(sign).toBeVisible();
  await expect(sign).toHaveCSS("filter", "brightness(0) invert(1)");
  await expect(meter).toHaveCSS("color", "rgb(242, 239, 225)");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(cover).toHaveCSS("background-color", "rgb(8, 3, 222)");
  await expect(sign).toHaveCSS("filter", "brightness(0) invert(1)");
  await expect(meter).toHaveCSS("color", "rgb(255, 255, 255)");
});

test("the Finistère demo stays fully visible on narrow screens", async ({ guestPage: page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await showMode(page, "departments");
  const pill = page.locator(".maps-demo .upgrade-pill").filter({ hasText: "Finistère" });
  await expect(pill).toBeInViewport({ ratio: 1, timeout: 15_000 });
});

// Set reduced motion before guestPage loads. Otherwise the home demo can
// request the French flag while the test is starting to watch game requests.
const quizTest = test.extend({ reducedMotion: "reduce" });
quizTest(
  "a globe tap keeps the flag secret until the quiz offers four choices",
  async ({ guestPage: page, isMobile }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: isMobile ? "dark" : "light" });
    const flagRequests = [];
    page.on("request", (req) => {
      if (new URL(req.url()).pathname.startsWith("/flags/")) flagRequests.push(req.url());
    });
    await page.locator(".tvrs-launch > button.tvrs-inverse").click();
    const target = page.locator(".globe-label-element .upgrade-pill");
    await expect(target).toHaveText("???", { timeout: 30_000 });
    await expect(target).toHaveCSS("pointer-events", "none");

    // Aim at a known point in France, then use a real pointer on the canvas.
    const { x, y } = await page.evaluate(async () => {
      const globe = window.__TVRS_GLOBE_EL__;
      const lat = 46.4;
      const lng = 2.4;
      globe.pointOfView({ lat, lng, altitude: 0.63 }, 0);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const rect = globe.renderer().domElement.getBoundingClientRect();
      const pos = globe.getScreenCoords(lat, lng, 0.003);
      return { x: rect.left + pos.x, y: rect.top + pos.y };
    });
    if (isMobile) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
    await expect(target).toBeInViewport();
    await expect(target).toHaveText("???");
    const input = page.locator("#q-resp-field");
    await input.fill("Franc");
    const suggestion = page.getByRole("option", { name: "France" });
    await expect(suggestion).toBeVisible();
    await input.fill("France");
    await expect(suggestion).toBeInViewport();
    if (isMobile) await suggestion.tap();
    else await input.press("Enter");
    await expect(input).toBeFocused();
    await expect(input).toHaveValue("");
    await page.locator(".maps-upgrade").filter({ hasText: "France" }).click();
    const capital = page.getByRole("combobox", { name: "Capitale" });
    await expect(capital).toBeVisible();
    expect(flagRequests).toEqual([]);
    await capital.fill("Paris");
    await capital.press("Enter");
    await expect(page.locator(".quiz-flags img")).toHaveCount(4);
    await expect(page.locator(".globe-label-element img")).toHaveCount(0);
  }
);

test("the Maps header keeps game stats for the round and the keyboard clears the answer", async ({
  guestPage: page,
}) => {
  test.setTimeout(300_000);
  const home = page.locator(".home-hero");
  const docked = await page.locator(".tvrs-dock").isVisible();
  await expect(home.getByRole("heading", { name: "Maps" })).toBeVisible();
  const tools = page.locator(docked ? ".tvrs-dock .maps-tools" : ".home-hero .maps-tools");
  await expect(tools.locator('[aria-haspopup="dialog"]')).toHaveCount(2);
  await expect(home.locator(".home-rules,.match-clock")).toHaveCount(0);
  await expect(page.locator(".home-bottom-right button")).toHaveCount(0);
  const launch = page.locator(".tvrs-launch > button.tvrs-inverse");
  await expect(launch).toHaveText("Jouer en solo");
  const play = await launch.boundingBox();
  const above = await page.locator(".mode-picker").boundingBox();
  expect(play.height).toBeGreaterThanOrEqual(docked ? 44 : 56);
  expect(play.height).toBeLessThanOrEqual(docked ? 50 : 68);
  if (docked) {
    expect(above.width).toBe(64);
    expect(above.x).toBe(20);
    expect(Math.abs(above.y * 2 + above.height - page.viewportSize().height)).toBeLessThan(2);
    expect(play.x).toBeGreaterThan(page.viewportSize().width / 2);
  } else if (page.viewportSize().width <= 640) {
    const below = page.viewportSize().height;
    const gap = play.y - (above.y + above.height);
    expect(gap).toBeGreaterThanOrEqual(12);
    expect(below - (play.y + play.height)).toBeGreaterThanOrEqual(10);
    expect(Math.abs(play.width - above.width)).toBeLessThan(1);
  } else {
    expect(above.x + above.width).toBeLessThan(play.x);
    expect(Math.abs(above.y + above.height / 2 - play.y - play.height / 2)).toBeLessThan(1);
  }
  await launch.click({ timeout: 60_000 });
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
            const dock = document.querySelector(".maps-game-dock");
            return {
              scorePositioned: dock
                ? stats.left > innerWidth / 2
                : Math.abs(stats.left + stats.right - innerWidth) < 2,
              clearSides:
                left.right <= stats.left &&
                (dock ? right.right <= left.left : stats.right <= right.left),
              touchTarget: right.width >= 44 && right.height >= 44,
              answerCentred: Math.abs(answer.left + answer.right - innerWidth) < 2,
              atKeyboard: Math.abs(footer.bottom + (dock ? 20 : 0) - vv.offsetTop - vv.height) <= 1,
            };
          }),
        { timeout: 60_000 }
      )
      .toEqual({
        scorePositioned: true,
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

test("profile sections scroll inside a stable frame", async ({ guestPage: page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator(".maps-tools .maps-star").click();
  const panel = page.locator(".sheet-panel.profile-panel.open");
  await expect(panel).toBeVisible();
  const header = panel.locator(".panel-header");
  const tabs = header.getByRole("tab");
  const bounds = () =>
    panel.evaluate((node) => [
      node.offsetTop,
      node.offsetHeight,
      node.querySelector(".panel-header").offsetHeight,
      node.querySelector('[role="tabpanel"]').offsetHeight,
    ]);
  const reference = await bounds();
  expect(await tabs.count()).toBeGreaterThan(1);
  for (const tab of await tabs.all()) {
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
    expect(await bounds()).toEqual(reference);
    const body = panel.locator(':scope > [role="tabpanel"]');
    await expect(body).toHaveCSS("overflow-y", "auto");
    await expect(body).toHaveJSProperty("scrollTop", 0);
  }
});

test("mobile keyboard keeps the profile or login action within reach", async ({
  guestPage: page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator(".maps-tools .maps-star").click();
  const panel = page.locator(".sheet-panel.profile-panel.open");
  await expect(panel).toBeVisible();
  if (await panel.locator(".profile-guest").isVisible()) {
    await panel.locator(".profile-guest button").click();
    await page.locator(".auth-modal-initial-flow button").nth(1).click();
  }
  const input = page.locator("#profile-username-input, .auth-modal-form input[type=email]").first();
  await input.focus();
  await page.evaluate(() => {
    Object.defineProperties(visualViewport, {
      height: { configurable: true, value: 330 },
      offsetTop: { configurable: true, value: 56 },
    });
    visualViewport.dispatchEvent(new Event("resize"));
  });
  const button = page.locator("[data-tvrs-keyboard] button[type=submit]").first();
  await expect(button).toBeVisible();
  for (const control of [input, button]) {
    await expect
      .poll(() =>
        control.evaluate((el) => {
          const r = el.getBoundingClientRect();
          return [r.y + 2, r.bottom - 2].every(
            (y) => y >= 56 && y <= 386 && el.contains(document.elementFromPoint(r.x + 5, y))
          );
        })
      )
      .toBe(true);
  }
  await page.evaluate(() => {
    Reflect.deleteProperty(visualViewport, "height");
    Reflect.deleteProperty(visualViewport, "offsetTop");
    visualViewport.dispatchEvent(new Event("resize"));
  });
  await expect(page.locator("[data-tvrs-keyboard]")).toHaveCount(0);
});

test("zoom reveals the river and city lights without washing out the terrain", async ({ page }) => {
  await page.route("**/cartography-test", (route) =>
    route.fulfill({ contentType: "text/html", body: "<html></html>" })
  );
  await page.goto("/cartography-test");
  const samples = await page.evaluate(measureCartography);
  expect(samples).toHaveLength(30);
  for (const [i, sample] of samples.entries()) {
    const message = JSON.stringify(sample);
    // Coverage is geographic now. A distant stream should be subpixel.
    expect(sample.width, message).toBeGreaterThan(0);
    expect(sample.width, message).toBeLessThan(3.1);
    if (sample.zoom <= 14) {
      expect(sample.width, message).toBeLessThan(0.1);
      expect(sample.riverPeak, message).toBeLessThan(0.1);
    }
    expect(sample.peak, message).toBeLessThan(0.9);
    expect(sample.light, message).toBeGreaterThan(0.42);
    expect(sample.light, message).toBeGreaterThan(sample.unlit + 0.13);
    const prev = samples[i - 1];
    if (prev?.name === sample.name && prev.dpr === sample.dpr) {
      expect(sample.width, message).toBeGreaterThan(prev.width);
      expect(sample.light, message).toBeGreaterThan(prev.light);
      expect(sample.riverPeak, message).toBeGreaterThan(prev.riverPeak);
    }
    if (sample.zoom === 125) {
      expect(sample.width, message).toBeGreaterThan(2.2);
      expect(sample.light, message).toBeGreaterThan(0.54);
      expect(sample.riverPeak, message).toBeGreaterThan(0.32);
    }
  }
});

test("the Seine darkens with terrain while Paris stays bright", async ({ guestPage: page }) => {
  test.setTimeout(150_000);
  await page.locator(".maps-demo:not([hidden]) .upgrade-pill").first().waitFor({ timeout: 30000 });
  await page.evaluate(() => {
    window.dispatchEvent(new PointerEvent("pointerdown"));
    for (const animation of document.getAnimations()) {
      if (!["sky-paper", "sky-ink"].includes(animation.animationName)) continue;
      animation.pause();
      animation.currentTime = animation.effect.getTiming().duration * 0.97;
    }
  });
  const far = await parisWindow(page, 1.4);
  const mid = await parisWindow(page, 0.65);
  const near = await parisWindow(page, 0.225);
  await page.evaluate(() => {
    for (const animation of document.getAnimations()) {
      if (["sky-paper", "sky-ink"].includes(animation.animationName))
        animation.currentTime = animation.effect.getTiming().duration * 0.06;
    }
  });
  const day = await parisWindow(page, 0.225);
  const message = JSON.stringify({ far, mid, near, day });
  // Allow for subpixel alignment and twinkling at the smallest scale.
  expect(near.light, message).toBeGreaterThan(105);
  expect(mid.light, message).toBeGreaterThan(far.light - 5);
  expect(near.light, message).toBeGreaterThan(far.light);
  // An emissive blue stroke over the city would invert this relationship.
  expect(day.blue, message).toBeGreaterThan(25);
  expect(near.blue, message).toBeLessThan(day.blue);
  expect(near.blue, message).toBeLessThan(75);
});

quizTest(
  "Maps uses Cobalt for the avatar and Hologramme to replay",
  async ({ guestPage: page, isMobile }) => {
    test.setTimeout(180_000);
    page.setDefaultTimeout(30_000);
    const checkBadge = async (control, finish) => {
      const badge = control.locator('[data-tvrs-sticker="icon"]');
      await expect(badge).toHaveAttribute("data-badge", finish, { timeout: 30_000 });
      await expect(badge).toBeInViewport({ ratio: 1 });
      await badge.locator("img").evaluate((img) => img.decode());
      const print = await badge.evaluate((el) => getComputedStyle(el, "::before").backgroundImage);
      expect(print).toContain(finish === "cobalt" ? "cobalt.svg" : "repeating-radial-gradient");
      const box = await control.boundingBox();
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    };
    const profile = page.locator(".maps-tools .maps-star");
    await checkBadge(profile, "cobalt");
    await expect(profile.locator(".invader-avatar")).toHaveCSS("fill", "rgb(255, 255, 255)");
    await page.locator(".tvrs-launch > button.tvrs-inverse").click();
    const action = page.locator(".hud-round-action");
    await expect(action).toBeVisible();
    if ((await action.getAttribute("data-running")) === "false") await action.click();
    await page.locator('.hud-round-action[data-running="true"]').click();
    await page.locator(".modal-actions .confirm").click();
    const replay = page.getByRole("button", { name: "Rejouer" });
    await checkBadge(replay, "hologramme");
    if (isMobile) await replay.tap();
    else await replay.press("Enter");
    await expect(action).toBeVisible();
  }
);
