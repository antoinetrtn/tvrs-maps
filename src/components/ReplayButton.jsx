import React from "react";

import IconButton from "./ui/IconButton";

export default function ReplayButton({ ref, label, fr, onClick, dock = false }) {
  return (
    <IconButton
      ref={ref}
      variant="ghost"
      className={dock ? "tvrs-dock-item" : "maps-replay"}
      title={dock ? null : label}
      data-tip={dock ? label : undefined}
      label={label}
      onClick={onClick}
    >
      <span data-tvrs-sticker="icon" data-badge="hologramme" data-retry="" aria-hidden="true">
        <img src="/charte/tvrs-orbite.png" alt="" draggable="false" />
        <span>
          <svg viewBox="0 0 44 44">
            <path d="M1 2h5v40H1zM42 2 11 22l31 20z" />
          </svg>
          <em>{fr ? "Rejouer" : "Replay"}</em>
        </span>
      </span>
    </IconButton>
  );
}
