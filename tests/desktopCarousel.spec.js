import { expect, test } from "./helpers/fixtures.js";

test("the mode bar supports direct selection, swipes, wheel and keyboard", async ({
  guestPage: page,
  isMobile,
}) => {
  const title = page.locator(".deck-stage");
  const index = page.locator(".deck-dots-row");
  const previous = page.locator(".deck-click-zone.left button");
  const next = page.locator(".deck-click-zone.right button");
  const mode = page.locator(".ui-card--mode-deck");
  await expect(mode).toHaveCount(1);
  await expect(mode).toHaveAttribute("data-mode", "countries");
  await expect(index).toBeVisible();
  await expect(next).toHaveAccessibleDescription("Capitales du Monde");
  if (!isMobile) await page.setViewportSize({ width: 769, height: 700 });
  for (const control of [previous, title, next]) {
    const box = await control.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.y + box.height).toBeLessThan(page.viewportSize().height);
  }
  if (isMobile) {
    const { x, y, width, height } = await title.boundingBox();
    await page.mouse.move(x + width * 0.8, y + height / 2);
    await page.mouse.down();
    await page.mouse.move(x + width * 0.2, y + height / 2, { steps: 5 });
    await page.mouse.up();
    await expect(index).toBeVisible();
    await expect(mode).toHaveAttribute("data-mode", "capitals");
    await previous.click();
  } else {
    await title.hover();
    const deck = page.locator(".cards-deck-wrapper");
    const progress = await title.evaluate(async (element) => {
      element.dispatchEvent(
        new WheelEvent("wheel", { deltaY: 28, bubbles: true, cancelable: true })
      );
      await new Promise((resolve) => requestAnimationFrame(resolve));
      return Number(getComputedStyle(element).getPropertyValue("--wallet-scroll"));
    });
    expect(progress).toBeCloseTo(28 / 72);
    await expect(mode).toHaveAttribute("data-mode", "countries");
    await expect(deck).toHaveCSS("--wallet-scroll", "0");
    await page.mouse.wheel(0, 100);
    await expect(mode).toHaveAttribute("data-mode", "capitals");
    await page.mouse.wheel(0, -100);
    await expect(mode).toHaveAttribute("data-mode", "countries");
    await next.dispatchEvent("wheel", { deltaY: 1, deltaMode: 1, bubbles: true });
    await expect(mode).toHaveAttribute("data-mode", "capitals");
    await next.evaluate((button) => {
      for (const deltaY of [-14, -18, -20, -23, -8, -4])
        button.dispatchEvent(new WheelEvent("wheel", { deltaY, bubbles: true, cancelable: true }));
    });
  }
  await expect(mode).toHaveAttribute("data-mode", "countries");
  await page.keyboard.press("ArrowRight");
  await expect(mode).toHaveAttribute("data-mode", "capitals");
  await page.keyboard.press("ArrowLeft");
  await expect(mode).toHaveAttribute("data-mode", "countries");
  await next.click();
  await expect(mode).toHaveAttribute("data-mode", "capitals");
  await index.getByRole("button", { name: "Capitales du Monde" }).click();
  await expect(mode).toHaveAttribute("data-mode", "capitals");
  await index.getByRole("button", { name: "Montagnes & Fleuves" }).click();
  await expect(index).toBeVisible();
  await expect(mode).toHaveAttribute("data-mode", "rivers_mountains");
  await page.keyboard.press("ArrowLeft");
  await expect(mode).toHaveAttribute("data-mode", "capitals");
  await page.screenshot({ path: test.info().outputPath("navigation.png"), animations: "disabled" });
});
