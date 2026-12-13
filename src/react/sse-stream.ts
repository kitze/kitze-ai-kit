import { isReasoningUIPart, isTextUIPart, isToolUIPart } from "./types";
import type {
  AnyToolUIPart,
  ChatStatus,
  ChatUIMessage,
  MessagePart,
  ReasoningUIPart,
  TextUIPart,
} from "./types";

/**
 * Vercel AI SDK UIMessage SSE stream chunks, also emitted by
 * `laravel-rust-ai-gateway`.
 */
export type UIMessageStreamChunk =
  | { messageId?: string; messageMetadata?: unknown; type: "start" }
  | { type: "start-step" }
  | { type: "finish-step" }
  | { id?: string; type: "text-start" }
  | { delta: string; id?: string; type: "text-delta" }
  | { id?: string; type: "text-end" }
  | { id?: string; type: "reasoning-start" }
  | { delta: string; id?: string; type: "reasoning-delta" }
  | { id?: string; type: "reasoning-end" }
  | {
      dynamic?: boolean;
      title?: string;
      toolCallId: string;
      toolName: string;
      type: "tool-input-start";
    }
  | {
      inputTextDelta: string;
      toolCallId: string;
      type: "tool-input-delta";
    }
  | {
      dynamic?: boolean;
      input: unknown;
      title?: string;
      toolCallId: string;
      toolName: string;
      type: "tool-input-available";
    }
  | {
      dynamic?: boolean;
      errorText: string;
      input?: unknown;
      title?: string;
      toolCallId: string;
      toolName: string;
      type: "tool-input-error";
    }
  | {
      approvalId: string;
      requestReason?: string;
      toolCallId: string;
      type: "tool-approval-request";
    }
  | {
      approvalId: string;
      approved: boolean;
      reason?: string;
      toolCallId?: string;
      type: "tool-approval-response";
    }
  | {
      dynamic?: boolean;
      output: unknown;
      preliminary?: boolean;
      toolCallId: string;
      type: "tool-output-available";
    }
  | {
      dynamic?: boolean;
      errorText: string;
      toolCallId: string;
      type: "tool-output-error";
    }
  | { toolCallId: string; type: "tool-output-denied" }
  | { sourceId: string; title?: string; type: "source-url"; url: string }
  | { errorText: string; type: "error" }
  | { finishReason?: string; messageMetadata?: unknown; type: "finish" }
  | { reason?: string; type: "abort" };

export interface UIMessageStreamState {
  error: string | null;
  finishReason: string | null;
  message: ChatUIMessage;
  status: ChatStatus;
}

export const createInitialStreamState = (
  messageId: string = "assistant-message"
): UIMessageStreamState => ({
  error: null,
  finishReason: null,
  message: {
    id: messageId,
    parts: [],
    role: "assistant",
  },
  status: "submitted",
});

const SUPPORTED_CHUNK_TYPES = new Set<string>([
  "start",
  "start-step",
  "finish-step",
  "text-start",
  "text-delta",
  "text-end",
  "reasoning-start",
  "reasoning-delta",
  "reasoning-end",
  "tool-input-start",
  "tool-input-delta",
  "tool-input-available",
  "tool-input-error",
  "tool-approval-request",
  "tool-approval-response",
  "tool-output-available",
  "tool-output-error",
  "tool-output-denied",
  "source-url",
  "error",
  "finish",
  "abort",
]);

const parseSsePayload = (
  payload: string
): UIMessageStreamChunk | "[DONE]" | null => {
  const trimmed = payload.trim();

  if (trimmed.length === 0) {
    return null;
  }

  if (trimmed === "[DONE]") {
    return "[DONE]";
  }

  try {
    const parsed: unknown = JSON.parse(trimmed);

    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "type" in parsed &&
      typeof (parsed as { type: unknown }).type === "string" &&
      SUPPORTED_CHUNK_TYPES.has((parsed as { type: string }).type)
    ) {
      return parsed as UIMessageStreamChunk;
    }
  } catch {
    return null;
  }

  return null;
};

