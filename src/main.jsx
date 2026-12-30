import "./index.css";
import "./components/ui/Button.css";
import "./components/ui/TextField.css";
import "./styles/panelSystem.css";
import "./styles/glitchMoments.css";
import "./styles/motion.css";
import "./styles/keyframes.css";

import React from "react";
import ReactDOM from "react-dom/client";

import App from "./App.jsx";
import { finishLogin } from "./services/accountReturn";

await finishLogin();

// Escape hatch for a stalled GPU probe, outside the React tree.
const boot = document.querySelector(".globe-start");
if (boot) {
  const reveal = () => {
    boot.dataset.ready = "true";
  };
  if (import.meta.env.DEV && location.hash.startsWith("#/dev/components")) reveal();
  else window.setTimeout(reveal, 30000);
}
const root = ReactDOM.createRoot(document.getElementById("root"));

// Dev-only component gallery: `import.meta.env.DEV` is false in production builds,
// so Vite drops this branch and the gallery chunk entirely.
if (import.meta.env.DEV && window.location.hash.startsWith("#/dev/components")) {
  try {
    const { default: DevGallery } = await import("./dev/DevGallery.jsx");
    root.render(<DevGallery />);
  } catch (err) {
    console.error(err);
  }
} else {
  // Les ressources se téléchargent pendant le film. La préparation du globe
  // démarre ensuite pour laisser le fil principal disponible pour le tracé.
  await boot?.introduction;
  // Removing strict mode to prevent react-globe.gl from creating multiple instances in dev mode
  root.render(<App />);
}
