import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { SignInPage } from "./sign-in-page";

describe("SignInPage", () => {
  it("sends a link and then says to check email", async () => {
    const sendLink = vi.fn().mockResolvedValue({ error: null });
    render(<SignInPage sendLink={sendLink} />);
    await userEvent.type(screen.getByLabelText("Email"), " Me@Example.com ");
    await userEvent.click(screen.getByRole("button", { name: /email me a sign-in link/i }));
    expect(sendLink).toHaveBeenCalledWith("me@example.com");
    expect(await screen.findByText("Check your email")).toBeInTheDocument();
  });

  it("rejects an invalid email without sending", async () => {
    const sendLink = vi.fn();
    render(<SignInPage sendLink={sendLink} />);
    await userEvent.type(screen.getByLabelText("Email"), "not-an-email");
    await userEvent.click(screen.getByRole("button", { name: /email me a sign-in link/i }));
    expect(await screen.findByText("Please enter a valid email address.")).toBeInTheDocument();
    expect(sendLink).not.toHaveBeenCalled();
  });

  it("shows the error when sending fails", async () => {
    const sendLink = vi.fn().mockResolvedValue({ error: "Too many emails sent." });
    render(<SignInPage sendLink={sendLink} />);
    await userEvent.type(screen.getByLabelText("Email"), "me@example.com");
    await userEvent.click(screen.getByRole("button", { name: /email me a sign-in link/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Too many emails sent.");
  });
});
