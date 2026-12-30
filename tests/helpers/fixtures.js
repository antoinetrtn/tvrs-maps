import { test as base, expect } from "@playwright/test";

// Accueil invité tel quel : la carte « Solo » est la première du carrousel et celle affichée par défaut.
async function openGuestHome(page) {
  await page.addInitScript(() => {
    localStorage.setItem("tvrs-guest-mode", "true");
  });
  await page.goto("/");
}

export const test = base.extend({
  freshGuestPage: async ({ page }, use) => {
    await openGuestHome(page);
    await use(page);
  },
  // Solo est toujours proposé en premier.
  guestPage: async ({ page }, use) => {
    await openGuestHome(page);
    await page.locator(".ui-card--mode-deck.is-top-card").waitFor();
    // Coordinate-based swipes need the interactive surface, not just the mounted deck.
    await expect(page.locator(".globe-start")).toBeHidden({ timeout: 45_000 });
    await showMode(page, "solo");
    await use(page);
  },
});

/** Fait défiler le carrousel (flèche droite) jusqu'à la carte `modeKey`, quel que soit l'ordre. */
export async function showMode(page, modeKey) {
  const topCard = page.locator(".ui-card--mode-deck.is-top-card");
  for (let i = 0; i < 8; i++) {
    if ((await topCard.getAttribute("data-mode")) === modeKey) return topCard;
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(250);
  }
  await expect(topCard).toHaveAttribute("data-mode", modeKey);
  return topCard;
}

/** Les panneaux (profil…) peuvent se démonter à la fermeture : on vérifie qu'aucun n'est ouvert. */
export async function expectPanelClosed(page, panelSelector) {
  await expect(page.locator(`${panelSelector}.open`)).toHaveCount(0);
}

/**
 * Passe au mode voisin avec le clavier sur le dock, la flèche ou le geste dans le carrousel.
 */
export async function deckStep(page, dir = "right") {
  const active = page.locator('.tvrs-dock .deck-dot[aria-current="true"]');
  if (await active.isVisible()) {
    await active.press(dir === "right" ? "ArrowDown" : "ArrowUp");
    return;
  }
  const arrow = page.locator(`.deck-click-zone.${dir} button`);
  if (await arrow.isVisible()) {
    await arrow.click({ force: true });
    return;
  }
  const box = await page.locator(".deck-stage").boundingBox();
  const y = box.y + box.height / 2;
  const [from, to] = dir === "right" ? [0.8, 0.2] : [0.2, 0.8];
  await page.mouse.move(box.x + box.width * from, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * to, y, { steps: 8 });
  await page.mouse.up();
}

/** Sur mobile, le panneau de données du mode Apprendre s'ouvre via le bouton du HUD. */
export async function openLearnPanel(page) {
  const btn = page.getByRole("button", { name: "Tableau des données" });
  await page.waitForTimeout(400);
  if ((await btn.isVisible()) && !(await page.locator(".game-data-panel").isVisible())) {
    await btn.click();
  }
}

export { expect };
