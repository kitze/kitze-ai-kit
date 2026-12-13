import { useMemo, useState } from "react";
import type { ReactNode } from "react";

import { ApprovalPart } from "./approval-part";
import { cn } from "./cn";
import {
  BanIcon,
  CheckIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  LoaderIcon,
  ShieldQuestionIcon,
  WrenchIcon,
} from "./icons";
import { JsonPreview } from "./json-preview";
import { buildToolPartModel, toolOutputJson } from "./tool-part-model";
import type { AnyToolUIPart, ToolStateTone } from "./tool-part-model";

export interface ToolPartProps {
  className?: string | undefined;
  defaultOpen?: boolean | undefined;
  part: AnyToolUIPart;
  renderApproval?:
    | ((props: { approvalId: string; part: AnyToolUIPart }) => ReactNode)
    | undefined;
  renderJson?:
    | ((props: { label: string; value: string }) => ReactNode)
    | undefined;
}

const TONE_CLASS_NAMES: Record<ToolStateTone, string> = {
  danger: "text-destructive",
  muted: "text-muted-foreground/70",
  positive: "text-emerald-600 dark:text-emerald-400",
  warning: "text-amber-600 dark:text-amber-400",
};

interface StateIconProps {
  isBusy: boolean;
  tone: ToolStateTone;
}

const StateIcon = ({ isBusy, tone }: StateIconProps) => {
  if (isBusy) {
    return <LoaderIcon className="size-3 animate-spin" />;
  }

  if (tone === "positive") {
    return <CheckIcon className="size-3" />;
  }

  if (tone === "warning") {
    return <ShieldQuestionIcon className="size-3" />;
  }

  if (tone === "danger") {
    return <BanIcon className="size-3" />;
  }

  return null;
};

export const ToolPart = ({
  className,
  defaultOpen,
  part,
  renderApproval,
  renderJson,
}: ToolPartProps) => {
  // `null` means the user has not touched this card, so it keeps following the
  // tool's own state: open while the call runs or fails, closed once it settles.
  const [isOpen, setIsOpen] = useState<boolean | null>(defaultOpen ?? null);
  const model = useMemo(
    () => buildToolPartModel(part, { includeOutputJson: false }),
    [part]
  );
  const isExpanded = isOpen ?? model.shouldOpenBody;
  const outputJson = useMemo(
    () => (isExpanded ? toolOutputJson(part) : null),
    [isExpanded, part]
  );
  const resultToggleLabel = model.getResultToggleLabel(isExpanded);

  const handleToggle = () => {
    setIsOpen(!isExpanded);
  };

  return (
    <div
      className={cn(
        "border-border/50 bg-muted/20 flex flex-col gap-2 rounded-xl border px-3 py-2",
        className
      )}
      data-ai-kit-tool=""
      data-state={part.state}
      data-tool-name={model.toolName}
    >
      <button
        aria-expanded={isExpanded}
        className="group flex w-full min-w-0 items-center gap-2 text-left"
        onClick={handleToggle}
        type="button"
      >
        <WrenchIcon className="text-muted-foreground/60 size-3.5 shrink-0" />
        <span className="text-foreground/90 truncate text-[13px] font-medium">
          {model.displayName}
        </span>

        <span
          className={cn(
            "flex shrink-0 items-center gap-1 text-[12px]",
            TONE_CLASS_NAMES[model.state.tone]
          )}
        >
          <StateIcon isBusy={model.state.isBusy} tone={model.state.tone} />
          {model.state.label}
        </span>

        <span className="flex flex-1 items-center justify-end gap-1">
          {resultToggleLabel === null ? null : (
            <span className="text-muted-foreground/60 group-hover:text-muted-foreground text-[12px] transition-colors">
              {resultToggleLabel}
            </span>
          )}
          <ChevronRightIcon
            className={cn(
              "text-muted-foreground/40 size-3.5 shrink-0 transition-transform duration-150",
              isExpanded && "rotate-90"
            )}
          />
        </span>
      </button>

      {model.approvalId === null ? null : renderApproval ? (
        renderApproval({ approvalId: model.approvalId, part })
      ) : (
        <ApprovalPart approvalId={model.approvalId} part={part} />
      )}

      {isExpanded ? (
        <div className="flex flex-col gap-2">
          {model.errorText === null ? null : (
            <div
              className="text-destructive flex items-start gap-1.5 text-[12px] leading-[1.5]"
              role="alert"
            >
              <CircleAlertIcon className="mt-px size-3.5 shrink-0" />
              {model.errorText}
            </div>
          )}
          {model.inputJson === null ? null : renderJson ? (
            renderJson({ label: "Input", value: model.inputJson })
          ) : (
            <JsonPreview label="Input" value={model.inputJson} />
          )}
          {outputJson === null ? null : renderJson ? (
            renderJson({ label: "Output", value: outputJson })
          ) : (
            <JsonPreview label="Output" value={outputJson} />
          )}
        </div>
      ) : null}
    </div>
  );
};
