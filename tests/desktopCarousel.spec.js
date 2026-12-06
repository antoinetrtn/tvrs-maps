import { expect, test } from "./helpers/fixtures.js";

test("desktop navigation is above the cards; mobile pagination stays below", async ({
  guestPage: page,
  isMobile,
}) => {
  const stage = page.locator(".deck-stage");
  const dots = page.locator(".deck-dots-row");
  const previous = page.locator(".deck-click-zone.left button");
  const next = page.locator(".deck-click-zone.right button");
  const card = page.locator(".ui-card--mode-deck.is-top-card");

  await expect(stage).toBeVisible();
  await expect(card).toHaveAttribute("data-mode", "countries");

  if (isMobile) {
    await expect(previous).toBeHidden();
    await expect(next).toBeHidden();
    expect((await dots.boundingBox()).y).toBeGreaterThanOrEqual(
      (await stage.boundingBox()).y + (await stage.boundingBox()).height
    );
  } else {
    await expect(previous).toBeVisible();
    await expect(next).toBeVisible();
    await expect(previous.locator(".deck-arrow-label")).toBeVisible();
    await expect(next.locator(".deck-arrow-label")).toBeVisible();
    const counter = dots.locator(".deck-counter");
    for (const width of [769, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => document.fonts.ready);
      const [stageBox, previousBox, dotsBox, nextBox] = await Promise.all(
        [stage, previous, dots, next].map((item) => item.boundingBox())
      );
      expect(previousBox.x + previousBox.width).toBeLessThan(dotsBox.x);
      expect(dotsBox.x + dotsBox.width).toBeLessThan(nextBox.x);
      expect(previousBox.width).toBeCloseTo(nextBox.width, 0);
      expect(previousBox.y).toBeCloseTo(nextBox.y, 0);
      expect(dotsBox.y + dotsBox.height / 2).toBeCloseTo(previousBox.y + previousBox.height / 2, 0);
      expect(nextBox.y + nextBox.height).toBeLessThanOrEqual(stageBox.y + 1);
      expect(
        await counter.evaluate((element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          return new Set(Array.from(range.getClientRects(), ({ top }) => top)).size;
        })
      ).toBe(1);
      for (const button of [previous, next]) {
        expect(
          await button.evaluate((element) => {
            const buttonBox = element.getBoundingClientRect();
            return Array.from(element.children).every((child) => {
              const box = child.getBoundingClientRect();
              return box.left >= buttonBox.left && box.right <= buttonBox.right;
            });
          })
        ).toBe(true);
      }
    }
    await next.click();
    await expect(card).toHaveAttribute("data-mode", "capitals");
    await expect(dots.locator('[aria-current="true"]')).toHaveCount(1);
    await previous.click();
    await expect(card).toHaveAttribute("data-mode", "countries");
    await previous.focus();
    await page.keyboard.press("Enter");
    await expect(card).not.toHaveAttribute("data-mode", "countries");
    await page.keyboard.press("ArrowRight");
    await expect(card).toHaveAttribute("data-mode", "countries");
    await page.setViewportSize({ width: 1024, height: 900 });
    await next.click();
    await expect(card).toHaveAttribute("data-mode", "capitals");
    await page.mouse.move(0, 0);
    await page.locator(".cards-deck-wrapper").screenshot({
      path: test.info().outputPath("carousel-capitals.png"),
      animations: "disabled",
    });
  }

  await page.screenshot({
    path: test.info().outputPath("carousel.png"),
    animations: "disabled",
  });
});
