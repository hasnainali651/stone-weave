import React from "react";
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { act, cleanup, render } from "@testing-library/react";

const capturedProps: Array<Record<string, unknown>> = [];
const unsubscribeSpy = vi.fn();
let listenerCallback: ((message: Record<string, unknown>) => void) | null = null;
const listenSpy = vi.fn((cb: (message: Record<string, unknown>) => void) => {
  listenerCallback = cb;
  return unsubscribeSpy;
});
let mockSandpackState: { error: unknown; status: string } = {
  error: null,
  status: "running",
};

vi.mock("@codesandbox/sandpack-react", () => ({
  SandpackProvider: ({
    children,
    ...props
  }: { children?: React.ReactNode } & Record<string, unknown>) => {
    capturedProps.push(props);
    return <div data-testid="sandpack-provider">{children}</div>;
  },
  SandpackLayout: ({ children }: { children?: React.ReactNode }) => (
    <div data-testid="sandpack-layout">{children}</div>
  ),
  SandpackPreview: () => <div data-testid="sandpack-preview" />,
  useSandpack: () => ({
    sandpack: mockSandpackState,
    listen: listenSpy,
  }),
}));

import { ProjectPreview } from "@/components/dashboard/project-preview";
import {
  fetchProjectFilesThunk,
  projectsReducer,
} from "@/lib/store/slices/projectsSlice";

describe("Dashboard ProjectPreview", () => {
  beforeEach(() => {
    capturedProps.length = 0;
    listenerCallback = null;
    mockSandpackState = { error: null, status: "running" };
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("passes wrapped customSetup.dependencies, sandpack-stretch class, and normalized paths", () => {
    const { container } = render(
      <ProjectPreview
        files={{
          "src/App.tsx": "export default function App() { return null; }",
          "/package.json": JSON.stringify({
            dependencies: { "lucide-react": "^1.0.0" },
          }),
        }}
      />,
    );

    expect(container.querySelector(".sandpack-stretch")).not.toBeNull();
    expect(container.querySelector(".sandpack-strech")).toBeNull();

    expect(capturedProps).toHaveLength(1);
    expect(capturedProps[0].customSetup).toEqual({
      dependencies: {
        react: "^18.2.0",
        "react-dom": "^18.2.0",
        "lucide-react": "^1.0.0",
      },
    });
    expect(capturedProps[0].files).toEqual({
      "/App.tsx": { code: "export default function App() { return null; }" },
      "/package.json": {
        code: JSON.stringify({
          dependencies: { "lucide-react": "^1.0.0" },
        }),
      },
    });
  });

  it("keeps the Sandpack listener active until unmount and invokes onLoad once when done", () => {
    const onLoad = vi.fn();
    const { unmount } = render(
      <ProjectPreview
        files={{ "src/App.tsx": "export default function App() { return null; }" }}
        onLoad={onLoad}
      />,
    );

    expect(listenSpy).toHaveBeenCalledTimes(1);
    expect(unsubscribeSpy).not.toHaveBeenCalled();
    expect(onLoad).not.toHaveBeenCalled();

    act(() => {
      listenerCallback?.({ type: "done" });
      listenerCallback?.({ type: "done" });
    });

    expect(onLoad).toHaveBeenCalledTimes(1);
    expect(unsubscribeSpy).not.toHaveBeenCalled();

    unmount();
    expect(unsubscribeSpy).toHaveBeenCalledTimes(1);
  });

  it("invokes onLoad when Sandpack emits a build/runtime error action so the skeleton clears", () => {
    const onLoad = vi.fn();
    render(
      <ProjectPreview
        files={{ "src/App.tsx": "broken" }}
        onLoad={onLoad}
      />,
    );

    act(() => {
      listenerCallback?.({ type: "action", action: "show-error" });
    });

    expect(onLoad).toHaveBeenCalledTimes(1);
  });
});

describe("projectsSlice fetchProjectFilesThunk fallback", () => {
  it("sets empty file record on rejection so cards fall back from skeleton to initials", () => {
    const initialState = projectsReducer(undefined, { type: "@@INIT" });
    const rejectedAction = {
      type: fetchProjectFilesThunk.rejected.type,
      payload: { projectId: "proj-1", error: "Files not found" },
    };

    const nextState = projectsReducer(initialState, rejectedAction);
    expect(nextState.filesByProjectId["proj-1"]).toEqual({});
  });
});
