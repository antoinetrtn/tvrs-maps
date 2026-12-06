import { expect, openLearnPanel, test } from "./helpers/fixtures.js";

test("compact display persists, hides map flags and keeps game controls available", async ({
  guestPage: page,
  isMobile,
}) => {
  test.setTimeout(150_000);
  const app = page.locator(".app-container");
  const openSettings = () => page.locator(".ui-icon-btn--dock-settings").click();
  const settings = page.locator(".sheet-panel.settings-panel");
  const toggle = settings.getByRole("switch", { name: "Mode compact" });
  const countryCard = page.locator(".ui-card--mode-deck.is-top-card");
  await openSettings();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await toggle.click();
  await expect(app).toHaveAttribute("data-display-density", "compact");
  await settings.locator(".ui-icon-btn--panel-close").click();
  await page.reload();
  await expect(app).toHaveAttribute("data-display-density", "compact");
  await expect(countryCard).toBeVisible();

  await countryCard.locator(".ui-btn--tile:not(.ui-btn--tile-train)").click();
  await openLearnPanel(page);
  await page.locator(".data-panel-search-input").fill("Brésil");
  await page.locator('.data-panel-row[data-country-key="Brazil"]').click();
  if (isMobile) {
    await openLearnPanel(page);
    await page.locator(".game-data-panel .ui-icon-btn--panel-close").click();
  }
  const flag = page.locator('.globe-label-flag[src="/flags/br.svg"]').first();
  await expect(flag).toBeAttached();
  await expect(flag).toBeHidden();
  await expect(
    flag.locator("xpath=ancestor::div[contains(@class,'globe-label-element')]")
  ).toBeAttached();

  await page.goto("/");
  await countryCard.locator(".ui-btn--cta").click();
  const field = page.locator("#q-resp-field");
  await field.click();
  await expect(field).toBeFocused();
  await expect(page.locator(".top-hud-bar")).toBeVisible();
  await field.fill("Brésil");
  await expect(field).toHaveValue("Brésil");

  await page.goto("/");
  await openSettings();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await toggle.click();
  await expect(app).not.toHaveAttribute("data-display-density", "compact");
  await page.reload();
  await expect(app).not.toHaveAttribute("data-display-density", "compact");
});
