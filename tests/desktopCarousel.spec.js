import { expect, test } from "./helpers/fixtures.js";

test("desktop wallet slides by wheel and Next; mobile pagination stays below", async ({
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
  await expect(previous).toBeHidden();

  if (isMobile) {
    await expect(next).toBeHidden();
    expect((await dots.boundingBox()).y).toBeGreaterThanOrEqual(
      (await stage.boundingBox()).y + (await stage.boundingBox()).height
    );
  } else {
    await page.setViewportSize({ width: 769, height: 700 });
    await expect(next.getByText("Capitales du Monde")).toBeVisible();
    await expect(next).toHaveAccessibleDescription("Capitales du Monde");
    const [stageBox, nextBox] = await Promise.all([stage.boundingBox(), next.boundingBox()]);
    expect(nextBox.y).toBeGreaterThanOrEqual(stageBox.y + stageBox.height + 16);
    expect(nextBox.y + nextBox.height).toBeLessThan(700);

    const tabs = stage.locator(".wallet-card-label:visible");
    await expect(tabs).toHaveCount(2);
    const rects = await tabs.evaluateAll((elements) =>
      elements.map((element) => element.getBoundingClientRect().top)
    );
    expect(new Set(rects).size).toBe(2);

    await stage.hover();
    const deck = page.locator(".cards-deck-wrapper");
    const partialOffset = await stage.evaluate(async (element) => {
      element.dispatchEvent(
        new WheelEvent("wheel", { deltaY: 28, bubbles: true, cancelable: true })
      );
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const front = element.querySelector(".is-top-card");
      const transition = front
        .getAnimations()
        .find((item) => item.transitionProperty === "transform");
      const target = transition?.effect.getKeyframes().at(-1)?.transform;
      return {
        progress: getComputedStyle(element).getPropertyValue("--wallet-scroll"),
        offset: new DOMMatrixReadOnly(target ?? getComputedStyle(front).transform).m42,
      };
    });
    expect(Number(partialOffset.progress)).toBeCloseTo(28 / 72);
    expect(partialOffset.offset).toBeGreaterThan(0);
    await expect(card).toHaveAttribute("data-mode", "countries");
    await expect(deck).toHaveCSS("--wallet-scroll", "0");
    await page.mouse.wheel(0, 100);
    await expect(card).toHaveAttribute("data-mode", "capitals");
    await page.mouse.wheel(0, -100);
    await expect(card).toHaveAttribute("data-mode", "countries");
    await next.hover();
    await next.dispatchEvent("wheel", { deltaY: 1, deltaMode: 1, bubbles: true });
    await expect(card).toHaveAttribute("data-mode", "capitals");
    await expect(card).toHaveCSS("animation-name", "wallet-card-enter");
    await next.evaluate((button) => {
      for (const deltaY of [-14, -18, -20, -23, -8, -4]) {
        button.dispatchEvent(new WheelEvent("wheel", { deltaY, bubbles: true, cancelable: true }));
      }
    });
    await expect(card).toHaveAttribute("data-mode", "countries");
    await page.keyboard.press("ArrowRight");
    await expect(card).toHaveAttribute("data-mode", "capitals");
    await page.keyboard.press("ArrowLeft");
    await expect(card).toHaveAttribute("data-mode", "countries");
    await next.click();
    await expect(card).toHaveAttribute("data-mode", "capitals");
    await stage.getByRole("button", { name: "Montagnes & Fleuves" }).click();
    await expect(card).toHaveAttribute("data-mode", "rivers_mountains");
    await page.keyboard.press("ArrowLeft");
    await expect(card).toHaveAttribute("data-mode", "capitals");

    await page.setViewportSize({ width: 1024, height: 768 });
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
