// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApprovalPart } from "./approval-part";
import { JsonPreview } from "./json-preview";
import { MessageParts } from "./message-parts";
import { ReasoningPart } from "./reasoning-part";
import { SourcePart } from "./source-part";
import { ToolApprovalProvider } from "./tool-approval-context";
import { ToolPart } from "./tool-part";
import type { AnyToolUIPart, MessagePart } from "./types";
import { useConversationAutoScroll } from "./use-conversation-auto-scroll";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("<ReasoningPart />", () => {
  it("auto-expands while streaming before text and collapses once text follows", () => {
    const { rerender } = render(
      <ReasoningPart
        hasTextAfter={false}
        part={{ state: "streaming", text: "Checking database", type: "reasoning" }}
      />
    );

    expect(screen.getByRole("button")).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Thinking…")).toBeInTheDocument();
    expect(screen.getByText("Checking database")).toBeInTheDocument();

    rerender(
      <ReasoningPart
        hasTextAfter={true}
        part={{ state: "done", text: "Checking database", type: "reasoning" }}
      />
    );

    expect(screen.getByRole("button")).toHaveAttribute(
      "aria-expanded",
      "false"
    );
    expect(screen.getByText("Thought for a moment")).toBeInTheDocument();
    expect(screen.queryByText("Checking database")).not.toBeInTheDocument();
  });

  it("allows the user to toggle open and closed explicitly", async () => {
    const user = userEvent.setup();

    render(
      <ReasoningPart
        hasTextAfter={true}
        part={{ state: "done", text: "Step by step", type: "reasoning" }}
      />
    );

    const button = screen.getByRole("button");
    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Step by step")).toBeInTheDocument();

    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "false");
  });
});

