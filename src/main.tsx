import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./App";
import { queryClient } from "./app/query-client";
import { applySystemTheme } from "./app/theme";
import "./index.css";
import { supabase } from "./lib/supabase";

applySystemTheme();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App supabaseConfigured={supabase !== null} />
    </QueryClientProvider>
  </StrictMode>,
);
