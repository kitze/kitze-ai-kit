import { describe, expect, it } from "vitest";

import { describeChatActivity } from "./chat-activity";
import { extractMessageText, segmentMessageParts } from "./message-segments";
import {
  createInitialStreamState,
  parseSseChunk,
  parseSseDataLine,
  reduceUIMessageStream,
} from "./sse-stream";
import type { UIMessageStreamChunk } from "./sse-stream";

describe("SSE parsing", () => {
  it("parses data lines, [DONE], and ignores comments or non-JSON", () => {
    expect(
      parseSseDataLine('data: {"type":"text-delta","id":"t1","delta":"Hi"}')
    ).toEqual({ delta: "Hi", id: "t1", type: "text-delta" });
    expect(parseSseDataLine("data: [DONE]")).toBe("[DONE]");
    expect(parseSseDataLine(": keep-alive")).toBeNull();
    expect(parseSseDataLine("event: message")).toBeNull();
    expect(parseSseDataLine("data: {bad json")).toBeNull();
  });

  it("buffers partial frames across chunk boundaries", () => {
    const first = parseSseChunk(
      'data: {"type":"text-delta","delta":"Hel"}\n\ndata: {"type":"text-del'
    );

    expect(first.done).toBe(false);
    expect(first.events).toEqual([{ delta: "Hel", type: "text-delta" }]);
    expect(first.remainder).toBe('data: {"type":"text-del');

    const second = parseSseChunk(
      `${first.remainder}ta","delta":"lo"}\r\n\r\ndata: [DONE]\r\n\r\n`
    );

    expect(second.done).toBe(true);
    expect(second.events).toEqual([{ delta: "lo", type: "text-delta" }]);
    expect(second.remainder).toBe("");
  });
});

