import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { App } from "./app/App";
import { AppProviders } from "./app/AppProviders";
import { boot } from "./boot";
import "./styles/tokens.css";
import "./styles/app.css";
import "./styles/ui.css";
import "./app/booking/booking.css";

const { api, clock, overlay, routes } = boot();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <AppProviders api={api} clock={clock}>
        <App overlay={overlay} routes={routes} />
      </AppProviders>
    </BrowserRouter>
  </StrictMode>,
);
