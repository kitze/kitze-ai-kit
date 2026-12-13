import { describe, expect, it } from "vitest";

import {
  buildToolPartModel,
  describeToolState,
  formatToolName,
  shouldOpenToolBody,
  summarizeToolInput,
  toolDisplayName,
  toolErrorText,
  toolInputJson,
  toolOutputJson,
  toolResultToggleLabel,
} from "./tool-part-model";
import type { AnyToolUIPart } from "./tool-part-model";

const preparing: AnyToolUIPart = {
  input: { titl: "age" },
  state: "input-streaming",
  toolCallId: "call-1",
  type: "tool-create_todo",
};

const running: AnyToolUIPart = {
  input: { limit: 10 },
  state: "input-available",
  toolCallId: "call-2",
  type: "tool-list_todos",
};

const approvalRequested: AnyToolUIPart = {
  approval: { id: "approval-1" },
  input: { id: "todo-1" },
  state: "approval-requested",
  toolCallId: "call-3",
  type: "tool-delete_todo",
};

const approved: AnyToolUIPart = {
  approval: { approved: true, id: "approval-1" },
  input: { id: "todo-1" },
  state: "approval-responded",
  toolCallId: "call-3",
  type: "tool-delete_todo",
};

const denied: AnyToolUIPart = {
  approval: { approved: false, id: "approval-1" },
  input: { id: "todo-1" },
  state: "approval-responded",
  toolCallId: "call-3",
  type: "tool-delete_todo",
};

const outputDenied: AnyToolUIPart = {
  approval: { approved: false, id: "approval-1" },
  input: { id: "todo-1" },
  state: "output-denied",
  toolCallId: "call-3",
  type: "tool-delete_todo",
};

const listed: AnyToolUIPart = {
  input: { limit: 10 },
  output: { todos: [{ id: "todo-1" }] },
  state: "output-available",
  toolCallId: "call-2",
  type: "tool-list_todos",
};

const created: AnyToolUIPart = {
  input: { title: "agent test" },
  output: { id: "todo-2" },
  state: "output-available",
  toolCallId: "call-4",
  type: "tool-create_todo",
};

const failed: AnyToolUIPart = {
  errorText: "Todo not found",
  input: { id: "missing" },
  state: "output-error",
  toolCallId: "call-5",
  type: "tool-delete_todo",
};

describe("formatToolName", () => {
  it("turns a tool name into a sentence", () => {
    expect(formatToolName("list_todos")).toBe("List todos");
    expect(formatToolName("get_user_preferences")).toBe("Get user preferences");
  });

  it("falls back to the raw name when there is nothing to split", () => {
    expect(formatToolName("__")).toBe("__");
  });

  it("reads the name off static and dynamic parts alike", () => {
    expect(toolDisplayName(listed)).toBe("List todos");
    expect(
      toolDisplayName({
        input: {},
        state: "input-available",
        toolCallId: "call-6",
        toolName: "search_web",
        type: "dynamic-tool",
      })
    ).toBe("Search web");
  });
});

describe("describeToolState", () => {
  it("labels every tool state", () => {
    expect(describeToolState(preparing)).toMatchObject({
      isBusy: true,
      label: "Preparing…",
      tone: "muted",
    });
    expect(describeToolState(running)).toMatchObject({
      isBusy: true,
      label: "Running…",
      tone: "muted",
    });
    expect(describeToolState(approvalRequested)).toMatchObject({
      isBusy: false,
      label: "Needs approval",
      tone: "warning",
    });
    expect(describeToolState(approved)).toMatchObject({
      isBusy: true,
      label: "Approved",
      tone: "positive",
    });
    expect(describeToolState(denied)).toMatchObject({
      isBusy: false,
      label: "Denied",
      tone: "danger",
    });
    expect(describeToolState(outputDenied)).toMatchObject({
      isBusy: false,
      label: "Denied",
      tone: "danger",
    });
    expect(describeToolState(listed)).toMatchObject({
      isBusy: false,
      label: "Done",
      tone: "positive",
    });
    expect(describeToolState(failed)).toMatchObject({
      isBusy: false,
      label: "Failed",
      tone: "danger",
    });
  });
});

