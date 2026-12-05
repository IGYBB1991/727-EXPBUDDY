import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./App";
import { queryClient } from "./app/query-client";
import { startTheme } from "./app/theme";
import "./index.css";
import { supabase } from "./lib/supabase";

startTheme();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App client={supabase} />
    </QueryClientProvider>
  </StrictMode>,
);

// Offline support and "Add to Home Screen". Only in the built app, so
// development always loads fresh code.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}