/**
 * Parses a single SSE `data:` line from a Vercel AI SDK UIMessage stream or
 * `laravel-rust-ai-gateway` response.
 */
export const parseSseDataLine = (
  line: string
): UIMessageStreamChunk | "[DONE]" | null => {
  const trimmed = line.trim();

  if (!trimmed.startsWith("data:")) {
    return null;
  }

  return parseSsePayload(trimmed.slice("data:".length));
};

export interface ParsedSseBatch {
  done: boolean;
  events: UIMessageStreamChunk[];
  remainder: string;
}

/**
 * Incrementally parses a chunk of raw SSE text (across `\n\n`, `\r\n\r\n`, or
 * `\r\r` frame boundaries), supporting multiline `data:` fields per SSE event
 * and returning parsed chunks plus any trailing partial frame to prepend to
 * the next network chunk.
 */
export const parseSseChunk = (rawText: string): ParsedSseBatch => {
  // Hold back a single trailing CR so a CRLF split across network reads is
  // never prematurely interpreted as a standalone CR.
  let holdTrailingCr = "";
  let working = rawText;
  if (working.endsWith("\r") && !working.endsWith("\r\r")) {
    holdTrailingCr = "\r";
    working = working.slice(0, -1);
  }

  const normalized = working.replaceAll("\r\n", "\n").replaceAll("\r", "\n");
  const frames = normalized.split("\n\n");
  const remainder = (frames.pop() ?? "") + holdTrailingCr;
  const events: UIMessageStreamChunk[] = [];
  let done = false;

  for (const frame of frames) {
    const dataLines: string[] = [];
    for (const line of frame.split("\n")) {
      if (line.startsWith("data:")) {
        const afterColon = line.slice("data:".length);
        dataLines.push(
          afterColon.startsWith(" ") ? afterColon.slice(1) : afterColon
        );
      }
    }

    if (dataLines.length === 0) {
      continue;
    }

    const joined = dataLines.join("\n");
    const parsed = parseSsePayload(joined);

    if (parsed === "[DONE]") {
      done = true;
    } else if (parsed !== null) {
      events.push(parsed);
    } else if (dataLines.length > 1) {
      // Fallback: handle non-standard frames where multiple independent JSON
      // events were placed on separate `data:` lines without a blank line.
      for (const dl of dataLines) {
        const single = parseSsePayload(dl);
        if (single === "[DONE]") {
          done = true;
        } else if (single !== null) {
          events.push(single);
        }
      }
    }
  }

  return { done, events, remainder };
};

const settleOpenStreamParts = (parts: readonly MessagePart[]): MessagePart[] =>
  parts.map((part) => {
    if (isTextUIPart(part) && part.state === "streaming") {
      return { ...part, state: "done" };
    }

    if (isReasoningUIPart(part) && part.state === "streaming") {
      return { ...part, state: "done" };
    }

    return part;
  });

const settleInterruptedParts = (
  parts: readonly MessagePart[],
  errorText: string
): MessagePart[] =>
  settleOpenStreamParts(parts).map((part) => {
    if (!isToolUIPart(part)) {
      return part;
    }

    if (
      part.state === "input-streaming" ||
      part.state === "input-available" ||
      (part.state === "approval-responded" && part.approval.approved)
    ) {
      const approval =
        part.state === "approval-responded" ? part.approval : undefined;
      return {
        ...stripToolStateProps(part),
        ...(approval !== undefined ? { approval } : {}),
        errorText,
        input: part.input,
        state: "output-error",
      };
    }

    return part;
  });

const makeToolBase = (
  toolCallId: string,
  toolName: string,
  dynamic?: boolean,
  title?: string
):
  | { title?: string; toolCallId: string; toolName: string; type: "dynamic-tool" }
  | { title?: string; toolCallId: string; type: `tool-${string}` } =>
  dynamic
    ? {
        ...(title !== undefined ? { title } : {}),
        toolCallId,
        toolName,
        type: "dynamic-tool",
      }
    : {
        ...(title !== undefined ? { title } : {}),
        toolCallId,
        type: `tool-${toolName}`,
      };

