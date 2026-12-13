import {
  formatToolName,
  isDestructiveTool,
  isReadOnlyTool,
} from "../catalog/tool-annotations";
import { getToolName } from "./types";
import type { AnyToolUIPart } from "./types";

export type { AnyToolUIPart } from "./types";
export { formatToolName } from "../catalog/tool-annotations";

export type ToolStateTone = "danger" | "muted" | "positive" | "warning";

export interface ToolStateDescription {
  /** The tool is mid-flight, so the card should show a spinner and stay open. */
  isBusy: boolean;
  label: string;
  tone: ToolStateTone;
}

export interface ToolPartModel {
  approvalId: string | null;
  displayName: string;
  errorText: string | null;
  getResultToggleLabel: (isOpen: boolean) => string | null;
  inputJson: string | null;
  inputSummary: string | null;
  isDestructive: boolean;
  isReadOnly: boolean;
  outputJson: string | null;
  shouldOpenBody: boolean;
  state: ToolStateDescription;
  toolCallId: string;
  toolName: string;
}

const JSON_WHITESPACE = /\s+/gu;
const MAX_INPUT_SUMMARY_LENGTH = 120;

const safeStringify = (value: unknown): string => {
  try {
    const serialized = JSON.stringify(value, null, 2);
    if (serialized !== undefined) {
      return serialized;
    }
  } catch {
    // Fall through to string conversion.
  }

  try {
    return String(value);
  } catch {
    return "[Unserializable value]";
  }
};

export const toolDisplayName = (part: AnyToolUIPart): string =>
  formatToolName(getToolName(part));

export const describeToolState = (
  part: AnyToolUIPart
): ToolStateDescription => {
  switch (part.state) {
    case "input-streaming": {
      return { isBusy: true, label: "Preparing…", tone: "muted" };
    }
    case "input-available": {
      return { isBusy: true, label: "Running…", tone: "muted" };
    }
    case "approval-requested": {
      return { isBusy: false, label: "Needs approval", tone: "warning" };
    }
    case "approval-responded": {
      // An allowed call resumes immediately, so the card keeps its spinner.
      return part.approval.approved
        ? { isBusy: true, label: "Approved", tone: "positive" }
        : { isBusy: false, label: "Denied", tone: "danger" };
    }
    case "output-available": {
      return { isBusy: false, label: "Done", tone: "positive" };
    }
    case "output-denied": {
      return { isBusy: false, label: "Denied", tone: "danger" };
    }
    // `output-error` today; any state a future SDK adds is surfaced as a
    // failure rather than quietly rendered as a success.
    default: {
      return { isBusy: false, label: "Failed", tone: "danger" };
    }
  }
};

/**
 * The single boundary where unknown-typed tool payloads become strings.
 * Everything downstream renders text so no other module has to widen its types
 * to inspect tool payloads.
 */
export const toolInputJson = (part: AnyToolUIPart): string | null => {
  if (part.input === undefined) {
    return null;
  }

  return safeStringify(part.input);
};

export const toolOutputJson = (part: AnyToolUIPart): string | null => {
  if (part.state !== "output-available" || part.output === undefined) {
    return null;
  }

  return safeStringify(part.output);
};

export const toolErrorText = (part: AnyToolUIPart): string | null =>
  part.state === "output-error" ? part.errorText : null;

const summarizeSerializedJson = (json: string | null): string | null => {
  if (json === null) {
    return null;
  }

  const collapsed = json.replaceAll(JSON_WHITESPACE, " ").trim();

  if (collapsed.length <= MAX_INPUT_SUMMARY_LENGTH) {
    return collapsed;
  }

  return `${collapsed.slice(0, MAX_INPUT_SUMMARY_LENGTH)}…`;
};

/** One-line rendering of the arguments, for approval prompts and card headers. */
export const summarizeToolInput = (part: AnyToolUIPart): string | null =>
  summarizeSerializedJson(toolInputJson(part));

/** Open the body unprompted only while the call still needs the user's eyes. */
export const shouldOpenToolBody = (part: AnyToolUIPart): boolean =>
  part.state === "input-streaming" ||
  part.state === "input-available" ||
  part.state === "approval-requested" ||
  part.state === "output-error";

/**
 * Mutations advertise their result so the user can audit what changed;
 * `get_*`/`list_*` calls stay a silent one-liner once they succeed.
 */
export const toolResultToggleLabel = (
  part: AnyToolUIPart,
  isOpen: boolean
): string | null => {
  if (part.state !== "output-available" || isReadOnlyTool(getToolName(part))) {
    return null;
  }

  return isOpen ? "Hide result" : "View result";
};

export interface BuildToolPartModelOptions {
  /** Whether to serialize `part.output` immediately. Defaults to `true`. */
  includeOutputJson?: boolean | undefined;
}

/**
 * Builds the complete view-model for a tool UI part so both `<ToolPart />` and
 * custom renderers share a single source of truth.
 */
export const buildToolPartModel = (
  part: AnyToolUIPart,
  options?: BuildToolPartModelOptions
): ToolPartModel => {
  const toolName = getToolName(part);
  const inputJson = toolInputJson(part);
  const includeOutputJson = options?.includeOutputJson ?? true;

  return {
    approvalId: part.state === "approval-requested" ? part.approval.id : null,
    displayName: formatToolName(toolName),
    errorText: toolErrorText(part),
    getResultToggleLabel: (isOpen: boolean) =>
      toolResultToggleLabel(part, isOpen),
    inputJson,
    inputSummary: summarizeSerializedJson(inputJson),
    isDestructive: isDestructiveTool(toolName),
    isReadOnly: isReadOnlyTool(toolName),
    outputJson: includeOutputJson ? toolOutputJson(part) : null,
    shouldOpenBody: shouldOpenToolBody(part),
    state: describeToolState(part),
    toolCallId: part.toolCallId,
    toolName,
  };
};
