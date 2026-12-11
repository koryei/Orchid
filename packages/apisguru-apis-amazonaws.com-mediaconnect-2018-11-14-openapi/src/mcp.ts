/**
 * Semantic MCP server for the AWS Elemental MediaConnect API (2018-11-14).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool. Tools, their
 * strict Zod input schemas and their handlers are all derived from the same
 * compact operation table that drives the SDK, so parity is structural.
 */
import { z } from "zod";
import { MediaConnectClient, SDK_ENDPOINTS, type JsonObject } from "./client";

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: MediaConnectClient) => Promise<unknown>;
}

let sharedClient: MediaConnectClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): MediaConnectClient {
  if (sharedClient === null) {
    sharedClient = new MediaConnectClient();
  }
  return sharedClient;
}

const optionalQuery: Record<string, z.ZodTypeAny> = {
  maxResults: z.number().int().min(1).max(1000),
  nextToken: z.string(),
  MaxResults: z.string(),
  NextToken: z.string(),
  filterArn: z.string().min(1),
  force: z.boolean(),
  tagKeys: z.array(z.string().min(1)),
};

const enumField: Record<string, z.ZodTypeAny> = {
  desiredState: z.enum(["ACTIVE", "STANDBY", "DELETED"]),
  bridgePlacement: z.enum(["AVAILABLE", "LOCKED"]),
};

const HAS_BODY = new Set(["POST", "PUT", "PATCH"]);

/** Builds a strict Zod schema from an operation row's path and query keys. */
function schemaFor(method: string, path: string): z.ZodTypeAny {
  const names = [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of names) {
    shape[name] = z.string().min(1).max(2048).describe(`Path parameter ${name}.`);
  }
  for (const [key, schema] of Object.entries({ ...optionalQuery, ...enumField })) {
    shape[key] = schema.optional().describe(`Optional field ${key}.`);
  }
  const base = z.object(shape).passthrough();
  if (!HAS_BODY.has(method)) {
    return base;
  }
  return base.refine(
    (value) => {
      const extra = Object.keys(value).filter(
        (key) => !names.includes(key) && !(key in optionalQuery)
      );
      if (extra.length === 0) {
        return false;
      }
      return extra.every((key) => {
        const field = value[key];
        return !Array.isArray(field) || field.length > 0;
      });
    },
    { message: "A non-empty request payload is required for this operation." }
  );
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map((op) => {
  const schema = schemaFor(op.method, op.path);
  const methodName = op.operationId.charAt(0).toLowerCase() + op.operationId.slice(1);
  return {
    name: op.operationId,
    description: `${op.operationId} performs ${op.method} ${op.path} against AWS Elemental MediaConnect.`,
    method: op.method,
    path: op.path,
    inputSchema: schema,
    handler: (input: unknown, client?: MediaConnectClient): Promise<unknown> => {
      const parsed = schema.parse(input) as JsonObject;
      const target = client ?? getSharedClient();
      const call = (target as unknown as Record<string, (payload: JsonObject) => Promise<unknown>>)[
        methodName
      ];
      if (call === undefined) {
        throw new Error(`Unknown MCP tool: ${op.operationId}`);
      }
      return call.call(target, parsed);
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
  client?: MediaConnectClient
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
