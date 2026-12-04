import { useCallback, useEffect, useRef } from "react";
import type { RefObject } from "react";

/** How close to the bottom counts as "the user is following the stream". */
const DEFAULT_FOLLOW_THRESHOLD_PX = 200;

export interface UseConversationAutoScrollOptions {
  /** Distance from the bottom (px) treated as pinned. Defaults to `200`. */
  followThresholdPx?: number | undefined;
}

export interface UseConversationAutoScrollResult {
  contentRef: RefObject<HTMLDivElement | null>;
  conversationRef: RefObject<HTMLDivElement | null>;
  handleScroll: () => void;
  scrollToBottom: () => void;
}

/**
 * Keeps a conversation container pinned to the newest content while the user
 * sits near the bottom, and stops the moment they scroll up to read.
 *
 * The content element is watched with a `ResizeObserver` rather than only on
 * render, because tool cards and reasoning traces expand inside child
 * components — those growths never re-render the parent conversation.
 */
export const useConversationAutoScroll = (
  options?: UseConversationAutoScrollOptions
): UseConversationAutoScrollResult => {
  const followThresholdPx =
    options?.followThresholdPx ?? DEFAULT_FOLLOW_THRESHOLD_PX;
  const conversationRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const isFollowingRef = useRef(true);

  const followBottom = useCallback(() => {
    const container = conversationRef.current;

    if (container === null || !isFollowingRef.current) {
      return;
    }

    container.scrollTop = container.scrollHeight;
  }, []);

  const scrollToBottom = useCallback(() => {
    isFollowingRef.current = true;
    const container = conversationRef.current;

    if (container !== null) {
      container.scrollTop = container.scrollHeight;
    }
  }, []);

  const handleScroll = useCallback(() => {
    const container = conversationRef.current;

    if (container === null) {
      return;
    }

    isFollowingRef.current =
      container.scrollHeight - container.scrollTop - container.clientHeight <
      followThresholdPx;
  }, [followThresholdPx]);

  useEffect(followBottom);

  useEffect(() => {
    if (typeof ResizeObserver === "undefined") {
      return;
    }

    const content = contentRef.current;
    const observer = new ResizeObserver(followBottom);

    if (content !== null) {
      observer.observe(content);
    }

    return () => {
      observer.disconnect();
    };
  }, [followBottom]);

  return { contentRef, conversationRef, handleScroll, scrollToBottom };
};
