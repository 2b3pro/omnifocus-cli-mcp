import type { ToolAnnotations } from "@modelcontextprotocol/sdk/types.js";

// Hints that let an MCP client tell a read from a write, and a routine write
// from a permanent delete. The spec defaults destructiveHint to true, so a
// write that is not a delete says so explicitly.
export const READ_ONLY: ToolAnnotations = { readOnlyHint: true, openWorldHint: false };
export const WRITE: ToolAnnotations = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };
export const DESTRUCTIVE: ToolAnnotations = { readOnlyHint: false, destructiveHint: true, openWorldHint: false };
