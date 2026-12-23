import { render } from "@testing-library/react";
import React, { useLayoutEffect } from "react";
import { expect, it, vi } from "vitest";

import HomeScreenCategoryCarousel from "../components/HomeScreenCategoryCarousel";

it("advances from the displayed card when a key follows a wheel change before passive effects", () => {
  const setHomeMode = vi.fn();

  function Carousel({ mode }) {
    useLayoutEffect(() => {
      if (mode === "countries") {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
      }
    }, [mode]);

    return (
      <HomeScreenCategoryCarousel
        homeMode={mode}
        setHomeMode={setHomeMode}
        lang="fr"
        onStartGame={vi.fn()}
      />
    );
  }

  const { rerender } = render(<Carousel mode="capitals" />);
  rerender(<Carousel mode="countries" />);
  expect(setHomeMode).toHaveBeenCalledExactlyOnceWith("capitals");
});
