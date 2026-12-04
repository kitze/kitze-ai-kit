import { describe, expect, it } from "vitest";

import {
  formatToolName,
  getToolAnnotations,
  isDestructiveTool,
  isReadOnlyTool,
} from "./tool-annotations";

describe("toolAnnotations helpers", () => {
  it("classifies read-only tools starting with get or list", () => {
    expect(getToolAnnotations("list_todos")).toEqual({
      destructiveHint: false,
      openWorldHint: false,
      readOnlyHint: true,
    });
    expect(isReadOnlyTool("get_user_profile")).toBe(true);
    expect(isReadOnlyTool("LIST_PROJECTS")).toBe(true);
    expect(isReadOnlyTool("create_todo")).toBe(false);
  });

  it("classifies destructive tools containing delete, remove, clear, or reset", () => {
    for (const name of [
      "delete_todo",
      "remove_member",
      "clear_cache",
      "reset_password",
      "BULK_DELETE_ITEMS",
    ]) {
      expect(isDestructiveTool(name)).toBe(true);
      expect(getToolAnnotations(name).destructiveHint).toBe(true);
    }

    expect(isDestructiveTool("create_todo")).toBe(false);
    expect(isDestructiveTool("update_settings")).toBe(false);
  });

  it("formats tool names across underscores, hyphens, and dots", () => {
    expect(formatToolName("list_todos")).toBe("List todos");
    expect(formatToolName("get-user-preferences")).toBe("Get user preferences");
    expect(formatToolName("db.delete_record")).toBe("Db delete record");
    expect(formatToolName("___")).toBe("___");
    expect(formatToolName("")).toBe("");
  });
});