const updateToolPart = (
  parts: readonly MessagePart[],
  matcher: (part: AnyToolUIPart) => boolean,
  updater: (existing: AnyToolUIPart) => AnyToolUIPart
): { found: boolean; parts: MessagePart[] } => {
  let found = false;
  const next = parts.map((part) => {
    if (isToolUIPart(part) && matcher(part)) {
      found = true;
      return updater(part);
    }

    return part;
  });

  return { found, parts: next };
};

const stripToolStateProps = (
  part: AnyToolUIPart
):
  | { title?: string; toolCallId: string; toolName: string; type: "dynamic-tool" }
  | { title?: string; toolCallId: string; type: `tool-${string}` } =>
  part.type === "dynamic-tool"
    ? {
        ...(part.title !== undefined ? { title: part.title } : {}),
        toolCallId: part.toolCallId,
        toolName: part.toolName,
        type: "dynamic-tool",
      }
    : {
        ...(part.title !== undefined ? { title: part.title } : {}),
        toolCallId: part.toolCallId,
        type: part.type,
      };

const getCompletedApproval = (part: AnyToolUIPart) => {
  if (
    part.state === "approval-responded" ||
    part.state === "output-available" ||
    part.state === "output-error" ||
    part.state === "output-denied"
  ) {
    return part.approval;
  }
  return undefined;
};

const findLastOpenIndex = (
  parts: readonly MessagePart[],
  kind: "text" | "reasoning",
  id: string
): number => {
  for (let i = parts.length - 1; i >= 0; i -= 1) {
    const part = parts[i];
    if (!part) {
      continue;
    }
    if (
      kind === "text" &&
      isTextUIPart(part) &&
      part.state === "streaming" &&
      part.id === id
    ) {
      return i;
    }
    if (
      kind === "reasoning" &&
      isReasoningUIPart(part) &&
      part.state === "streaming" &&
      part.id === id
    ) {
      return i;
    }
  }
  return -1;
};

/**
 * Pure reducer that applies a single Vercel AI SDK / `laravel-rust-ai-gateway`
 * SSE event onto a `UIMessageStreamState`, yielding an up-to-date `ChatUIMessage`
 * ready to pass directly into `<MessageParts />` and `describeChatActivity()`.
 */
