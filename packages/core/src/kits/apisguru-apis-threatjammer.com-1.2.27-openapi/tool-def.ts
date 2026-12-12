/**
 * One row of the MCP tool table: the tool name, the operation it binds and the
 * parameters it accepts.
 */
import type { ParamDef } from "./mcp-params";

/** Declarative definition of one MCP tool. */
export interface ToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly params: readonly ParamDef[];
}

/** Build one tool row. */
export function def(
  name: string,
  method: string,
  path: string,
  operationId: string,
  description: string,
  params: readonly ParamDef[] = []
): ToolDefinition {
  return { name, method, path, operationId, description, params };
}
