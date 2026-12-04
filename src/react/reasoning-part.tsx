import { useState } from "react";
import type { ReactNode } from "react";

import { cn } from "./cn";
import { ChevronRightIcon } from "./icons";
import type { ReasoningUIPart } from "./types";

export interface ReasoningPartProps {
  className?: string | undefined;
  completedLabel?: ReactNode | undefined;
  contentClassName?: string | undefined;
  /** Once the answer has started, the trace is history and folds away. */
  hasTextAfter?: boolean | undefined;
  part: ReasoningUIPart;
  streamingLabel?: ReactNode | undefined;
  triggerClassName?: string | undefined;
}

export const ReasoningPart = ({
  className,
  completedLabel = "Thought for a moment",
  contentClassName,
  hasTextAfter = false,
  part,
  streamingLabel = "Thinking…",
  triggerClassName,
}: ReasoningPartProps) => {
  // `null` means untouched by the user, so the trace stays open while streaming
  // before the answer begins and folds away automatically once prose arrives.
  const [userOpen, setUserOpen] = useState<boolean | null>(null);
  const isStreaming = part.state === "streaming";
  const isExpanded = userOpen ?? (isStreaming && !hasTextAfter);
  const text = part.text.trim();

  const handleToggle = () => {
    setUserOpen(!isExpanded);
  };

  return (
    <div
      className={cn("flex flex-col gap-1.5", className)}
      data-ai-kit-reasoning=""
      data-state={isStreaming ? "streaming" : "done"}
    >
      <button
        aria-expanded={isExpanded}
        className={cn(
          "text-muted-foreground/70 hover:text-muted-foreground flex w-fit items-center gap-1 text-[13px] transition-colors",
          triggerClassName
        )}
        onClick={handleToggle}
        type="button"
      >
        <ChevronRightIcon
          className={cn(
            "size-3.5 transition-transform duration-150",
            isExpanded && "rotate-90"
          )}
        />
        <span className={cn(isStreaming && "animate-pulse")}>
          {isStreaming ? streamingLabel : completedLabel}
        </span>
      </button>

      {isExpanded && text.length > 0 ? (
        <div
          className={cn(
            "border-border/50 text-muted-foreground/80 ml-[7px] border-l pl-3.5 text-[13px] leading-[1.6] whitespace-pre-wrap",
            contentClassName
          )}
        >
          {text}
        </div>
      ) : null}
    </div>
  );
};
