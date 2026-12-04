import { describe, expect, it } from "vitest";

import {
  extractMessageText,
  groupParts,
  segmentMessageParts,
} from "./message-segments";
import type { MessagePart } from "./message-segments";

const text = (value: string): MessagePart => ({ text: value, type: "text" });

const reasoning = (value: string): MessagePart => ({
  state: "done",
  text: value,
  type: "reasoning",
});

const stepStart: MessagePart = { type: "step-start" };

const toolCall = (name: string, callId: string): MessagePart => ({
  input: { limit: 10 },
  output: { todos: [] },
  state: "output-available",
  toolCallId: callId,
  type: `tool-${name}`,
});

const kinds = (parts: MessagePart[]) =>
  segmentMessageParts(parts).map((segment) => segment.kind);

describe("segmentMessageParts", () => {
  it("renders a text-only message as a single block", () => {
    const segments = segmentMessageParts([text("Hello there")]);

    expect(segments).toHaveLength(1);
    expect(segments[0]).toMatchObject({ kind: "text", text: "Hello there" });
    expect(groupParts([text("Hello there")])).toEqual(segments);
  });

  it("merges consecutive text parts so streamed prose reads as one block", () => {
    const segments = segmentMessageParts([
      text("Hello "),
      text("there"),
      text("!"),
    ]);

    expect(segments).toHaveLength(1);
    expect(segments[0]).toMatchObject({ kind: "text", text: "Hello there!" });
  });

  it("keeps reasoning before the answer and marks that text follows", () => {
    const segments = segmentMessageParts([
      reasoning("Checking the list"),
      text("Done"),
    ]);

    expect(segments.map((segment) => segment.kind)).toEqual([
      "reasoning",
      "text",
    ]);
    expect(segments[0]).toMatchObject({ hasTextAfter: true });
  });

  it("leaves hasTextAfter false while the answer has not started", () => {
    const segments = segmentMessageParts([reasoning("Still thinking")]);

    expect(segments[0]).toMatchObject({
      hasTextAfter: false,
      kind: "reasoning",
    });
  });

  it("does not add a divider to a single-step answer", () => {
    expect(kinds([stepStart, text("Just an answer")])).toEqual(["text"]);
  });

  it("divides steps that contain tool calls", () => {
    const parts = [
      stepStart,
      toolCall("list_todos", "call-1"),
      stepStart,
      text("You have no todos."),
    ];

    expect(kinds(parts)).toEqual(["tool", "divider", "text"]);
  });

  it("supports dynamic-tool parts alongside static tool parts", () => {
    const parts: MessagePart[] = [
      {
        input: { q: "rust" },
        output: { hits: 2 },
        state: "output-available",
        toolCallId: "call-dyn",
        toolName: "search_docs",
        type: "dynamic-tool",
      },
      stepStart,
      text("Found 2 docs."),
    ];

    expect(kinds(parts)).toEqual(["tool", "divider", "text"]);
  });

  it("never emits a leading or trailing divider", () => {
    const parts = [
      stepStart,
      stepStart,
      toolCall("list_todos", "call-1"),
      stepStart,
    ];

    expect(kinds(parts)).toEqual(["tool"]);
  });

  it("collects source chips into one segment at the end", () => {
    const parts: MessagePart[] = [
      { sourceId: "a", type: "source-url", url: "https://example.com/a" },
      text("See above"),
      { sourceId: "b", type: "source-url", url: "https://example.com/b" },
    ];
    const segments = segmentMessageParts(parts);

    expect(segments.map((segment) => segment.kind)).toEqual([
      "text",
      "sources",
    ]);
    expect(segments[1]).toMatchObject({
      sources: [{ sourceId: "a" }, { sourceId: "b" }],
    });
  });

  it("skips parts it has no renderer for", () => {
    const parts: MessagePart[] = [
      {
        mediaType: "image/png",
        type: "file",
        url: "https://example.com/a.png",
      },
      { data: { count: 1 }, type: "data-metrics" },
      text("Answer"),
    ];

    expect(kinds(parts)).toEqual(["text"]);
  });

  it("gives every segment a unique key", () => {
    const parts = [
      reasoning("one"),
      toolCall("list_todos", "call-1"),
      stepStart,
      toolCall("create_todo", "call-2"),
      stepStart,
      text("Created"),
    ];
    const keys = segmentMessageParts(parts).map((segment) => segment.key);

    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("extractMessageText", () => {
  it("joins text parts and ignores everything else", () => {
    const parts = [
      reasoning("hidden"),
      text("Hello "),
      toolCall("list_todos", "call-1"),
      text("world"),
    ];

    expect(extractMessageText(parts)).toBe("Hello world");
  });
});
