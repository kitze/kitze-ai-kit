import { toolDisplayName } from "./tool-part-model";
import { isReasoningUIPart, isTextUIPart, isToolUIPart } from "./types";
import type { ChatStatus, ChatUIMessage, MessagePart } from "./types";

export interface ChatActivity {
  /** `busy`: the agent is working. `waiting`: it is blocked on the user. */
  kind: "busy" | "waiting";
  label: string;
}

/** Alias of `ChatActivity`. */
export type AgentActivity = ChatActivity;

const WAITING_FOR_APPROVAL: ChatActivity = {
  kind: "waiting",
  label: "Waiting for your approval",
};

const THINKING: ChatActivity = { kind: "busy", label: "Thinking…" };

const describePartActivity = (part: MessagePart): ChatActivity | null => {
  if (isTextUIPart(part)) {
    return part.state === "streaming"
      ? { kind: "busy", label: "Writing…" }
      : null;
  }

  if (isReasoningUIPart(part)) {
    return part.state === "streaming" ? THINKING : null;
  }

  if (!isToolUIPart(part)) {
    return null;
  }

  if (part.state === "approval-requested") {
    return WAITING_FOR_APPROVAL;
  }

  if (part.state === "input-streaming" || part.state === "input-available") {
    return { kind: "busy", label: `Running ${toolDisplayName(part)}…` };
  }

  return null;
};

const hasPendingApproval = (message: ChatUIMessage | undefined): boolean =>
  message?.role === "assistant" &&
  message.parts.some(
    (part) => isToolUIPart(part) && part.state === "approval-requested"
  );

/**
 * The one-line status shown under the conversation while the agent works.
 *
 * Derived from the newest part still in flight rather than from the request
 * status alone, so a multi-step run reads as "Running List todos…" instead of
 * a generic spinner. An approval request ends the stream (status goes back to
 * `ready`), so it is checked before settled states — the agent is paused on
 * the user, not finished.
 */
export const describeChatActivity = (
  status: ChatStatus,
  lastMessage: ChatUIMessage | undefined
): ChatActivity | null => {
  if (hasPendingApproval(lastMessage)) {
    return WAITING_FOR_APPROVAL;
  }

  if (status === "ready" || status === "error") {
    return null;
  }

  if (lastMessage === undefined || lastMessage.role !== "assistant") {
    return THINKING;
  }

  for (let index = lastMessage.parts.length - 1; index >= 0; index -= 1) {
    const part = lastMessage.parts[index];

    if (part === undefined) {
      continue;
    }

    const activity = describePartActivity(part);

    if (activity !== null) {
      return activity;
    }
  }

  return THINKING;
};

/** Alias of `describeChatActivity`. */
export const describeAgentActivity = describeChatActivity;
