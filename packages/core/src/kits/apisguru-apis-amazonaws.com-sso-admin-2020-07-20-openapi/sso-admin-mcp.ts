/**
 * MCP tool plumbing shared by the IAM Identity Center (SSO Admin) server.
 *
 * One tool is one short spec row: the operation id, a description and the Zod
 * input schema. The path, the method and the dispatch come from the transport
 * kit, and the hostile-input guard lives here so no tool repeats it.
 */
import type { z } from "zod";
import { assertSafePayload, endpointPath } from "./sso-admin";

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<unknown>;
}

/** Declarative description of one tool, before the handler is built. */
export interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Method and path shared by every operation of a target-multiplexed service. */
export interface ToolRoute {
  readonly method: string;
  readonly path: string;
}

/** Route of one operation: a JSON POST selected by its `X-Amz-Target` header. */
export function toolRoute(operationId: string): ToolRoute {
  return { method: "POST", path: endpointPath(operationId) };
}

/**
 * Refuses hostile raw input before Zod sees it: prototype-polluting keys,
 * deeply nested objects and oversized strings all throw.
 *
 * @throws Error when the input is unsafe.
 */
export function assertSafeToolInput(input: unknown): void {
  if (input === null || typeof input !== "object") {
    return;
  }
  assertSafePayload(input);
}
