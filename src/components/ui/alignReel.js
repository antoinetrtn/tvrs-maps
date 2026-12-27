// One physical node per destination. Move the far edge around the back of
// the reel instead of animating it across the selected item.
export function alignReel(rail, active) {
  const count = rail.children.length;
  const half = Math.floor(count / 2);
  const focused = rail.contains(rail.ownerDocument.activeElement);
  Array.from(rail.children).forEach((item, index) => {
    const slot = ((index - active + half + count) % count) - half;
    const old = item.style.getPropertyValue("--slot");
    const jump = old !== "" && Math.abs(Number(old) - slot) > half;
    item.toggleAttribute("data-wrap", jump);
    item.style.setProperty("--slot", String(slot));
    item.toggleAttribute("data-away", Math.abs(slot) > 1);
    item.tabIndex = slot ? -1 : 0;
  });
  if (focused) rail.children[active].focus({ preventScroll: true });
}
