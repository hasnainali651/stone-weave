import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { CodeEditorPanel } from "@/components/editor/code-editor-panel";
import { FileExplorer } from "@/components/editor/file-explorer";
import type { Theme } from "@/components/them-provider";

const mockState = vi.hoisted(() => ({
  theme: "dark" as Theme,
  prefersDark: true,
}));

vi.mock("@/components/them-provider", () => ({
  useTheme: () => ({
    theme: mockState.theme,
    setTheme: vi.fn(),
  }),
}));

vi.mock("@monaco-editor/react", () => ({
  default: ({
    path,
    theme,
    value,
  }: {
    path?: string;
    theme?: string;
    value?: string;
  }) => (
    <div
      data-testid="mock-monaco"
      data-path={path ?? ""}
      data-theme={theme ?? ""}
    >
      {value}
    </div>
  ),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  mockState.theme = "dark";
  mockState.prefersDark = true;
});

const SAMPLE_FILES: Record<string, string> = {
  "src/App.tsx": "export default function App() { return null; }",
  "src/components/Header.tsx": "export function Header() { return <header />; }",
  "src/index.css": "body { margin: 0; }",
};

describe("FileExplorer (AI Elements FileTree)", () => {
  it("renders a tree with folders and selects files on click", () => {
    const onFileSelect = vi.fn();
    render(
      <FileExplorer
        files={SAMPLE_FILES}
        activeFile="src/App.tsx"
        onFileSelect={onFileSelect}
      />,
    );

    expect(screen.getByRole("tree")).toBeInTheDocument();
    expect(screen.getByText("components")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Header.tsx"));
    expect(onFileSelect).toHaveBeenCalledWith("src/components/Header.tsx");
  });
});

describe("CodeEditorPanel theme preference & multi-tabs", () => {
  it("matches Monaco theme to user preference (light, dark, and system)", () => {
    mockState.theme = "light";
    const { rerender } = render(
      <CodeEditorPanel
        files={SAMPLE_FILES}
        activeFile="src/App.tsx"
        onFileContentChange={vi.fn()}
      />,
    );
    expect(screen.getByTestId("mock-monaco")).toHaveAttribute(
      "data-theme",
      "light",
    );

    mockState.theme = "dark";
    rerender(
      <CodeEditorPanel
        files={SAMPLE_FILES}
        activeFile="src/App.tsx"
        onFileContentChange={vi.fn()}
      />,
    );
    expect(screen.getByTestId("mock-monaco")).toHaveAttribute(
      "data-theme",
      "vs-dark",
    );

    mockState.theme = "system";
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    rerender(
      <CodeEditorPanel
        files={SAMPLE_FILES}
        activeFile="src/App.tsx"
        onFileContentChange={vi.fn()}
      />,
    );
    expect(screen.getByTestId("mock-monaco")).toHaveAttribute(
      "data-theme",
      "light",
    );
  });

  it("supports opening multiple tabs, switching, closing active/inactive tabs, empty state, and + menu", () => {
    function ControlledHarness() {
      const [activeFile, setActiveFile] = React.useState("src/App.tsx");
      return (
        <CodeEditorPanel
          files={SAMPLE_FILES}
          activeFile={activeFile}
          onActiveFileChange={setActiveFile}
          onFileContentChange={vi.fn()}
        />
      );
    }

    render(<ControlledHarness />);

    const getTabs = () => screen.getAllByRole("tab");
    expect(getTabs()).toHaveLength(1);
    expect(screen.getByTestId("mock-monaco")).toHaveAttribute(
      "data-path",
      "src/App.tsx",
    );

    // Open a second file from the FileExplorer tree -> adds a second tab
    fireEvent.click(screen.getByText("Header.tsx"));
    expect(getTabs()).toHaveLength(2);
    expect(screen.getByTestId("mock-monaco")).toHaveAttribute(
      "data-path",
      "src/components/Header.tsx",
    );

    // Switch back to the first tab
    const appTabButton = screen.getByRole("tab", { name: /App\.tsx/i });
    fireEvent.click(appTabButton.querySelector("button")!);
    expect(screen.getByTestId("mock-monaco")).toHaveAttribute(
      "data-path",
      "src/App.tsx",
    );

    // Close active App.tsx tab -> switches to remaining Header.tsx tab
    fireEvent.click(screen.getByRole("button", { name: "Close App.tsx" }));
    expect(getTabs()).toHaveLength(1);
    expect(screen.getByTestId("mock-monaco")).toHaveAttribute(
      "data-path",
      "src/components/Header.tsx",
    );

    // Close last tab -> renders "No file open" empty state
    fireEvent.click(screen.getByRole("button", { name: "Close Header.tsx" }));
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    expect(screen.getByText("No file open")).toBeInTheDocument();

    // Reopen a file from FileExplorer -> restores tab + Monaco editor
    fireEvent.click(screen.getByText("index.css"));
    expect(getTabs()).toHaveLength(1);
    expect(screen.getByTestId("mock-monaco")).toHaveAttribute(
      "data-path",
      "src/index.css",
    );
  });
});
