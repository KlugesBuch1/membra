import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App";
import { RyukProvider } from "./lib/data";
import "./styles.css";
import "./ui.css";
import "./capture.css";
import "./trends.css";
import "./settings.css";
import "./designs/ledger.css";
import "./designs/gaunt.css";

registerSW({ immediate: true });

// iOS Safari ignores user-scalable=no, and trackpad pinch arrives as ctrl+wheel.
for (const type of ["gesturestart", "gesturechange"]) {
  document.addEventListener(type, (e) => e.preventDefault());
}
document.addEventListener("wheel", (e) => e.ctrlKey && e.preventDefault(), { passive: false });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RyukProvider>
      <App />
    </RyukProvider>
  </StrictMode>,
);
