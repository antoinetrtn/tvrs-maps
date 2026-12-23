import { expect, test } from "./helpers/fixtures.js";
import { advanceHomeFlight, pauseHomeClock } from "./helpers/homeFlight.js";

const IPHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

const DOT = {
  countries: /Pays du/,
  departments: /Départements/,
  us_states: /États/,
};

async function clickModeDot(page, mode) {
  await page.locator(".mode-toggle").click();
  const button = page.locator(".deck-dots-row button").filter({ hasText: DOT[mode] }).first();
  await button.click();
}

async function waitForGlobe(page) {
  await page.locator(".ui-card--mode-deck.is-top-card").waitFor({ timeout: 30_000 });
  await page.locator("canvas").first().waitFor({ timeout: 30_000 });
}

async function startCameraLog(page, ms = 1400) {
  // Start at the actual selection. Opening the menu can take longer than
  // the entire measurement window on a software-rendered browser.
  await page.evaluate((duration) => {
    const row = document.querySelector(".deck-dots-row");
    row.addEventListener(
      "click",
      () => {
        window.__TVRS_CAMERA_LOG__ = [];
        const t0 = performance.now();
        window.__TVRS_CLICK_T__ = t0;
        const id = setInterval(() => {
          const cam = window.__TVRS_CAMERA_TEST__;
          const layer = window.__TVRS_LAYER_TEST__;
          const pov = cam?.getCurrent?.() || null;
          window.__TVRS_CAMERA_LOG__.push({
            t: performance.now() - t0,
            durationMs: cam?.durationMs ?? null,
            startedAt: cam?.startedAt ?? null,
            target: cam?.target || null,
            pov,
            effectiveMode: layer?.effectiveMode,
            progress: layer?.transitionProgress,
          });
          if (performance.now() - t0 >= duration) clearInterval(id);
        }, 16);
      },
      { once: true, capture: true }
    );
  }, ms);
}

async function readCameraLog(page) {
  return page.evaluate(() => window.__TVRS_CAMERA_LOG__ || []);
}

test.use(IPHONE);
test.beforeEach(async ({ page }) => {
  await page.clock.install();
});

test.describe("Homepage camera fly (iPhone viewport, touch)", () => {
  test("world → départements → US → world has no blank frame and monotonic camera progress", async ({
    freshGuestPage: page,
  }) => {
    await waitForGlobe(page);
    await expect(page.locator(".ui-card--mode-deck.is-top-card")).toHaveAttribute(
      "data-mode",
      "countries"
    );
    await page.waitForTimeout(2000);
    await pauseHomeClock(page);

    const worldAltitude = await page.evaluate(() => window.__TVRS_CAMERA_TEST__.target.altitude);
    await startCameraLog(page, 1400);
    await clickModeDot(page, "departments");
    await advanceHomeFlight(page, 1400);
    const toFrance = await readCameraLog(page);
    const clickT = await page.evaluate(() => window.__TVRS_CLICK_T__ || 0);
    const flights = await page.evaluate(() => window.__TVRS_CAMERA_TEST__?.flights || []);
    const franceFlight = flights.find(
      (f) => f.target && Math.abs(f.target.lat - 46.2) < 2 && (f.durationMs ?? 0) > 0
    );
    expect(flights.filter((f) => Math.abs(f.target.lat - 46.2) < 2)).toHaveLength(1);
    expect(franceFlight, "camera fly toward France should start on click").toBeTruthy();
    expect(clickT, "in-page click timestamp should be recorded").toBeGreaterThan(0);
    expect(
      franceFlight.startedAt - clickT,
      "fly should start within 150ms of the card click"
    ).toBeLessThan(150);

    const franceFlies = toFrance.filter(
      (s) => s.target && Math.abs(s.target.lat - 46.2) < 2 && (s.durationMs ?? 0) > 0
    );
    expect(franceFlies.length).toBeGreaterThan(0);

    const povs = toFrance.map((s) => s.pov).filter((p) => p && Number.isFinite(p.lat));
    expect(povs.length).toBeGreaterThan(3);
    const startLat = povs[0].lat;
    const startAlt = povs[0].altitude;
    // Latitude should generally head toward ~46, altitude should not snap.
    const later = povs.slice(Math.floor(povs.length * 0.5));
    const latCloser = later.some((p) => Math.abs(p.lat - 46.2) < Math.abs(startLat - 46.2) - 0.5);
    const noAltSnap = povs.every((p, i) => {
      if (i === 0) return true;
      return Math.abs(p.altitude - povs[i - 1].altitude) < 0.8;
    });
    expect(latCloser || Math.abs(startLat - 46.2) < 2, "lat should progress toward France").toBe(
      true
    );
    expect(noAltSnap, "altitude should not snap between samples").toBe(true);

    // Canvas must not go fully blank/grey over the globe mid-area.
    const shot = await page.screenshot({ type: "png" });
    expect(shot.byteLength).toBeGreaterThan(20_000);

    await startCameraLog(page, 1400);
    await clickModeDot(page, "us_states");
    await advanceHomeFlight(page, 1400);
    const toUs = await readCameraLog(page);
    const usFlies = toUs.filter(
      (s) => s.target && Math.abs(s.target.lng + 95.85) < 3 && (s.durationMs ?? 0) > 0
    );
    expect(usFlies.length, "camera should retarget toward the USA").toBeGreaterThan(0);
    const usZeroSnap = toUs.some(
      (s) => s.target && Math.abs(s.target.lng + 95.85) < 3 && s.durationMs === 0 && s.t < 50
    );
    expect(usZeroSnap, "interrupted retarget must not snap (duration 0) to the USA").toBe(false);

    await startCameraLog(page, 1400);
    await clickModeDot(page, "countries");
    await advanceHomeFlight(page, 1400);
    const toWorld = await readCameraLog(page);
    const worldFlies = toWorld.filter(
      (s) =>
        s.target &&
        (s.durationMs ?? 0) > 0 &&
        Math.abs((s.target.altitude ?? 0) - worldAltitude) < 0.01
    );
    expect(worldFlies.length, "camera should fly back to world framing").toBeGreaterThan(0);

    // Sample the France-area crop from a screenshot: not a flat grey/black fill.
    const png = await page.screenshot({
      type: "png",
      clip: { x: 90, y: 140, width: 210, height: 260 },
    });
    expect(png.byteLength).toBeGreaterThan(2_000);
  });
});
