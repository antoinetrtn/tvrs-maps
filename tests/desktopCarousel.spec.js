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
    const stageBox = await stage.boundingBox();
    for (const button of [previous, next]) {
      const box = await button.boundingBox();
      expect(box.y + box.height).toBeLessThanOrEqual(stageBox.y + 1);
    }
    await next.click();
    await expect(card).toHaveAttribute("data-mode", "capitals");
    await previous.click();
    await expect(card).toHaveAttribute("data-mode", "countries");
    await previous.focus();
    await page.keyboard.press("Enter");
    await expect(card).not.toHaveAttribute("data-mode", "countries");
    await page.keyboard.press("ArrowRight");
    await expect(card).toHaveAttribute("data-mode", "countries");
  }

  await page.screenshot({
    path: test.info().outputPath("carousel.png"),
    animations: "disabled",
  });
});
