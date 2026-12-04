import { createContext, useContext, useMemo } from "react";
import type { ReactNode } from "react";

export type ToolApprovalHandler = (
  approvalId: string,
  approved: boolean
) => void;

export interface ToolApprovalContextValue {
  handleToolApproval: ToolApprovalHandler;
}

/**
 * `null` means no active chat is driving these parts (for example, a persisted
 * transcript rendered outside `useChat`), in which case approval buttons render
 * disabled rather than silently doing nothing.
 */
const ToolApprovalContext = createContext<ToolApprovalContextValue | null>(
  null
);

export const useToolApproval = (): ToolApprovalContextValue | null =>
  useContext(ToolApprovalContext);

export interface ToolApprovalProviderProps {
  children: ReactNode;
  handleToolApproval: ToolApprovalHandler;
}

export const ToolApprovalProvider = ({
  children,
  handleToolApproval,
}: ToolApprovalProviderProps) => {
  const value = useMemo(() => ({ handleToolApproval }), [handleToolApproval]);

  return (
    <ToolApprovalContext.Provider value={value}>
      {children}
    </ToolApprovalContext.Provider>
  );
};
