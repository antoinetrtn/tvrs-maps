import "./Logo.css";

import React from "react";

const Logo = React.memo(({ size = "medium", className = "" }) => (
  <img
    className={`logo-container tvrs-signature ${size} ${className}`}
    src="/charte/tvrs-orchidee.svg"
    width="700"
    height="460"
    alt="TVRS"
    draggable={false}
  />
));

export default Logo;