export const reduceUIMessageStream = (
  state: UIMessageStreamState,
  chunk: UIMessageStreamChunk
): UIMessageStreamState => {
  const parts = [...state.message.parts];

  switch (chunk.type) {
    case "start": {
      return {
        ...state,
        message: {
          ...state.message,
          id: chunk.messageId ?? state.message.id,
          ...(chunk.messageMetadata !== undefined
            ? { metadata: chunk.messageMetadata }
            : {}),
        },
        status: "streaming",
      };
    }

    case "start-step": {
      return {
        ...state,
        message: {
          ...state.message,
          parts: [...settleOpenStreamParts(parts), { type: "step-start" }],
        },
        status: "streaming",
      };
    }

    case "finish-step": {
      return {
        ...state,
        message: {
          ...state.message,
          parts: settleOpenStreamParts(parts),
        },
      };
    }

    case "text-start": {
      if (chunk.id !== undefined) {
        const existingIdx = findLastOpenIndex(parts, "text", chunk.id);
        if (existingIdx !== -1) {
          return { ...state, status: "streaming" };
        }
        const nextPart: TextUIPart = {
          id: chunk.id,
          state: "streaming",
          text: "",
          type: "text",
        };
        return {
          ...state,
          message: {
            ...state.message,
            parts: [...parts, nextPart],
          },
          status: "streaming",
        };
      }

      const nextPart: TextUIPart = {
        state: "streaming",
        text: "",
        type: "text",
      };
      return {
        ...state,
        message: {
          ...state.message,
          parts: [...settleOpenStreamParts(parts), nextPart],
        },
        status: "streaming",
      };
    }

    case "text-delta": {
      if (chunk.id !== undefined) {
        const existingIdx = findLastOpenIndex(parts, "text", chunk.id);
        if (existingIdx !== -1) {
          const existing = parts[existingIdx] as TextUIPart;
          parts[existingIdx] = {
            ...existing,
            text: existing.text + chunk.delta,
          };
          return {
            ...state,
            message: { ...state.message, parts },
            status: "streaming",
          };
        }
        parts.push({
          id: chunk.id,
          state: "streaming",
          text: chunk.delta,
          type: "text",
        });
        return {
          ...state,
          message: { ...state.message, parts },
          status: "streaming",
        };
      }

      const last = parts.at(-1);

      if (
        last !== undefined &&
        isTextUIPart(last) &&
        last.state === "streaming" &&
        last.id === undefined
      ) {
        parts[parts.length - 1] = {
          ...last,
          text: last.text + chunk.delta,
        };
      } else {
        const settled = settleOpenStreamParts(parts);
        settled.push({
          state: "streaming",
          text: chunk.delta,
          type: "text",
        });
        return {
          ...state,
          message: { ...state.message, parts: settled },
          status: "streaming",
        };
      }

      return {
        ...state,
        message: { ...state.message, parts },
        status: "streaming",
      };
    }

    case "text-end": {
      const next = parts.map((part) => {
        if (
          isTextUIPart(part) &&
          part.state === "streaming" &&
          (chunk.id === undefined || part.id === chunk.id)
        ) {
          return { ...part, state: "done" as const };
        }
        return part;
      });
      return {
        ...state,
        message: { ...state.message, parts: next },
      };
    }

    case "reasoning-start": {
      if (chunk.id !== undefined) {
        const existingIdx = findLastOpenIndex(parts, "reasoning", chunk.id);
        if (existingIdx !== -1) {
          return { ...state, status: "streaming" };
        }
        const nextPart: ReasoningUIPart = {
          id: chunk.id,
          state: "streaming",
          text: "",
          type: "reasoning",
        };
        return {
          ...state,
          message: {
            ...state.message,
            parts: [...parts, nextPart],
          },
          status: "streaming",
        };
      }

      const nextPart: ReasoningUIPart = {
        state: "streaming",
        text: "",
        type: "reasoning",
      };
      return {
        ...state,
        message: {
          ...state.message,
          parts: [...settleOpenStreamParts(parts), nextPart],
        },
        status: "streaming",
      };
    }

    case "reasoning-delta": {
      if (chunk.id !== undefined) {
        const existingIdx = findLastOpenIndex(parts, "reasoning", chunk.id);
        if (existingIdx !== -1) {
          const existing = parts[existingIdx] as ReasoningUIPart;
          parts[existingIdx] = {
            ...existing,
            text: existing.text + chunk.delta,
          };
          return {
            ...state,
            message: { ...state.message, parts },
            status: "streaming",
          };
        }
        parts.push({
          id: chunk.id,
          state: "streaming",
          text: chunk.delta,
          type: "reasoning",
        });
        return {
          ...state,
          message: { ...state.message, parts },
          status: "streaming",
        };
      }

      const last = parts.at(-1);

      if (
        last !== undefined &&
        isReasoningUIPart(last) &&
        last.state === "streaming" &&
        last.id === undefined
      ) {
        parts[parts.length - 1] = {
          ...last,
          text: last.text + chunk.delta,
        };
      } else {
        const settled = settleOpenStreamParts(parts);
        settled.push({
          state: "streaming",
          text: chunk.delta,
          type: "reasoning",
        });
        return {
          ...state,
          message: { ...state.message, parts: settled },
          status: "streaming",
        };
      }

      return {
        ...state,
        message: { ...state.message, parts },
        status: "streaming",
      };
    }

    case "reasoning-end": {
      const next = parts.map((part) => {
        if (
          isReasoningUIPart(part) &&
          part.state === "streaming" &&
          (chunk.id === undefined || part.id === chunk.id)
        ) {
          return { ...part, state: "done" as const };
        }
        return part;
      });
      return {
        ...state,
        message: { ...state.message, parts: next },
      };
    }

    case "tool-input-start": {
      const settled = settleOpenStreamParts(parts);
      const existing = updateToolPart(
        settled,
        (part) => part.toolCallId === chunk.toolCallId,
        (part) =>
          chunk.title !== undefined && part.title === undefined
            ? { ...part, title: chunk.title }
            : part
      );
      if (existing.found) {
        return {
          ...state,
          message: { ...state.message, parts: existing.parts },
          status: "streaming",
        };
      }

      const toolPart: AnyToolUIPart = {
        ...makeToolBase(
          chunk.toolCallId,
          chunk.toolName,
          chunk.dynamic,
          chunk.title
        ),
        state: "input-streaming",
      };
      return {
        ...state,
        message: { ...state.message, parts: [...settled, toolPart] },
        status: "streaming",
      };
    }

    case "tool-input-delta": {
      const updated = updateToolPart(
        parts,
        (part) => part.toolCallId === chunk.toolCallId,
        (existing) => {
          const prevText =
            typeof existing.input === "string" ? existing.input : "";
          return {
            ...stripToolStateProps(existing),
            input: prevText + chunk.inputTextDelta,
            state: "input-streaming",
          };
        }
      );

      return {
        ...state,
        message: { ...state.message, parts: updated.parts },
        status: "streaming",
      };
    }

    case "tool-input-available": {
      const settled = settleOpenStreamParts(parts);
      const updated = updateToolPart(
        settled,
        (part) => part.toolCallId === chunk.toolCallId,
        (existing) => ({
          ...stripToolStateProps(existing),
          ...(chunk.title !== undefined ? { title: chunk.title } : {}),
          input: chunk.input,
          state: "input-available",
        })
      );

      if (updated.found) {
        return {
          ...state,
          message: { ...state.message, parts: updated.parts },
          status: "streaming",
        };
      }

      const toolPart: AnyToolUIPart = {
        ...makeToolBase(
          chunk.toolCallId,
          chunk.toolName,
          chunk.dynamic,
          chunk.title
        ),
        input: chunk.input,
        state: "input-available",
      };

      return {
        ...state,
        message: { ...state.message, parts: [...settled, toolPart] },
        status: "streaming",
      };
    }

    case "tool-input-error": {
      const settled = settleOpenStreamParts(parts);
      const updated = updateToolPart(
        settled,
        (part) => part.toolCallId === chunk.toolCallId,
        (existing) => {
          const approval = getCompletedApproval(existing);
          return {
            ...stripToolStateProps(existing),
            ...(chunk.title !== undefined ? { title: chunk.title } : {}),
            ...(approval !== undefined ? { approval } : {}),
            errorText: chunk.errorText,
            input: chunk.input ?? existing.input,
            state: "output-error",
          };
        }
      );

      if (updated.found) {
        return {
          ...state,
          message: { ...state.message, parts: updated.parts },
          status: "streaming",
        };
      }

      const toolPart: AnyToolUIPart = {
        ...makeToolBase(
          chunk.toolCallId,
          chunk.toolName,
          chunk.dynamic,
          chunk.title
        ),
        errorText: chunk.errorText,
        input: chunk.input,
        state: "output-error",
      };

      return {
        ...state,
        message: { ...state.message, parts: [...settled, toolPart] },
        status: "streaming",
      };
    }

    case "tool-approval-request": {
      const updated = updateToolPart(
        parts,
        (part) => part.toolCallId === chunk.toolCallId,
        (existing) => ({
          ...stripToolStateProps(existing),
          approval: {
            id: chunk.approvalId,
            ...(chunk.requestReason !== undefined
              ? { requestReason: chunk.requestReason }
              : {}),
          },
          input: existing.input,
          state: "approval-requested",
        })
      );

      return {
        ...state,
        message: { ...state.message, parts: updated.parts },
      };
    }

    case "tool-approval-response": {
      const updated = updateToolPart(
        parts,
        (part) =>
          (chunk.toolCallId !== undefined &&
            part.toolCallId === chunk.toolCallId) ||
          (part.approval !== undefined && part.approval.id === chunk.approvalId),
        (existing) => {
          const prevRequestReason = existing.approval?.requestReason;
          return {
            ...stripToolStateProps(existing),
            approval: {
              approved: chunk.approved,
              id: chunk.approvalId,
              ...(chunk.reason !== undefined ? { reason: chunk.reason } : {}),
              ...(prevRequestReason !== undefined
                ? { requestReason: prevRequestReason }
                : {}),
            },
            input: existing.input,
            state: "approval-responded",
          };
        }
      );

      return {
        ...state,
        message: { ...state.message, parts: updated.parts },
      };
    }

    case "tool-output-available": {
      if (chunk.preliminary === true) {
        return state;
      }

      const updated = updateToolPart(
        parts,
        (part) => part.toolCallId === chunk.toolCallId,
        (existing) => {
          const approval = getCompletedApproval(existing);
          return {
            ...stripToolStateProps(existing),
            ...(approval !== undefined ? { approval } : {}),
            input: existing.input,
            output: chunk.output,
            state: "output-available",
          };
        }
      );

      return {
        ...state,
        message: { ...state.message, parts: updated.parts },
        status: "streaming",
      };
    }

    case "tool-output-error": {
      const updated = updateToolPart(
        parts,
        (part) => part.toolCallId === chunk.toolCallId,
        (existing) => {
          const approval = getCompletedApproval(existing);
          return {
            ...stripToolStateProps(existing),
            ...(approval !== undefined ? { approval } : {}),
            errorText: chunk.errorText,
            input: existing.input,
            state: "output-error",
          };
        }
      );

      return {
        ...state,
        message: { ...state.message, parts: updated.parts },
        status: "streaming",
      };
    }

    case "tool-output-denied": {
      const updated = updateToolPart(
        parts,
        (part) => part.toolCallId === chunk.toolCallId,
        (existing) => {
          const approval = getCompletedApproval(existing);
          return {
            ...stripToolStateProps(existing),
            ...(approval !== undefined ? { approval } : {}),
            input: existing.input,
            state: "output-denied",
          };
        }
      );

      return {
        ...state,
        message: { ...state.message, parts: updated.parts },
        status: "streaming",
      };
    }

    case "source-url": {
      return {
        ...state,
        message: {
          ...state.message,
          parts: [
            ...parts,
            {
              sourceId: chunk.sourceId,
              ...(chunk.title !== undefined ? { title: chunk.title } : {}),
              type: "source-url",
              url: chunk.url,
            },
          ],
        },
        status: "streaming",
      };
    }

    case "error": {
      return {
        ...state,
        error: chunk.errorText,
        message: {
          ...state.message,
          parts: settleInterruptedParts(
            parts,
            chunk.errorText || "Stream interrupted by error."
          ),
        },
        status: "error",
      };
    }

    case "abort": {
      return {
        ...state,
        error: chunk.reason ?? state.error,
        message: {
          ...state.message,
          parts: settleInterruptedParts(
            parts,
            chunk.reason ?? "Stream aborted."
          ),
        },
        status: state.status === "error" ? "error" : "ready",
      };
    }

    case "finish": {
      return {
        ...state,
        finishReason: chunk.finishReason ?? state.finishReason,
        message: {
          ...state.message,
          ...(chunk.messageMetadata !== undefined
            ? { metadata: chunk.messageMetadata }
            : {}),
          parts: settleOpenStreamParts(parts),
        },
        status: state.status === "error" ? "error" : "ready",
      };
    }

    default: {
      return state;
    }
  }
};
