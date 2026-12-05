import { render, screen } from "@testing-library/react";

import { App } from "./App";

describe("App", () => {
  it("says when Supabase settings are missing", () => {
    render(<App supabaseConfigured={false} />);
    expect(screen.getByText(/Supabase settings missing/)).toBeInTheDocument();
  });
  it("confirms when they are set", () => {
    render(<App supabaseConfigured />);
    expect(screen.getByText("Supabase settings found")).toBeInTheDocument();
  });
});
