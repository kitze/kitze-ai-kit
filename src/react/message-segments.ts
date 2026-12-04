import {
  isReasoningUIPart,
  isSourceUrlUIPart,
  isStepStartUIPart,
  isTextUIPart,
  isToolUIPart,
} from "./types";
import type {
  AnyToolUIPart,
  MessagePart,
  ReasoningUIPart,
  SourceUrlUIPart,
} from "./types";

export type { MessagePart } from "./types";

export interface DividerSegment {
  key: string;
  kind: "divider";
}

export interface ReasoningSegment {
  /** The model already spoke after thinking, so the trace can collapse. */
  hasTextAfter: boolean;
  key: string;
  kind: "reasoning";
  part: ReasoningUIPart;
}

export interface SourcesSegment {
  key: string;
  kind: "sources";
  sources: SourceUrlUIPart[];
}

export interface TextSegment {
  key: string;
  kind: "text";
  text: string;
}

export interface ToolSegment {
  key: string;
  kind: "tool";
  part: AnyToolUIPart;
}

export type MessageSegment =
  | DividerSegment
  | ReasoningSegment
  | SourcesSegment
  | TextSegment
  | ToolSegment;

interface StepAccumulator {
  hasTool: boolean;
  segments: MessageSegment[];
}

const findLastTextIndex = (parts: readonly MessagePart[]): number => {
  let lastIndex = -1;

  for (const [index, part] of parts.entries()) {
    if (isTextUIPart(part)) {
      lastIndex = index;
    }
  }

  return lastIndex;
};

/**
 * Flattens a message's parts into interleaved render segments.
 *
 * Consecutive text parts merge into one block so streamed prose reads as a
 * single paragraph, and step boundaries only survive as dividers when a tool
 * call sits on one side of them — a plain single-step answer gets no rules.
 */
export const segmentMessageParts = (
  parts: readonly MessagePart[]
): MessageSegment[] => {
  const lastTextIndex = findLastTextIndex(parts);
  const sources: SourceUrlUIPart[] = [];
  const steps: StepAccumulator[] = [];
  let step: StepAccumulator = { hasTool: false, segments: [] };
  let openText: TextSegment | null = null;
  steps.push(step);

  for (const [index, part] of parts.entries()) {
    if (isStepStartUIPart(part)) {
      openText = null;
      step = { hasTool: false, segments: [] };
      steps.push(step);
      continue;
    }

    if (isTextUIPart(part)) {
      if (openText === null) {
        openText = { key: `text-${index}`, kind: "text", text: part.text };
        step.segments.push(openText);
      } else {
        openText.text += part.text;
      }
      continue;
    }

    openText = null;

    if (isSourceUrlUIPart(part)) {
      sources.push(part);
      continue;
    }

    if (isReasoningUIPart(part)) {
      step.segments.push({
        hasTextAfter: lastTextIndex > index,
        key: `reasoning-${index}`,
        kind: "reasoning",
        part,
      });
      continue;
    }

    if (isToolUIPart(part)) {
      step.hasTool = true;
      step.segments.push({ key: `tool-${index}`, kind: "tool", part });
    }
  }

  const segments: MessageSegment[] = [];
  let previousStepHadTool = false;
  let hasEmitted = false;

  for (const candidate of steps) {
    if (candidate.segments.length === 0) {
      continue;
    }

    if (hasEmitted && (previousStepHadTool || candidate.hasTool)) {
      segments.push({ key: `divider-${segments.length}`, kind: "divider" });
    }

    segments.push(...candidate.segments);
    previousStepHadTool = candidate.hasTool;
    hasEmitted = true;
  }

  if (sources.length > 0) {
    segments.push({ key: "sources", kind: "sources", sources });
  }

  return segments;
};

/** Alias of `segmentMessageParts`. */
export const groupParts = segmentMessageParts;

/** The plain-text rendering of a message, for copy-to-clipboard and previews. */
export const extractMessageText = (parts: readonly MessagePart[]): string =>
  parts.flatMap((part) => (isTextUIPart(part) ? [part.text] : [])).join("");
