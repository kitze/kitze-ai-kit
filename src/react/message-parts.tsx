import type { ReactNode } from "react";

import { cn } from "./cn";
import { segmentMessageParts } from "./message-segments";
import type {
  DividerSegment,
  MessagePart,
  MessageSegment,
  ReasoningSegment,
  SourcesSegment,
  TextSegment,
  ToolSegment,
} from "./message-segments";
import { ReasoningPart } from "./reasoning-part";
import { SourcePart } from "./source-part";
import { ToolPart } from "./tool-part";

export interface MessagePartsRenderers {
  renderDivider?: ((segment: DividerSegment) => ReactNode) | undefined;
  renderReasoning?: ((segment: ReasoningSegment) => ReactNode) | undefined;
  renderSources?: ((segment: SourcesSegment) => ReactNode) | undefined;
  renderText?: ((text: string, segment: TextSegment) => ReactNode) | undefined;
  renderTool?: ((segment: ToolSegment) => ReactNode) | undefined;
}

export interface MessagePartsProps extends MessagePartsRenderers {
  className?: string | undefined;
  dividerClassName?: string | undefined;
  parts: readonly MessagePart[];
  textClassName?: string | undefined;
}

interface SegmentProps extends MessagePartsRenderers {
  dividerClassName?: string | undefined;
  segment: MessageSegment;
  textClassName?: string | undefined;
}

const Segment = ({
  dividerClassName,
  renderDivider,
  renderReasoning,
  renderSources,
  renderText,
  renderTool,
  segment,
  textClassName,
}: SegmentProps) => {
  if (segment.kind === "text") {
    if (renderText) {
      return <>{renderText(segment.text, segment)}</>;
    }

    return (
      <div
        className={cn(
          "text-foreground text-[15px] leading-[1.65] whitespace-pre-wrap",
          "[&_code]:bg-muted [&_code]:rounded-md [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[13px]",
          textClassName
        )}
        data-ai-kit-text=""
      >
        {segment.text}
      </div>
    );
  }

  if (segment.kind === "reasoning") {
    if (renderReasoning) {
      return <>{renderReasoning(segment)}</>;
    }

    return (
      <ReasoningPart hasTextAfter={segment.hasTextAfter} part={segment.part} />
    );
  }

  if (segment.kind === "tool") {
    if (renderTool) {
      return <>{renderTool(segment)}</>;
    }

    return <ToolPart part={segment.part} />;
  }

  if (segment.kind === "sources") {
    if (renderSources) {
      return <>{renderSources(segment)}</>;
    }

    return <SourcePart sources={segment.sources} />;
  }

  if (renderDivider) {
    return <>{renderDivider(segment)}</>;
  }

  return (
    <div
      className={cn("bg-border/50 h-px w-full", dividerClassName)}
      data-ai-kit-divider=""
      role="separator"
    />
  );
};

/**
 * Renders an assistant message part by part, in the order the agent produced
 * them, so reasoning, tool calls, dividers, sources, and prose stay interleaved
 * as they happened.
 */
export const MessageParts = ({
  className,
  dividerClassName,
  parts,
  renderDivider,
  renderReasoning,
  renderSources,
  renderText,
  renderTool,
  textClassName,
}: MessagePartsProps) => {
  const segments = segmentMessageParts(parts);

  return (
    <div
      className={cn("flex flex-col gap-3", className)}
      data-ai-kit-message-parts=""
    >
      {segments.map((segment) => (
        <Segment
          dividerClassName={dividerClassName}
          key={segment.key}
          renderDivider={renderDivider}
          renderReasoning={renderReasoning}
          renderSources={renderSources}
          renderText={renderText}
          renderTool={renderTool}
          segment={segment}
          textClassName={textClassName}
        />
      ))}
    </div>
  );
};
