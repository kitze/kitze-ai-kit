import { useEffect, useRef, useState } from "react";

import { cn } from "./cn";
import { CheckIcon, CopyIcon } from "./icons";

export interface JsonPreviewProps {
  className?: string | undefined;
  codeClassName?: string | undefined;
  copiedLabel?: string | undefined;
  copyLabel?: string | undefined;
  label: string;
  onCopy?: ((value: string) => void | Promise<void>) | undefined;
  value: string;
}

const COPIED_RESET_MS = 1500;

export const JsonPreview = ({
  className,
  codeClassName,
  copiedLabel = "Copied",
  copyLabel = "Copy",
  label,
  onCopy,
  value,
}: JsonPreviewProps) => {
  const [hasCopied, setHasCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyGenRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    copyGenRef.current += 1;
    setHasCopied(false);
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, [value]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      copyGenRef.current += 1;
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const copyValue = async () => {
    const gen = ++copyGenRef.current;
    try {
      if (onCopy) {
        await onCopy(value);
      } else if (
        typeof navigator !== "undefined" &&
        navigator.clipboard !== undefined
      ) {
        await navigator.clipboard.writeText(value);
      } else {
        if (mountedRef.current && copyGenRef.current === gen) {
          setHasCopied(false);
        }
        return;
      }

      if (!mountedRef.current || copyGenRef.current !== gen) {
        return;
      }

      setHasCopied(true);
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        if (mountedRef.current && copyGenRef.current === gen) {
          setHasCopied(false);
        }
        timerRef.current = null;
      }, COPIED_RESET_MS);
    } catch {
      if (mountedRef.current && copyGenRef.current === gen) {
        setHasCopied(false);
      }
    }
  };

  const handleCopy = () => {
    void copyValue();
  };

  return (
    <div
      className={cn("flex min-w-0 flex-col gap-1", className)}
      data-ai-kit-json-preview=""
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-muted-foreground/70 text-[11px] font-medium tracking-wide uppercase">
          {label}
        </span>
        <button
          aria-label={`Copy ${label}`}
          className="text-muted-foreground/60 hover:text-foreground flex items-center gap-1 rounded-md px-1 py-0.5 text-[11px] transition-colors"
          onClick={handleCopy}
          type="button"
        >
          {hasCopied ? (
            <CheckIcon className="size-3" />
          ) : (
            <CopyIcon className="size-3" />
          )}
          {hasCopied ? copiedLabel : copyLabel}
        </button>
      </div>

      <pre
        className={cn(
          "bg-muted/40 text-muted-foreground max-h-56 overflow-auto rounded-lg px-3 py-2 font-mono text-[12px] leading-[1.5]",
          codeClassName
        )}
      >
        {value}
      </pre>
    </div>
  );
};
