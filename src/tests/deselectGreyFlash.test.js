import { describe, expect, it } from "vitest";

import { DESELECT_FADE_START } from "../config/gameConfig";
import { WORLD_PALETTE } from "../config/worldPaletteTokens";
import { GLITCH_FRAGMENT_BODY, GLITCH_FRAGMENT_DECLARATIONS } from "../globe/render/globeShaders";
import { PAINTED_SELECTION_GLSL_BODY } from "../globe/render/paintedTerrain";
import {
  REGIONAL_HOME_RESTING_LAND,
  resolvePolygonShaderMode,
  resolveRestingColorForFeature,
} from "../globe/render/polygonColorResolver";
import glitchNodeSrc from "../globe/render/webgpu/glitchNode.js?raw";
import {
  FEATURE_FRANCE,
  FEATURE_SPAIN,
  renderPolygons,
  resetGlobePolygonTestGlobals,
  summarizeFeatureOutput,
} from "./globePolygons/testHelpers";

// Regression: deselecting an unfound country (France → Belgium) flashed the raw lit grey
// (cold, undimmed) during the fade, then the selection umber for one frame, before the
// resting blackout look. The fade must settle to the blackout formula on both renderers.
describe("deselect fade settles to the unfound blackout look", () => {
  it("starts above the shader transition threshold", () => {
    expect(DESELECT_FADE_START).toBeGreaterThan(0.006);
    expect(DESELECT_FADE_START).toBeLessThan(0.05);
  });

  it("GLSL: settle colour is the blackout rest colour, not the raw lit grey", () => {
    expect(GLITCH_FRAGMENT_DECLARATIONS).toMatch(/uniform float uShowcaseLights;/);
    expect(GLITCH_FRAGMENT_DECLARATIONS).toMatch(/uniform float uIsRegionalMode;/);
    expect(GLITCH_FRAGMENT_DECLARATIONS).toMatch(/uniform sampler2D uBiomeMap;/);
    expect(GLITCH_FRAGMENT_BODY).toMatch(/vec3 settleColor = mix\(unfoundRestColor/);
    expect(GLITCH_FRAGMENT_BODY).not.toMatch(/settleColor = mix\(litRestingColor/);
    expect(GLITCH_FRAGMENT_BODY).toMatch(/mix\(staticVec, unfoundRestColor, deselectDone\)/);
    expect(GLITCH_FRAGMENT_BODY).toMatch(/mix\(0\.36, 0\.74, uIsRegionalMode\)/);
    expect(GLITCH_FRAGMENT_BODY).toMatch(/uBiomeMap/);
    expect(GLITCH_FRAGMENT_BODY).toMatch(
      /float biomeShown = max\(uShowcaseLights, uIsRegionalMode\);/
    );
    expect(GLITCH_FRAGMENT_BODY).toMatch(
      /vec3 selLand = mix\(unfoundRestColor, selNight, restBlackout\);/
    );
    expect(PAINTED_SELECTION_GLSL_BODY).toMatch(
      /unfoundRestColor \*= 1.0 \+ terrainDetail\(selUv\)/
    );
    // Outline and halo dissolve progressively without abruptly vanishing on frame 1 of deselect
    expect(GLITCH_FRAGMENT_BODY).not.toMatch(/edgeOn = .*\(1\.0 - transitionActive\)/);
    expect(GLITCH_FRAGMENT_BODY).toMatch(/step\(0\.01, cityOn \+ wallOn \+ edgeOuter\)/);
  });

  it("WebGPU TSL mirrors the same settle colour and textured selection surface", () => {
    expect(glitchNodeSrc).toMatch(/uShowcaseLights: mirrorUniform/);
    expect(glitchNodeSrc).toMatch(/uIsRegionalMode: mirrorUniform/);
    expect(glitchNodeSrc).toMatch(/getBiomeTexture/);
    expect(glitchNodeSrc).toMatch(/const settleColor = mix\(\s*restColor/);
    expect(glitchNodeSrc).toMatch(/mix\(staticVec, restColor, deselectDone\)/);
    expect(glitchNodeSrc).toMatch(/mix\(float\(0\.36\), float\(0\.74\), regional\)/);
    expect(glitchNodeSrc).toMatch(/biomeLand/);
    expect(glitchNodeSrc).toMatch(/const biomeShown = max\(showcase, regional\);/);
    expect(glitchNodeSrc).toMatch(
      /const selLand = mix\(\s*mix\(restColor, selNight, restBlackout\)/
    );
    expect(glitchNodeSrc).toContain(
      "hatch.mul(0.36).add(0.13).add(sweep.mul(0.14)).mul(lightProg)"
    );
    expect(glitchNodeSrc).toMatch(/const sweep = .*mul\(moving\)/);
    expect(glitchNodeSrc).toContain("dimTerrain(biomeTone)");
    expect(glitchNodeSrc).toContain("return applyPaintedTerrain(revealed, selUv, capMask)");
    // Parity: no abrupt cut of outline on transition start, halo included in pixelOn
    expect(glitchNodeSrc).not.toMatch(/edgeOn = .*sub\(transitionActive\)/);
    expect(glitchNodeSrc).toMatch(
      /pixelOn: step\(0\.01, cityOn\.add\(wallOn\)\.add\(edgeOuter\)\)/
    );
  });

  it("resolveRestingColorForFeature targets the regional resting land color on home, not grey", () => {
    const UI_COLORS = { mapBase: "map-base", black: "black" };
    const getRegionalLandColor = (region) => (region === "Europe" ? "europe-land" : "other-land");
    const countryDataMap = { France: { region: "Europe" } };

    // In-game: unfound country resting color resolves to mapBase (blackout look)
    const inGameResting = resolveRestingColorForFeature({
      kind: "cap",
      admin: "France",
      isFound: false,
      isHomeScreen: false,
      UI_COLORS,
      countryDataMap,
      getRegionalLandColor,
    });
    expect(inGameResting).toBe(UI_COLORS.mapBase);

    // Home screen: unfound country resting color resolves directly to regional resting land
    const homeResting = resolveRestingColorForFeature({
      kind: "cap",
      admin: "France",
      isFound: false,
      isHomeScreen: true,
      UI_COLORS,
      countryDataMap,
      getRegionalLandColor,
    });
    expect(homeResting).toBe("europe-land");

    // Home screen in regional mode (e.g. départements): returns the green resting land color
    const homeDeptResting = resolveRestingColorForFeature({
      kind: "cap",
      admin: "75",
      isFound: false,
      isHomeScreen: true,
      isRegionalMode: true,
      UI_COLORS,
      countryDataMap: {},
      getRegionalLandColor,
    });
    expect(homeDeptResting).toBe(REGIONAL_HOME_RESTING_LAND);
    expect(homeDeptResting).toBe(WORLD_PALETTE.temperate[1]);
  });
});

describe("deselect in play: straight back to the grain night look", () => {
  const base = {
    admin: "France",
    kind: "cap",
    foundSet: new Set(),
    isIsolated: false,
    isPrevTransitioning: true,
    isEndScreen: false,
    isHomeScreen: false,
  };

  it("a deselected unfound country leaves the selection shader at once on play, home, and learn", () => {
    expect(resolvePolygonShaderMode({ ...base, mode: "countries" }).useShader).toBe(false);
    expect(resolvePolygonShaderMode({ ...base, mode: "capitals" }).useShader).toBe(false);
    expect(
      resolvePolygonShaderMode({ ...base, mode: "countries", isHomeScreen: true }).useShader
    ).toBe(false);
    expect(resolvePolygonShaderMode({ ...base, mode: "learn", isHomeScreen: true }).useShader).toBe(
      false
    );
  });

  it("the newly selected country still uses the selection shader on play, home, and learn", () => {
    const sel = { ...base, isIsolated: true, isPrevTransitioning: false, mode: "countries" };
    expect(resolvePolygonShaderMode(sel).useShader).toBe(true);
    expect(resolvePolygonShaderMode({ ...sel, isHomeScreen: true }).useShader).toBe(true);
    expect(resolvePolygonShaderMode({ ...sel, mode: "learn", isHomeScreen: true }).useShader).toBe(
      true
    );
  });

  it("homepage deselection swaps the deselected country directly back to the shared grain material", () => {
    resetGlobePolygonTestGlobals();
    try {
      const { result: selectedHome } = renderPolygons({
        isHomeScreen: true,
        mode: "countries",
        selectedCountry: "France",
      });
      const franceSelected = summarizeFeatureOutput(selectedHome.current, FEATURE_FRANCE);
      expect(franceSelected.capMaterial.userData.isGlitchShaderCap).toBe(true);
      expect(franceSelected.capMaterial.color).toBe(selectedHome.current.REGION_COLORS.Europe);

      // When selection moves from France to Spain on the homepage, France leaves the glitch shader
      // immediately (matching in-game deselection) while Spain enters the selection shader.
      const { result: deselectedHome } = renderPolygons({
        isHomeScreen: true,
        mode: "countries",
        selectedCountry: "Spain",
        selectionTransition: {
          state: {
            transitioningPreviousCountryState: "France",
            transitioningIncomingCountryState: "Spain",
          },
        },
      });
      const franceDeselected = summarizeFeatureOutput(deselectedHome.current, FEATURE_FRANCE);
      const spainSelected = summarizeFeatureOutput(deselectedHome.current, FEATURE_SPAIN);

      expect(franceDeselected.capMaterial.userData.isGlitchShaderCap).toBe(false);
      expect(franceDeselected.capMaterial.color).toBe(deselectedHome.current.REGION_COLORS.Europe);
      expect(spainSelected.capMaterial.userData.isGlitchShaderCap).toBe(true);
    } finally {
      resetGlobePolygonTestGlobals();
    }
  });
});
