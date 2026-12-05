import { toRoute } from "./router";

describe("toRoute", () => {
  it("maps known paths and falls back to home", () => {
    expect(toRoute("/transactions")).toBe("/transactions");
    expect(toRoute("/settings/")).toBe("/settings");
    expect(toRoute("/")).toBe("/");
    expect(toRoute("/nope")).toBe("/");
  });
});