describe("tool payloads", () => {
  it("pretty-prints the input and only exposes a settled output", () => {
    expect(toolInputJson(listed)).toBe('{\n  "limit": 10\n}');
    expect(toolOutputJson(listed)).toContain('"todos"');
    expect(toolOutputJson(running)).toBeNull();
  });

  it("reports the error text only for failed calls", () => {
    expect(toolErrorText(failed)).toBe("Todo not found");
    expect(toolErrorText(listed)).toBeNull();
  });

  it("summarizes the input on one line and truncates long payloads", () => {
    expect(summarizeToolInput(approvalRequested)).toBe('{ "id": "todo-1" }');

    const longInput: AnyToolUIPart = {
      input: { text: "a".repeat(200) },
      state: "input-available",
      toolCallId: "call-long",
      type: "tool-create_note",
    };
    const summary = summarizeToolInput(longInput);
    expect(summary).not.toBeNull();
    expect(summary?.endsWith("…")).toBe(true);
    expect(summary?.length).toBe(121);
  });

  it("handles circular inputs without throwing", () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;

    const part: AnyToolUIPart = {
      input: circular,
      state: "input-available",
      toolCallId: "call-circ",
      type: "tool-inspect",
    };

    expect(toolInputJson(part)).toBe("[object Object]");
  });

  it("always returns strings for symbol, function, undefined-toJSON, and null-prototype circular payloads", () => {
    const nullProtoCircular = Object.create(null) as Record<string, unknown>;
    nullProtoCircular.self = nullProtoCircular;

    const cases: unknown[] = [
      Symbol("secret"),
      () => "fn",
      { toJSON: () => undefined },
      nullProtoCircular,
    ];

    for (const payload of cases) {
      const part: AnyToolUIPart = {
        input: payload,
        state: "input-available",
        toolCallId: "call-weird",
        type: "tool-inspect",
      };
      const model = buildToolPartModel(part);
      expect(typeof model.inputJson).toBe("string");
      expect(typeof model.inputSummary).toBe("string");
    }
  });
});

describe("tool card affordances and buildToolPartModel", () => {
  it("opens the body while the call needs attention", () => {
    expect(shouldOpenToolBody(preparing)).toBe(true);
    expect(shouldOpenToolBody(running)).toBe(true);
    expect(shouldOpenToolBody(approvalRequested)).toBe(true);
    expect(shouldOpenToolBody(failed)).toBe(true);
    expect(shouldOpenToolBody(listed)).toBe(false);
  });

  it("offers a result toggle for mutations but not for reads", () => {
    expect(toolResultToggleLabel(created, false)).toBe("View result");
    expect(toolResultToggleLabel(created, true)).toBe("Hide result");
    expect(toolResultToggleLabel(listed, false)).toBeNull();
    expect(toolResultToggleLabel(running, false)).toBeNull();
  });

  it("builds a complete ToolPartModel for both destructive and read tools", () => {
    const deleteModel = buildToolPartModel(approvalRequested);
    expect(deleteModel).toMatchObject({
      approvalId: "approval-1",
      displayName: "Delete todo",
      errorText: null,
      inputSummary: '{ "id": "todo-1" }',
      isDestructive: true,
      isReadOnly: false,
      outputJson: null,
      shouldOpenBody: true,
      state: { isBusy: false, label: "Needs approval", tone: "warning" },
      toolCallId: "call-3",
      toolName: "delete_todo",
    });

    const createModel = buildToolPartModel(created);
    expect(createModel.getResultToggleLabel(false)).toBe("View result");
    expect(createModel.getResultToggleLabel(true)).toBe("Hide result");
    expect(createModel.isReadOnly).toBe(false);
    expect(createModel.isDestructive).toBe(false);
  });
});
