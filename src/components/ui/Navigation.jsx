import "./Navigation.css";

import React from "react";

import Button from "./Button";
import NavigationIcon from "./NavigationIcon";

// The slots share the same centre line, including on screens with a notch.
export function Navbar({ className = "", children, ...props }) {
  return (
    <header className={`maps-bar maps-navbar tvrs-bar tvrs-header ${className}`} {...props}>
      {children}
    </header>
  );
}

export function MenuBar({
  className = "",
  illustrated = false,
  footer = false,
  children,
  ...props
}) {
  return (
    <nav
      className={`maps-bar tvrs-bar ${footer ? "tvrs-footer" : ""} ${illustrated ? "maps-illustrated" : ""} ${className}`}
      {...props}
    >
      {children}
    </nav>
  );
}

export const BarAction = React.forwardRef(function BarAction(props, ref) {
  return <Button ref={ref} variant="ghost" {...props} />;
});

export function MapsBack({ label, onClick, onMouseDown, dock }) {
  return (
    <BarAction
      className={dock ? "hud-logo-clickable tvrs-dock-item" : "hud-logo-clickable tvrs-arrow"}
      data-turn="-1"
      aria-label={label}
      title={dock ? undefined : label}
      data-tip={dock ? label : undefined}
      onClick={onClick}
      onMouseDown={onMouseDown}
      icon={<NavigationIcon name="back" />}
    >
      {!dock && <span>Maps</span>}
    </BarAction>
  );
}

export function MatchClock({ children, urgent = false, ...props }) {
  return (
    <span className="match-clock" data-urgent={urgent} {...props}>
      <NavigationIcon name="clock" />
      {children}
    </span>
  );
}
