import "./Navigation.css";

import React from "react";

import Button from "./Button";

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
