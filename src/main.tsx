import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import "@fontsource-variable/fraunces";
import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "@fontsource/dm-mono/400.css";
import "@fontsource/dm-mono/500.css";
import App from "./App";
import { MembraProvider } from "./lib/data";
import "./styles.css";
import "./ui.css";
import "./capture.css";
import "./trends.css";
import "./settings.css";

registerSW({ immediate: true });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MembraProvider>
      <App />
    </MembraProvider>
  </StrictMode>,
);
