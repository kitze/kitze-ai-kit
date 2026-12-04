import type { ReactNode } from "react";

import { cn } from "./cn";
import { ShieldQuestionIcon } from "./icons";
import { useToolApproval } from "./tool-approval-context";
import { summarizeToolInput, toolDisplayName } from "./tool-part-model";
import type { AnyToolUIPart } from "./tool-part-model";

export interface ApprovalPartProps {
  allowLabel?: ReactNode | undefined;
  approvalId: string;
  className?: string | undefined;
  denyLabel?: ReactNode | undefined;
  onApprove?: ((approvalId: string) => void) | undefined;
  onDeny?: ((approvalId: string) => void) | undefined;
  part: AnyToolUIPart;
}

/**
 * Approval prompt for a destructive or gated tool call. Uses the enclosing
 * `<ToolApprovalProvider>` context by default, or explicit `onApprove` /
 * `onDeny` callbacks when used standalone.
 */
export const ApprovalPart = ({
  allowLabel = "Allow",
  approvalId,
  className,
  denyLabel = "Deny",
  onApprove,
  onDeny,
  part,
}: ApprovalPartProps) => {
  const approval = useToolApproval();
  const summary = summarizeToolInput(part);
  const canAllow = onApprove !== undefined || approval !== null;
  const canDeny = onDeny !== undefined || approval !== null;

  const handleAllow = () => {
    if (onApprove) {
      onApprove(approvalId);
      return;
    }

    approval?.handleToolApproval(approvalId, true);
  };

  const handleDeny = () => {
    if (onDeny) {
      onDeny(approvalId);
      return;
    }

    approval?.handleToolApproval(approvalId, false);
  };

  return (
    <div
      className={cn(
        "border-border/50 flex flex-col gap-2.5 rounded-xl border bg-amber-500/5 p-3",
        className
      )}
      data-ai-kit-approval=""
    >
      <div className="flex items-start gap-2">
        <ShieldQuestionIcon className="mt-px size-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-foreground text-[13px] font-medium">
            Allow {toolDisplayName(part)}?
          </span>
          {summary === null ? null : (
            <span className="text-muted-foreground/80 truncate font-mono text-[12px]">
              {summary}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex h-7 items-center justify-center rounded-full px-3 text-[13px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-50"
          disabled={!canAllow}
          onClick={handleAllow}
          type="button"
        >
          {allowLabel}
        </button>
        <button
          className="text-muted-foreground hover:bg-muted hover:text-foreground inline-flex h-7 items-center justify-center rounded-full px-3 text-[13px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-50"
          disabled={!canDeny}
          onClick={handleDeny}
          type="button"
        >
          {denyLabel}
        </button>
      </div>
    </div>
  );
};
