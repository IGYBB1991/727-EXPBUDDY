import { render, screen } from "@testing-library/react";

import { App } from "./App";

describe("App", () => {
  it("explains what to set when Supabase settings are missing", () => {
    render(<App client={null} />);
    expect(screen.getByText(/Supabase settings are missing/)).toBeInTheDocument();
  });
});
