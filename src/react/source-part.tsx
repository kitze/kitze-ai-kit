import type { ReactNode } from "react";

import { cn } from "./cn";
import { ExternalLinkIcon } from "./icons";
import type { SourceUrlUIPart } from "./types";

export interface SourcePartProps {
  className?: string | undefined;
  linkClassName?: string | undefined;
  renderLink?:
    | ((source: SourceUrlUIPart, defaultLabel: string) => ReactNode)
    | undefined;
  sources: readonly SourceUrlUIPart[];
}

const hostnameOf = (url: string): string => {
  try {
    return new URL(url).hostname.replace(/^www\./u, "");
  } catch {
    return url;
  }
};

const isSafeHttpUrl = (url: string): boolean => {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

export const SourcePart = ({
  className,
  linkClassName,
  renderLink,
  sources,
}: SourcePartProps) => (
  <div
    className={cn("flex flex-wrap items-center gap-1.5", className)}
    data-ai-kit-sources=""
  >
    {sources.map((source) => {
      const label = source.title ?? hostnameOf(source.url);

      if (renderLink) {
        return <span key={source.sourceId}>{renderLink(source, label)}</span>;
      }

      if (!isSafeHttpUrl(source.url)) {
        return (
          <span
            className={cn(
              "border-border/50 text-muted-foreground/80 flex max-w-[16rem] items-center gap-1 rounded-full border px-2 py-0.5 text-[12px]",
              linkClassName
            )}
            key={source.sourceId}
          >
            <span className="truncate">{label}</span>
          </span>
        );
      }

      return (
        <a
          className={cn(
            "border-border/50 text-muted-foreground/80 hover:text-foreground hover:border-border flex max-w-[16rem] items-center gap-1 rounded-full border px-2 py-0.5 text-[12px] transition-colors",
            linkClassName
          )}
          href={source.url}
          key={source.sourceId}
          rel="noopener noreferrer"
          target="_blank"
        >
          <ExternalLinkIcon className="size-3 shrink-0" />
          <span className="truncate">{label}</span>
        </a>
      );
    })}
  </div>
);