describe("<ToolPart />, <ApprovalPart />, and <ToolApprovalProvider />", () => {
  const approvalPart: AnyToolUIPart = {
    approval: { id: "appr-99" },
    input: { id: "todo-1" },
    state: "approval-requested",
    toolCallId: "call-99",
    type: "tool-delete_todo",
  };

  it("disables approval buttons outside ToolApprovalProvider and invokes handler inside it", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <ApprovalPart approvalId="appr-99" part={approvalPart} />
    );

    expect(screen.getByRole("button", { name: "Allow" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Deny" })).toBeDisabled();

    const handler = vi.fn();
    rerender(
      <ToolApprovalProvider handleToolApproval={handler}>
        <ToolPart part={approvalPart} />
      </ToolApprovalProvider>
    );

    expect(screen.getByText("Delete todo")).toBeInTheDocument();
    expect(screen.getByText("Needs approval")).toBeInTheDocument();
    expect(screen.getByText("Allow Delete todo?")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Allow" }));
    expect(handler).toHaveBeenCalledWith("appr-99", true);

    await user.click(screen.getByRole("button", { name: "Deny" }));
    expect(handler).toHaveBeenCalledWith("appr-99", false);
  });

  it("supports standalone onApprove/onDeny callbacks without a provider", async () => {
    const user = userEvent.setup();
    const onApprove = vi.fn();
    const onDeny = vi.fn();

    render(
      <ApprovalPart
        approvalId="appr-standalone"
        onApprove={onApprove}
        onDeny={onDeny}
        part={approvalPart}
      />
    );

    await user.click(screen.getByRole("button", { name: "Allow" }));
    await user.click(screen.getByRole("button", { name: "Deny" }));

    expect(onApprove).toHaveBeenCalledWith("appr-standalone");
    expect(onDeny).toHaveBeenCalledWith("appr-standalone");
  });

  it("toggles mutation results and shows alerts on failed tools", async () => {
    const user = userEvent.setup();
    const created: AnyToolUIPart = {
      input: { title: "Ship" },
      output: { id: "todo-7" },
      state: "output-available",
      toolCallId: "call-create",
      type: "tool-create_todo",
    };

    render(<ToolPart part={created} />);

    expect(screen.getByText("View result")).toBeInTheDocument();
    expect(screen.queryByText(/"todo-7"/)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Create todo/i }));
    expect(screen.getByText("Hide result")).toBeInTheDocument();
    expect(screen.getByText(/"todo-7"/)).toBeInTheDocument();

    cleanup();

    const failed: AnyToolUIPart = {
      errorText: "Permission denied",
      input: { id: "x" },
      state: "output-error",
      toolCallId: "call-fail",
      type: "tool-delete_todo",
    };

    render(<ToolPart part={failed} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Permission denied");
  });

  it("defers output serialization while collapsed and avoids redundant serialization on rerender", async () => {
    const user = userEvent.setup();
    let outputSerializeCount = 0;
    const part: AnyToolUIPart = {
      input: { query: "test" },
      output: {
        toJSON() {
          outputSerializeCount += 1;
          return { rows: 100 };
        },
      },
      state: "output-available",
      toolCallId: "call-memo",
      type: "tool-create_report",
    };

    const { rerender } = render(<ToolPart part={part} />);
    expect(outputSerializeCount).toBe(0);

    rerender(<ToolPart className="extra" part={part} />);
    expect(outputSerializeCount).toBe(0);

    await user.click(screen.getByRole("button", { name: /Create report/i }));
    expect(outputSerializeCount).toBe(1);
  });
});

describe("<SourcePart />", () => {
  it("renders safe http/https links with stripped hostnames and neutralizes unsafe protocols", () => {
    render(
      <SourcePart
        sources={[
          {
            sourceId: "s1",
            type: "source-url",
            url: "https://www.example.com/guide",
          },
          {
            sourceId: "s2",
            title: "Custom Title",
            type: "source-url",
            url: "https://docs.kitze.io/ai",
          },
          {
            sourceId: "s3",
            title: "Unsafe",
            type: "source-url",
            url: "javascript:alert(1)",
          },
        ]}
      />
    );

    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(2);
    expect(links[0]).toHaveTextContent("example.com");
    expect(links[0]).toHaveAttribute("href", "https://www.example.com/guide");
    expect(links[0]).toHaveAttribute("rel", "noopener noreferrer");
    expect(links[1]).toHaveTextContent("Custom Title");
    // Unsafe javascript: URL renders as plain text span, not an anchor tag.
    expect(screen.getByText("Unsafe").closest("a")).toBeNull();
  });
});

describe("<JsonPreview />", () => {
  it("copies value via onCopy callback and displays copied feedback", async () => {
    const user = userEvent.setup();
    const onCopy = vi.fn();

    render(
      <JsonPreview label="Input" onCopy={onCopy} value={'{\n  "ok": true\n}'} />
    );

    expect(screen.getByText("Input")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Copy Input" }));

    expect(onCopy).toHaveBeenCalledWith('{\n  "ok": true\n}');
    expect(screen.getByText("Copied")).toBeInTheDocument();
  });

  it("ignores stale async copy completion when value changes before promise resolves", async () => {
    const user = userEvent.setup();
    let resolveCopy!: () => void;
    const onCopy = vi.fn(
      () => new Promise<void>((resolve) => {
        resolveCopy = resolve;
      })
    );

    const { rerender } = render(
      <JsonPreview label="Output" onCopy={onCopy} value="old-value" />
    );

    await user.click(screen.getByRole("button", { name: "Copy Output" }));
    rerender(<JsonPreview label="Output" onCopy={onCopy} value="new-value" />);

    await act(async () => {
      resolveCopy();
      await Promise.resolve();
    });

    expect(screen.queryByText("Copied")).not.toBeInTheDocument();
  });
});

describe("<MessageParts />", () => {
  it("renders interleaved reasoning, tool, divider, text, and sources with customizable slots", () => {
    const parts: MessagePart[] = [
      { state: "done", text: "Planning", type: "reasoning" },
      {
        input: { limit: 5 },
        output: { todos: [] },
        state: "output-available",
        toolCallId: "call-1",
        type: "tool-list_todos",
      },
      { type: "step-start" },
      { text: "All clear.", type: "text" },
      {
        sourceId: "src-1",
        title: "Reference",
        type: "source-url",
        url: "https://kitze.io",
      },
    ];

    render(
      <MessageParts
        className="custom-wrapper"
        parts={parts}
        renderText={(text) => <p data-testid="custom-markdown">{text}</p>}
      />
    );

    expect(screen.getByText("Thought for a moment")).toBeInTheDocument();
    expect(screen.getByText("List todos")).toBeInTheDocument();
    expect(screen.getByRole("separator")).toBeInTheDocument();
    expect(screen.getByTestId("custom-markdown")).toHaveTextContent(
      "All clear."
    );
    expect(screen.getByRole("link", { name: "Reference" })).toBeInTheDocument();
  });
});

describe("useConversationAutoScroll", () => {
  it("pins scroll position while following and pauses when scrolled up", () => {
    let resizeCallback: (() => void) | null = null;
    const disconnect = vi.fn();

    class MockResizeObserver {
      constructor(cb: () => void) {
        resizeCallback = cb;
      }
      observe() {}
      unobserve() {}
      disconnect = disconnect;
    }

    vi.stubGlobal("ResizeObserver", MockResizeObserver);

    let api!: ReturnType<typeof useConversationAutoScroll>;
    const Harness = () => {
      api = useConversationAutoScroll({ followThresholdPx: 100 });
      return (
        <div
          data-testid="container"
          onScroll={api.handleScroll}
          ref={api.conversationRef}
        >
          <div data-testid="content" ref={api.contentRef} />
        </div>
      );
    };

    const { unmount } = render(<Harness />);
    const container = screen.getByTestId("container");

    let scrollHeight = 1000;
    Object.defineProperty(container, "scrollHeight", {
      configurable: true,
      get: () => scrollHeight,
    });
    Object.defineProperty(container, "clientHeight", {
      configurable: true,
      get: () => 400,
    });

    // Resize triggers scroll to bottom while following
    act(() => {
      resizeCallback?.();
    });
    expect(container.scrollTop).toBe(1000);

    // User scrolls far up (> 100px from bottom)
    container.scrollTop = 100;
    act(() => {
      api.handleScroll();
    });

    // Content grows, should NOT snap to bottom while user reads history
    scrollHeight = 1400;
    act(() => {
      resizeCallback?.();
    });
    expect(container.scrollTop).toBe(100);

    // Calling scrollToBottom re-pins
    act(() => {
      api.scrollToBottom();
    });
    expect(container.scrollTop).toBe(1400);

    unmount();
    expect(disconnect).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});
