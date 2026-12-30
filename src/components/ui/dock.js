import { sites } from "./sites.js";

const media = (query) =>
  globalThis.matchMedia?.(query) ?? {
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  };
export const desktop = media(
  "(min-width: 960px) and (min-height: 540px) and ((orientation: landscape) or (pointer: fine))"
);
const mouse = media("(hover: hover) and (pointer: fine)");
const reduced = media("(prefers-reduced-motion: reduce)");
const target =
  ".tvrs-dock-item, [data-tip], .tvrs-reel > :is(button,a), .tvrs-dock > .tvrs-inverse";
const active =
  ".tvrs-reel > [aria-current=true], .tvrs-dock-active, .tvrs-dock-item[aria-current=true]";

// Garder une seule commande, ses écouteurs, et sa place exacte au retour en portrait.
/** @public */
export function moveToDock(nav, button, { first = false } = {}) {
  const marker = document.createComment("TVRS");
  button.before(marker);
  function place() {
    if (!desktop.matches) {
      marker.after(button);
    } else if (first) {
      nav.insertBefore(button, nav.querySelector(":scope > :not(.tvrs-switch)"));
    } else {
      nav.append(button);
    }
  }
  desktop.addEventListener("change", place);
  place();
  return () => {
    desktop.removeEventListener("change", place);
    marker.replaceWith(button);
  };
}

function addSwitch(nav, signal) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "tvrs-switch tvrs-dock-item";
  button.setAttribute(
    "aria-label",
    document.documentElement.lang.startsWith("en") ? "TVRS apps" : "Expériences TVRS"
  );
  const links = document.createElement("nav");
  links.className = "tvrs-apps";
  links.setAttribute("aria-label", "TVRS");
  links.popover = "auto";
  for (const [name, url] of sites) {
    const link = document.createElement("a");
    link.href = url;
    link.target = "_top";
    link.textContent = name;
    if (location.hostname === link.hostname) {
      link.setAttribute("aria-current", "page");
    }
    links.append(link);
  }
  nav.prepend(button);
  document.body.append(links);
  button.popoverTargetElement = links;
  // Le menu prend la main sur les raccourcis du jeu et des galeries.
  window.addEventListener(
    "keydown",
    (event) => {
      const open = links.showPopover ? links.matches(":popover-open") : !links.hidden;
      if (!open || event.altKey || event.ctrlKey || event.metaKey) {
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (links.showPopover) {
          links.hidePopover();
        } else {
          links.hidden = true;
        }
        button.focus({ preventScroll: true });
      } else if (["ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"].includes(event.key)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        const items = Array.from(links.children);
        const index = items.indexOf(document.activeElement);
        const step = event.key === "ArrowUp" || event.key === "ArrowLeft" ? -1 : 1;
        const start = index < 0 && step < 0 ? 0 : index;
        items[(start + step + items.length) % items.length].focus();
      }
    },
    { capture: true, signal }
  );
  if (!links.showPopover) {
    links.hidden = true;
    button.addEventListener(
      "click",
      () => {
        links.hidden = !links.hidden;
      },
      { signal }
    );
    document.addEventListener(
      "click",
      (e) => {
        if (!button.contains(e.target)) {
          links.hidden = true;
        }
      },
      { signal }
    );
  }
  return () => {
    button.remove();
    links.remove();
  };
}

// Une seule bulle, hors de la zone défilante. Le navigateur garde les véritables
// liens et les cibles de 44 px fixes pendant que leurs dessins réagissent.
function mount(nav) {
  const controller = new AbortController();
  const { signal } = controller;
  nav.dataset.dockReady = "";
  const removeSwitch = nav.hasAttribute("data-dock-home") ? null : addSwitch(nav, signal);
  const tip = document.createElement("div");
  tip.className = "tvrs-dock-tip";
  tip.setAttribute("aria-hidden", "true");
  document.body.append(tip);
  let current;
  function hide() {
    tip.removeAttribute("data-show");
    current = null;
  }
  function show(e) {
    const item = e.target.closest(target);
    if (
      !item ||
      item === current ||
      (e.type === "pointerover" && (!mouse.matches || e.pointerType === "touch"))
    ) {
      return;
    }
    current = item;
    tip.textContent =
      item.dataset.tip || item.getAttribute("aria-label") || item.textContent.trim();
    const box = item.getBoundingClientRect();
    tip.style.top = `${box.top + box.height / 2}px`;
    tip.style.left = `${nav.getBoundingClientRect().right + 10}px`;
    tip.toggleAttribute("data-show", Boolean(tip.textContent));
  }
  nav.addEventListener("pointerover", show, { signal });
  nav.addEventListener(
    "pointerout",
    (e) => {
      if (!current?.contains(e.relatedTarget)) {
        hide();
      }
    },
    { signal }
  );
  nav.addEventListener(
    "focusin",
    (e) => {
      if (e.target.matches(":focus-visible")) {
        show(e);
      }
    },
    { signal }
  );
  nav.addEventListener("focusout", hide, { signal });
  nav.addEventListener("click", hide, { signal });
  nav.addEventListener("scroll", hide, { capture: true, signal });
  window.addEventListener("resize", hide, { signal });
  window.addEventListener("keydown", hide, { signal });

  let previous;
  function reveal(force = false) {
    const item = nav.querySelector(active);
    if (!item || (!force && item === previous) || !item.getClientRects().length) {
      return;
    }
    const before = previous?.getBoundingClientRect();
    const after = item.getBoundingClientRect();
    const frame = (item.closest(".tvrs-picker") ?? nav).getBoundingClientRect();
    previous = item;
    if (after.top < frame.top || after.bottom > frame.bottom) {
      item.scrollIntoView({ block: "nearest", inline: "nearest" });
    } else if (before?.height && !reduced.matches && item.animate) {
      item.animate([{ translate: `0 ${before.top - after.top}px` }, { translate: "0 0" }], {
        pseudoElement: "::after",
        duration: 230,
        easing: "cubic-bezier(.2,.75,.24,1)",
      });
    }
  }
  const observer = new MutationObserver(() => reveal());
  observer.observe(nav, {
    subtree: true,
    childList: true,
    attributeFilter: ["aria-current", "class"],
  });
  const resize = new ResizeObserver(() => reveal(true));
  resize.observe(nav);
  const picker = nav.querySelector(".tvrs-picker");
  if (picker) {
    resize.observe(picker);
  }
  reveal();
  return () => {
    observer.disconnect();
    resize.disconnect();
    controller.abort();
    removeSwitch?.();
    tip.remove();
    delete nav.dataset.dockReady;
  };
}

export function bindDock(nav) {
  let cleanup;
  function sync() {
    cleanup?.();
    cleanup = desktop.matches ? mount(nav) : null;
  }
  desktop.addEventListener("change", sync);
  sync();
  return () => {
    desktop.removeEventListener("change", sync);
    cleanup?.();
  };
}