describe("reduceUIMessageStream", () => {
  it("reduces a full laravel-rust-ai-gateway / Vercel AI SDK SSE lifecycle into UIMessage parts", () => {
    let state = createInitialStreamState("msg-1");
    expect(describeChatActivity(state.status, state.message)).toEqual({
      kind: "busy",
      label: "Thinking…",
    });

    const feed = (chunks: UIMessageStreamChunk[]) => {
      for (const chunk of chunks) {
        state = reduceUIMessageStream(state, chunk);
      }
    };

    // 1. Reasoning streams
    feed([
      { messageId: "msg-42", type: "start" },
      { delta: "Let me look ", id: "r1", type: "reasoning-delta" },
      { delta: "at your todos.", id: "r1", type: "reasoning-delta" },
    ]);

    expect(state.message.id).toBe("msg-42");
    expect(describeChatActivity(state.status, state.message)).toEqual({
      kind: "busy",
      label: "Thinking…",
    });

    // 2. Tool input arrives
    feed([
      {
        input: { limit: 5 },
        toolCallId: "call-1",
        toolName: "list_todos",
        type: "tool-input-available",
      },
    ]);

    expect(describeChatActivity(state.status, state.message)).toEqual({
      kind: "busy",
      label: "Running List todos…",
    });

    // 3. Tool output arrives + new step + text streams + source + finish
    feed([
      {
        output: { todos: [{ id: "1", title: "Ship ai-kit" }] },
        toolCallId: "call-1",
        type: "tool-output-available",
      },
      { type: "start-step" },
      { delta: "You have ", id: "t1", type: "text-delta" },
      { delta: "1 todo.", id: "t1", type: "text-delta" },
      {
        sourceId: "src-1",
        title: "Docs",
        type: "source-url",
        url: "https://example.com/docs",
      },
    ]);

    expect(describeChatActivity(state.status, state.message)).toEqual({
      kind: "busy",
      label: "Writing…",
    });

    feed([{ finishReason: "stop", type: "finish" }]);

    expect(state.status).toBe("ready");
    expect(state.finishReason).toBe("stop");
    expect(describeChatActivity(state.status, state.message)).toBeNull();
    expect(extractMessageText(state.message.parts)).toBe("You have 1 todo.");

    const segments = segmentMessageParts(state.message.parts);
    expect(segments.map((s) => s.kind)).toEqual([
      "reasoning",
      "tool",
      "divider",
      "text",
      "sources",
    ]);
  });

  it("handles tool approval, denial, and error stream events", () => {
    let state = createInitialStreamState();

    state = reduceUIMessageStream(state, {
      toolCallId: "call-del",
      toolName: "delete_todo",
      type: "tool-input-start",
    });
    state = reduceUIMessageStream(state, {
      inputTextDelta: '{"id":"1"}',
      toolCallId: "call-del",
      type: "tool-input-delta",
    });
    state = reduceUIMessageStream(state, {
      input: { id: "1" },
      toolCallId: "call-del",
      toolName: "delete_todo",
      type: "tool-input-available",
    });
    state = reduceUIMessageStream(state, {
      approvalId: "appr-1",
      toolCallId: "call-del",
      type: "tool-approval-request",
    });

    expect(describeChatActivity("ready", state.message)).toEqual({
      kind: "waiting",
      label: "Waiting for your approval",
    });

    state = reduceUIMessageStream(state, {
      approvalId: "appr-1",
      approved: false,
      type: "tool-approval-response",
    });
    state = reduceUIMessageStream(state, {
      toolCallId: "call-del",
      type: "tool-output-denied",
    });
    state = reduceUIMessageStream(state, {
      errorText: "Upstream rate limit",
      type: "error",
    });

    expect(state.status).toBe("error");
    expect(state.error).toBe("Upstream rate limit");
    expect(state.message.parts[0]).toMatchObject({
      state: "output-denied",
      toolCallId: "call-del",
    });
  });

  it("handles unknown SDK events, multiline data, CR framing, interleaved IDs, idempotent starts, preliminary outputs, preserved approval metadata, and interrupted tools", () => {
    // 1. Multiline JSON data + CR-only framing + split CRLF across chunks
    const multiline = parseSseChunk(
      'data: {"type":"text-delta",\ndata: "id":"a","delta":"Hi"}\n\n'
    );
    expect(multiline.events).toEqual([{ delta: "Hi", id: "a", type: "text-delta" }]);

    const crOnly = parseSseChunk(
      'data: {"type":"text-delta","id":"a","delta":"1"}\r\rdata: {"type":"text-delta","id":"a","delta":"2"}\r'
    );
    expect(crOnly.events).toEqual([{ delta: "1", id: "a", type: "text-delta" }]);
    const crNext = parseSseChunk(`${crOnly.remainder}\n\r\n`);
    expect(crNext.events).toEqual([{ delta: "2", id: "a", type: "text-delta" }]);

    // 2. Unsupported SDK events are ignored safely and reducer never returns undefined
    expect(parseSseDataLine('data: {"type":"file","url":"https://a.test/x"}')).toBeNull();
    let state = createInitialStreamState("m-int");
    state = reduceUIMessageStream(state, { delta: "Hello ", id: "a", type: "text-delta" });
    state = reduceUIMessageStream(state, {
      type: "data-custom" as unknown as "start-step",
    } as UIMessageStreamChunk);
    expect(state).toBeDefined();

    // 3. Interleaved text & reasoning streams by ID
    state = reduceUIMessageStream(state, { id: "b", type: "text-start" });
    state = reduceUIMessageStream(state, { id: "r1", type: "reasoning-start" });
    state = reduceUIMessageStream(state, { delta: "world", id: "a", type: "text-delta" });
    state = reduceUIMessageStream(state, { delta: "second", id: "b", type: "text-delta" });
    state = reduceUIMessageStream(state, { delta: "thought", id: "r1", type: "reasoning-delta" });
    state = reduceUIMessageStream(state, { id: "a", type: "text-end" });
    expect(state.message.parts).toEqual([
      { id: "a", state: "done", text: "Hello world", type: "text" },
      { id: "b", state: "streaming", text: "second", type: "text" },
      { id: "r1", state: "streaming", text: "thought", type: "reasoning" },
    ]);

    // 4. Idempotent tool-input-start, late title, approval metadata preservation, preliminary output
    let toolState = createInitialStreamState("m-tool");
    toolState = reduceUIMessageStream(toolState, {
      toolCallId: "tc-1",
      toolName: "delete_todo",
      type: "tool-input-start",
    });
    toolState = reduceUIMessageStream(toolState, {
      toolCallId: "tc-1",
      toolName: "delete_todo",
      type: "tool-input-start",
    });
    expect(toolState.message.parts).toHaveLength(1);

    toolState = reduceUIMessageStream(toolState, {
      input: { id: "1" },
      title: "Delete old todo",
      toolCallId: "tc-1",
      toolName: "delete_todo",
      type: "tool-input-available",
    });
    toolState = reduceUIMessageStream(toolState, {
      approvalId: "ap-1",
      requestReason: "Destructive action",
      toolCallId: "tc-1",
      type: "tool-approval-request",
    });
    toolState = reduceUIMessageStream(toolState, {
      approvalId: "ap-1",
      approved: true,
      reason: "User confirmed",
      toolCallId: "tc-1",
      type: "tool-approval-response",
    });
    // Preliminary output keeps tool busy
    toolState = reduceUIMessageStream(toolState, {
      output: { progress: 50 },
      preliminary: true,
      toolCallId: "tc-1",
      type: "tool-output-available",
    });
    expect(toolState.message.parts[0]).toMatchObject({ state: "approval-responded" });

    // Final output preserves title + approval metadata (including requestReason & reason)
    toolState = reduceUIMessageStream(toolState, {
      output: { deleted: true },
      toolCallId: "tc-1",
      type: "tool-output-available",
    });
    expect(toolState.message.parts[0]).toMatchObject({
      approval: {
        approved: true,
        id: "ap-1",
        reason: "User confirmed",
        requestReason: "Destructive action",
      },
      state: "output-available",
      title: "Delete old todo",
    });

    // 5. Interrupted busy tools transition to output-error on error/abort, and finish preserves error status
    let errState = createInitialStreamState("m-err");
    errState = reduceUIMessageStream(errState, {
      input: { q: "test" },
      toolCallId: "tc-busy",
      toolName: "search",
      type: "tool-input-available",
    });
    errState = reduceUIMessageStream(errState, {
      errorText: "Connection reset",
      type: "error",
    });
    expect(errState.message.parts[0]).toMatchObject({
      errorText: "Connection reset",
      state: "output-error",
    });
    errState = reduceUIMessageStream(errState, {
      finishReason: "error",
      type: "finish",
    });
    expect(errState.status).toBe("error");
    expect(errState.finishReason).toBe("error");
  });
});
