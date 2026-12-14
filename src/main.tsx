import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { App } from "./app/App";
import { AppProviders } from "./app/AppProviders";
import { boot } from "./boot";
import "./styles/tokens.css";
import "./styles/app.css";

const { api, clock, overlay } = boot();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <AppProviders api={api} clock={clock}>
        <App overlay={overlay} />
      </AppProviders>
    </BrowserRouter>
  </StrictMode>,
);
