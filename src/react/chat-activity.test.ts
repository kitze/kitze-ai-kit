import { describe, expect, it } from "vitest";

import { describeAgentActivity, describeChatActivity } from "./chat-activity";
import type { ChatActivity } from "./chat-activity";
import type { ChatUIMessage, MessagePart } from "./types";

const busy = (label: string): ChatActivity => ({ kind: "busy", label });
const waiting: ChatActivity = {
  kind: "waiting",
  label: "Waiting for your approval",
};

const assistant = (parts: MessagePart[]): ChatUIMessage => ({
  id: "message-1",
  parts,
  role: "assistant",
});

const user: ChatUIMessage = {
  id: "message-0",
  parts: [{ text: "list my todos", type: "text" }],
  role: "user",
};

describe("describeChatActivity", () => {
  it("says nothing once the run settles", () => {
    expect(describeChatActivity("ready", assistant([]))).toBeNull();
    expect(describeChatActivity("error", assistant([]))).toBeNull();
    expect(describeAgentActivity("ready", assistant([]))).toBeNull();
  });

  it("thinks while the request is only submitted", () => {
    const noMessages: ChatUIMessage[] = [];

    expect(describeChatActivity("submitted", user)).toEqual(busy("Thinking…"));
    expect(describeChatActivity("submitted", noMessages.at(-1))).toEqual(
      busy("Thinking…")
    );
    expect(describeChatActivity("streaming", assistant([]))).toEqual(
      busy("Thinking…")
    );
  });

  it("names the tool that is running (static or dynamic)", () => {
    const parts: MessagePart[] = [
      { state: "done", text: "I will check", type: "reasoning" },
      {
        input: { limit: 10 },
        state: "input-available",
        toolCallId: "call-1",
        type: "tool-list_todos",
      },
    ];

    expect(describeChatActivity("streaming", assistant(parts))).toEqual(
      busy("Running List todos…")
    );

    const dynamicParts: MessagePart[] = [
      {
        input: { q: "weather" },
        state: "input-streaming",
        toolCallId: "call-2",
        toolName: "web_search",
        type: "dynamic-tool",
      },
    ];

    expect(describeChatActivity("streaming", assistant(dynamicParts))).toEqual(
      busy("Running Web search…")
    );
  });

  it("asks for approval when a destructive call is waiting", () => {
    const parts: MessagePart[] = [
      {
        approval: { id: "approval-1" },
        input: { id: "todo-1" },
        state: "approval-requested",
        toolCallId: "call-2",
        type: "tool-delete_todo",
      },
    ];

    expect(describeChatActivity("streaming", assistant(parts))).toEqual(
      waiting
    );
  });

  it("keeps asking for approval after the stream has settled", () => {
    const parts: MessagePart[] = [
      {
        input: { limit: 10 },
        output: { todos: [] },
        state: "output-available",
        toolCallId: "call-1",
        type: "tool-list_todos",
      },
      {
        approval: { id: "approval-1" },
        input: { id: "todo-1" },
        state: "approval-requested",
        toolCallId: "call-2",
        type: "tool-delete_todo",
      },
    ];

    expect(describeChatActivity("ready", assistant(parts))).toEqual(waiting);
    expect(describeChatActivity("error", assistant(parts))).toEqual(waiting);
  });

  it("reports writing while the answer streams, ignoring settled tool calls", () => {
    const parts: MessagePart[] = [
      {
        input: { limit: 10 },
        output: { todos: [] },
        state: "output-available",
        toolCallId: "call-1",
        type: "tool-list_todos",
      },
      { state: "streaming", text: "You have", type: "text" },
    ];

    expect(describeChatActivity("streaming", assistant(parts))).toEqual(
      busy("Writing…")
    );
  });

  it("keeps thinking while reasoning streams", () => {
    const parts: MessagePart[] = [
      { state: "streaming", text: "Let me see", type: "reasoning" },
    ];

    expect(describeChatActivity("streaming", assistant(parts))).toEqual(
      busy("Thinking…")
    );
  });
});
