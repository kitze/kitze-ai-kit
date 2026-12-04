/**
 * Framework-agnostic structural types compatible with Vercel AI SDK v5/v6/v7
 * `UIMessage` / `UIMessagePart` and `laravel-rust-ai-gateway` SSE chat streams.
 */

export type ChatStatus = "submitted" | "streaming" | "ready" | "error";

export interface TextUIPart {
  id?: string;
  state?: "streaming" | "done";
  text: string;
  type: "text";
}

export interface ReasoningUIPart {
  id?: string;
  state?: "streaming" | "done";
  text: string;
  type: "reasoning";
}

export interface SourceUrlUIPart {
  sourceId: string;
  title?: string;
  type: "source-url";
  url: string;
}

export interface SourceDocumentUIPart {
  filename?: string;
  mediaType: string;
  sourceId: string;
  title: string;
  type: "source-document";
}

export interface FileUIPart {
  filename?: string;
  mediaType: string;
  type: "file";
  url: string;
}

export interface StepStartUIPart {
  type: "step-start";
}

export interface ToolApprovalRequest {
  approved?: never;
  id: string;
  reason?: never;
  requestReason?: string;
}

export interface ToolApprovalResponse {
  approved: boolean;
  id: string;
  reason?: string;
  requestReason?: string;
}

export type ToolInvocationPayload =
  | {
      approval?: never;
      errorText?: never;
      input?: unknown;
      output?: never;
      state: "input-streaming";
    }
  | {
      approval?: never;
      errorText?: never;
      input?: unknown;
      output?: never;
      state: "input-available";
    }
  | {
      approval: ToolApprovalRequest;
      errorText?: never;
      input?: unknown;
      output?: never;
      state: "approval-requested";
    }
  | {
      approval: ToolApprovalResponse;
      errorText?: never;
      input?: unknown;
      output?: never;
      state: "approval-responded";
    }
  | {
      approval?: ToolApprovalResponse;
      errorText?: never;
      input?: unknown;
      output: unknown;
      state: "output-available";
    }
  | {
      approval?: ToolApprovalResponse;
      errorText: string;
      input?: unknown;
      output?: never;
      state: "output-error";
    }
  | {
      approval?: ToolApprovalResponse;
      errorText?: never;
      input?: unknown;
      output?: never;
      state: "output-denied";
    };

export type StaticToolUIPart = {
  title?: string;
  toolCallId: string;
  type: `tool-${string}`;
} & ToolInvocationPayload;

export type DynamicToolUIPart = {
  title?: string;
  toolCallId: string;
  toolName: string;
  type: "dynamic-tool";
} & ToolInvocationPayload;

/**
 * A tool invocation as it appears in a UI message, whether the tool was known
 * at build time (`tool-<name>`) or resolved at runtime (`dynamic-tool`).
 */
export type AnyToolUIPart = DynamicToolUIPart | StaticToolUIPart;

export interface OtherUIPart {
  [key: string]: unknown;
  type: string;
}

export type MessagePart =
  | AnyToolUIPart
  | FileUIPart
  | OtherUIPart
  | ReasoningUIPart
  | SourceDocumentUIPart
  | SourceUrlUIPart
  | StepStartUIPart
  | TextUIPart;

export interface ChatUIMessage {
  id: string;
  metadata?: unknown;
  parts: readonly MessagePart[];
  role: "system" | "user" | "assistant";
}

export const isTextUIPart = (part: MessagePart): part is TextUIPart =>
  part.type === "text" && typeof (part as TextUIPart).text === "string";

export const isReasoningUIPart = (
  part: MessagePart
): part is ReasoningUIPart =>
  part.type === "reasoning" &&
  typeof (part as ReasoningUIPart).text === "string";

export const isSourceUrlUIPart = (
  part: MessagePart
): part is SourceUrlUIPart =>
  part.type === "source-url" &&
  typeof (part as SourceUrlUIPart).url === "string";

export const isStepStartUIPart = (part: MessagePart): part is StepStartUIPart =>
  part.type === "step-start";

export const isStaticToolUIPart = (
  part: MessagePart
): part is StaticToolUIPart =>
  part.type.startsWith("tool-") && part.type.length > "tool-".length;

export const isDynamicToolUIPart = (
  part: MessagePart
): part is DynamicToolUIPart =>
  part.type === "dynamic-tool" &&
  typeof (part as DynamicToolUIPart).toolName === "string";

export const isToolUIPart = (part: MessagePart): part is AnyToolUIPart =>
  isStaticToolUIPart(part) || isDynamicToolUIPart(part);

export const getToolName = (part: AnyToolUIPart): string =>
  isDynamicToolUIPart(part) ? part.toolName : part.type.slice("tool-".length);
