// A software renderer can spend longer than the whole 550ms flight on one
// frame. Drive the real globe tween and layer timers with the browser clock.
export async function pauseHomeClock(page) {
  const nextSecond = await page.evaluate(() => Date.now() + 2000);
  await page.clock.pauseAt(new Date(nextSecond));
}

export async function advanceHomeFlight(page, duration) {
  // 32ms samples cover the layer commit, 420ms dissolve and 550ms flight.
  for (let frame = 0; frame < 20; frame++) await page.clock.fastForward(32);
  await page.clock.fastForward(duration - 640);
}
