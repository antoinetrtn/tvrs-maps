import { act, render, renderHook, screen } from "@testing-library/react";
import React from "react";
import { describe, expect, it, vi } from "vitest";

import AchievementStack from "../components/AchievementStack.jsx";
import useAchievementToasts, { ACHIEVEMENT_STACK_MAX } from "../hooks/useAchievementToasts.jsx";

describe("pile des succès", () => {
  it("file unique ordonnée, au plus 3 visibles, le suivant remplace le premier fermé", () => {
    const { result } = renderHook(() => useAchievementToasts());
    act(() => {
      for (let i = 1; i <= 4; i++) result.current.addAchievementToQueue({ title: `S${i}` });
    });
    expect(result.current.achievements.map((a) => a.title)).toEqual(["S1", "S2", "S3"]);
    expect(ACHIEVEMENT_STACK_MAX).toBe(3);
    act(() => result.current.dismissAchievement(result.current.achievements[0].id));
    expect(result.current.achievements.map((a) => a.title)).toEqual(["S2", "S3", "S4"]);
  });

  it("réserve la barre de jeu et garde les autres succès en attente", () => {
    const list = [1, 2, 3].map((id) => ({ id, title: `S${id}` }));
    const props = { achievements: list, onDismiss: vi.fn() };
    const view = render(<AchievementStack {...props} roundViewport={{ top: 23 }} />);
    const stack = view.container.querySelector(".achievement-stack");
    expect(stack.style.getPropertyValue("--round-offset")).toBe("23px");
    expect(stack.dataset.inRound).toBe("true");
    expect(stack.children).toHaveLength(1);
    expect(screen.queryByText("S2")).toBeNull();
    view.rerender(<AchievementStack {...props} />);
    expect(stack.dataset.inRound).toBe("false");
    expect(stack.children).toHaveLength(3);
  });

  it("compacte le succès en partie et conserve son texte pour la lecture vocale", () => {
    const props = {
      achievements: [{ id: 8, title: "Oiseau de nuit", message: "Joue une partie de nuit." }],
      onDismiss: vi.fn(),
    };
    const view = render(<AchievementStack {...props} roundViewport={{ top: 0 }} />);
    expect(screen.getByText("Oiseau de nuit")).toBeTruthy();
    expect(screen.getByText("Joue une partie de nuit.").classList.contains("sr-only")).toBe(true);
    expect(view.container.querySelector("svg").getAttribute("width")).toBe("20");
    view.rerender(<AchievementStack {...props} />);
    expect(screen.getByText("Joue une partie de nuit.").classList.contains("sr-only")).toBe(false);
    expect(view.container.querySelector("svg").getAttribute("width")).toBe("36");
  });

  it.each([1, 2, 3])("affiche %i succès empilés avec un index de cascade", (n) => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    const list = Array.from({ length: n }, (_, i) => ({ id: i + 1, title: `S${i + 1}` }));
    const { container } = render(<AchievementStack achievements={list} onDismiss={onDismiss} />);
    const items = container.querySelectorAll(".achievement-stack-item");
    expect(items).toHaveLength(n);
    items.forEach((el, i) => expect(el.style.getPropertyValue("--i")).toBe(String(i)));
    expect(screen.getByText("S1")).toBeTruthy();
    act(() => vi.advanceTimersByTime(4000));
    expect(onDismiss).toHaveBeenCalledWith(1);
    vi.useRealTimers();
  });
});
