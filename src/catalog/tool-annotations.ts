/**
 * Behavioral hints derived from an agent/MCP tool name (`list_todos`,
 * `delete_todo`). Keeping this classification in one place ensures MCP tool
 * annotations, scope checks, and UI approval/result affordances always agree.
 */
export interface ToolAnnotations {
  destructiveHint: boolean;
  openWorldHint: false;
  readOnlyHint: boolean;
}

const DESTRUCTIVE_TOOL_NAME = /(?:delete|remove|clear|reset)/iu;
const READ_ONLY_TOOL_NAME = /^(?:get|list)/iu;
const TOOL_NAME_WORD_SEPARATOR = /[_\-.]+/u;

export const getToolAnnotations = (toolName: string): ToolAnnotations => ({
  destructiveHint: DESTRUCTIVE_TOOL_NAME.test(toolName),
  openWorldHint: false,
  readOnlyHint: READ_ONLY_TOOL_NAME.test(toolName),
});

export const isReadOnlyTool = (toolName: string): boolean =>
  getToolAnnotations(toolName).readOnlyHint;

export const isDestructiveTool = (toolName: string): boolean =>
  getToolAnnotations(toolName).destructiveHint;

/** Human-readable label for a tool name: `list_todos` -> `List todos`. */
export const formatToolName = (toolName: string): string => {
  const words = toolName
    .split(TOOL_NAME_WORD_SEPARATOR)
    .filter((word) => word.length > 0)
    .join(" ");

  if (words.length === 0) {
    return toolName;
  }

  return words.charAt(0).toUpperCase() + words.slice(1);
};
