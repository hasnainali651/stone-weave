import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { ChatPanel } from "@/components/editor/chat-panel";
import { makeStore } from "@/lib/store";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("ChatPanel empty state", () => {
  it("renders user name and welcome message without logo/icons and without extra quick-start text", () => {
    const store = makeStore();
    const onSendMessage = vi.fn();

    const { container } = render(
      <Provider store={store}>
        <ChatPanel
          messages={[]}
          userName="Hasnain"
          onSendMessage={onSendMessage}
        />
      </Provider>,
    );

    expect(
      screen.getByText("Hi Hasnain, what would you like to build?"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Describe your idea, components, or layout and I will build it with a live preview.",
      ),
    ).toBeInTheDocument();

    // No brand logo image or icons in the empty state
    expect(screen.queryByAltText("StoneWeave")).not.toBeInTheDocument();
    const emptyStateContainer = container.querySelector(".\\@container");
    expect(emptyStateContainer?.querySelector("img")).toBeNull();
    expect(emptyStateContainer?.querySelector("svg")).toBeNull();

    // Quick start prompts show titles only, without extra descriptive prompt text
    expect(screen.getByRole("button", { name: "SaaS Landing Page" })).toBeInTheDocument();
    expect(
      screen.queryByText(/Build a modern SaaS landing page/),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "SaaS Landing Page" }));
    expect(onSendMessage).toHaveBeenCalledWith(
      "Build a modern SaaS landing page with hero, features, and pricing table",
    );
  });
});
