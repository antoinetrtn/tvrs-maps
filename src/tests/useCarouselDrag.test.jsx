import { act, renderHook } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import useCarouselDrag from "../components/useCarouselDrag";

describe("useCarouselDrag", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("initializes with stageRef and isDragging false", () => {
    const onSelectIndex = vi.fn();
    const { result } = renderHook(() =>
      useCarouselDrag({
        activeIndex: 0,
        totalModes: 5,
        onSelectIndex,
      })
    );

    expect(result.current.isDragging).toBe(false);
    expect(result.current.stageRef.current).toBeNull();
  });

  it("sets isDragging true on pointer down", () => {
    const onSelectIndex = vi.fn();
    const { result } = renderHook(() =>
      useCarouselDrag({
        activeIndex: 0,
        totalModes: 5,
        onSelectIndex,
      })
    );

    const mockStage = document.createElement("div");
    result.current.stageRef.current = mockStage;

    act(() => {
      result.current.handlePointerDown({
        clientX: 100,
        target: mockStage,
      });
    });

    expect(result.current.isDragging).toBe(true);
  });

  it("commits only at tile centers and traverses several modes in both directions", () => {
    const select = vi.fn();
    const { result } = renderHook(() => {
      const [activeIndex, setIndex] = useState(0);
      return useCarouselDrag({
        activeIndex,
        totalModes: 5,
        onSelectIndex(index) {
          select(index);
          setIndex(index);
        },
      });
    });
    const stage = document.createElement("div");
    for (let i = 0; i < 5; i++) stage.append(document.createElement("button"));
    stage.firstChild.setAttribute("aria-current", "true");
    stage.firstChild.getBoundingClientRect = () => ({ width: 80 });
    result.current.stageRef.current = stage;
    const move = (clientX, type = "pointermove") =>
      act(() => {
        window.dispatchEvent(new MouseEvent(type, { clientX, clientY: 210 }));
      });
    act(() => result.current.handlePointerDown({ clientX: 300, clientY: 210 }));
    const paint = () => act(() => vi.advanceTimersByTime(17));
    move(240);
    expect(select).not.toHaveBeenCalled();
    expect(stage.style.getPropertyValue("--drag-x")).toBe("-60px");
    move(220);
    paint();
    expect(select.mock.calls).toEqual([[1]]);
    move(140);
    move(50);
    paint();
    expect(stage.style.getPropertyValue("--drag-x")).toBe("-10px");
    move(220);
    move(220, "pointerup");
    paint();
    paint();
    expect(select.mock.calls).toEqual([[1], [3], [1]]);
    expect(stage.hasAttribute("data-moving")).toBe(false);
  });

  it("leaves upward gestures to the search palette", () => {
    const onSelectIndex = vi.fn();
    const { result } = renderHook(() =>
      useCarouselDrag({ activeIndex: 0, totalModes: 5, onSelectIndex })
    );
    const stage = document.createElement("div");
    result.current.stageRef.current = stage;
    act(() => {
      result.current.handlePointerDown({ clientX: 100, clientY: 210, target: stage });
      window.dispatchEvent(new MouseEvent("pointermove", { clientX: 135, clientY: 120 }));
    });
    expect(stage.hasAttribute("data-moving")).toBe(false);
    act(() => {
      window.dispatchEvent(new MouseEvent("pointerup", { clientX: 135, clientY: 120 }));
    });
    expect(onSelectIndex).not.toHaveBeenCalled();
    expect(result.current.isDragging).toBe(false);
  });

  it("does not drag when exiting prop is true", () => {
    const onSelectIndex = vi.fn();
    const { result } = renderHook(() =>
      useCarouselDrag({
        activeIndex: 0,
        totalModes: 5,
        onSelectIndex,
        exiting: true,
      })
    );

    const mockStage = document.createElement("div");
    result.current.stageRef.current = mockStage;

    act(() => {
      result.current.handlePointerDown({
        clientX: 100,
        target: mockStage,
      });
    });

    expect(result.current.isDragging).toBe(false);
  });
});
