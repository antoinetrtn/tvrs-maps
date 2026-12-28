import React from "react";

import { RESTART_STICKER } from "../config/designSystem";

export default function AccountSticker() {
  return (
    <svg className="star-paper" aria-hidden="true" viewBox="0 0 52 52">
      <path
        d="M26 1 31 6 38 4 40 11 47 13 46 20 51 26 46 31 48 38 41 40 39 47 32 46 26 51 21 46 14 48 12 41 5 39 6 32 1 26 6 21 4 14 11 12 13 5 20 6Z"
        fill={RESTART_STICKER.paper}
        stroke={RESTART_STICKER.outline}
        strokeWidth="1.5"
      />
    </svg>
  );
}
