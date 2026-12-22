import "./Logo.css";

import React from "react";

const Logo = React.memo(({ size = "medium", className = "" }) => (
  <img
    className={`logo-container tvrs-cercle ${size} ${className}`}
    src="/charte/tvrs-cercle.png"
    width="228"
    height="229"
    alt="TVRS"
    draggable={false}
  />
));

export default Logo;
