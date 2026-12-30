import React, { useEffect, useRef, useState } from "react";

import { bindDock } from "./dock";
import IconButton from "./IconButton";
import NavigationIcon from "./NavigationIcon";

export default function MapsDock({ className = "", children, immersive, ...props }) {
  const nav = useRef(null);
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => bindDock(nav.current), []);
  return (
    <nav ref={nav} className={`tvrs-dock ${className}`} {...props}>
      {immersive ? (
        <>
          <div className="tvrs-dock-group" hidden={collapsed}>
            {children}
          </div>
          <IconButton
            variant="ghost"
            className="tvrs-dock-item"
            title={null}
            label={immersive}
            data-tip={immersive}
            aria-pressed={collapsed}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setCollapsed((v) => !v)}
          >
            <NavigationIcon name={collapsed ? "unfold" : "fold"} />
          </IconButton>
        </>
      ) : (
        children
      )}
    </nav>
  );
}
