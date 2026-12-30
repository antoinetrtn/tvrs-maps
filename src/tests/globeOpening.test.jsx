import { act, screen } from "@testing-library/react";
import React from "react";
import ReactDOM from "react-dom/client";
import { expect, it, vi } from "vitest";

// Garder le vrai point d’entrée et le montage différé du globe. La carte
// factice permet de séparer la fin du film de la disponibilité de WebGL.
const { download, requested } = vi.hoisted(() => ({
  download: Promise.withResolvers(),
  requested: vi.fn(),
}));

vi.mock("../App.jsx", () => import("../globe/GlobeMapHost.jsx"));
vi.mock("../globe/GlobeMap.jsx", async () => {
  requested();
  await download.promise;
  return { default: () => <canvas aria-label="Globe" /> };
});

it("attend le film TVRS avant de charger le moteur sans retirer le rideau", async () => {
  const film = Promise.withResolvers();
  const cover = document.createElement("div");
  cover.className = "globe-start";
  cover.dataset.ready = "false";
  cover.introduction = film.promise;
  const container = document.createElement("div");
  container.id = "root";
  document.body.append(cover, container);
  const create = vi.spyOn(ReactDOM, "createRoot");
  try {
    const startup = import("../main.jsx");
    await vi.waitFor(() => expect(create).toHaveBeenCalledOnce());
    expect(requested).not.toHaveBeenCalled();
    expect(container.childElementCount).toBe(0);
    await act(async () => {
      film.resolve();
      await startup;
    });
    await vi.waitFor(() => expect(requested).toHaveBeenCalledOnce());
    expect(cover.dataset.ready).toBe("false");
    expect(screen.queryByLabelText("Globe")).toBeNull();
    await act(async () => {
      download.resolve();
      await vi.dynamicImportSettled();
    });
    expect(await screen.findByLabelText("Globe")).toBeInstanceOf(HTMLCanvasElement);
    expect(cover.dataset.ready).toBe("false");
  } finally {
    film.resolve();
    download.resolve();
    act(() => create.mock.results[0]?.value.unmount());
    create.mockRestore();
    container.remove();
    cover.remove();
  }
});
