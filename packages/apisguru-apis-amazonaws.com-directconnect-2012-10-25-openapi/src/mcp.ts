/**
 * Semantic MCP server for AWS Direct Connect (2012-10-25).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Both the tool list and the schemas are derived from the operation table.
 */
import { z } from "zod";
import { operationInputSchema } from "@factory/core/kits/apisguru-apis-amazonaws.com-directconnect-2012-10-25-openapi/mcp-schema";
import { bodyParams } from "@factory/core/kits/apisguru-apis-amazonaws.com-directconnect-2012-10-25-openapi/table";
import { assertBoundedInput, sanitizePayload } from "@factory/core/kits/apisguru-apis-amazonaws.com-directconnect-2012-10-25-openapi/guard";
import {
  DirectConnectClient,
  SERVICE_TARGET_PREFIX,
  type JsonObject,
} from "./client";
import { FIELD_SCHEMAS } from "./schemas";
import { methodName, OPERATIONS } from "./table";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: DirectConnectClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: DirectConnectClient) => Promise<unknown>;
}

let sharedClient: DirectConnectClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): DirectConnectClient {
  if (sharedClient === null) {
    sharedClient = new DirectConnectClient();
  }
  return sharedClient;
}

/** Path of one operation, including its `X-Amz-Target` selector. */
function targetPath(name: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${name}`;
}

/** Human readable summary of one operation's input. */
function describeOperation(operationId: string, fields: readonly string[]): string {
  if (fields.length === 0) {
    return `Calls the Direct Connect ${operationId} operation; it takes no input parameters.`;
  }
  return `Calls the Direct Connect ${operationId} operation with ${fields.join(", ")}.`;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPERATIONS.map((operation) => {
  const { operationId, fields } = operation;
  const inputSchema = operationInputSchema(
    fields,
    FIELD_SCHEMAS,
    describeOperation(
      operationId,
      fields.map((field) => field.name)
    )
  );
  return {
    name: operationId,
    description: describeOperation(
      operationId,
      fields.map((field) => field.name)
    ),
    method: "POST",
    path: targetPath(operationId),
    inputSchema,
    handler: (input: unknown, client?: DirectConnectClient): Promise<unknown> => {
      assertBoundedInput(input);
      const parsed = inputSchema.parse(input) as Record<string, unknown>;
      const active = client ?? getSharedClient();
      const body = bodyParams(fields, sanitizePayload(parsed));
      return active.call(operationId, body);
    },
  };
});

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: DirectConnectClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** Method name the tool dispatches through, exposed for inspection. */
export function toolMethod(tool: McpTool): string {
  return methodName(tool.name);
}
