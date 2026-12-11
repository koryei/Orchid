/**
 * Semantic MCP server for AWS Lake Formation (2017-03-31).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * The tool table is built by looping over `OPERATION_IDS` and the per-operation
 * rows of `TOOL_TABLE`, so the endpoint surface stays exactly in sync with the
 * SDK without any hand-written repetition.
 */
import { z } from "zod";
import {
  LakeFormationClient,
  OPERATION_IDS,
  type JsonObject,
  type LakeFormationOperation,
  type QueryParams,
  type RequestOptions,
} from "./client";
import { safeBody } from "./guard";
import { TOOL_TABLE, type ToolRow } from "./tool-table";
import { safeSet } from "./url";

/** Body fields that the OpenAPI paths also accept as query parameters. */
export const QUERY_FIELDS: ReadonlyArray<string> = ["MaxResults", "NextToken", "PageSize"];

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: LakeFormationClient) => Promise<unknown>;
}

/**
 * Copies defined entries of a validated tool input into the request body.
 *
 * Entries are written as own data properties and prototype-mutating keys are
 * refused, so a hostile `__proto__` payload can never reach the transport as an
 * inherited property.
 */
export function toRequestBody(input: JsonObject): JsonObject {
  const body: JsonObject = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) {
      continue;
    }
    safeSet(body, key, value);
  }
  return body;
}

/** Lifts pagination fields into the query string used by the OpenAPI paths. */
export function toQueryParams(body: JsonObject): QueryParams {
  const query: QueryParams = {};
  for (const key of QUERY_FIELDS) {
    const value = body[key];
    if (typeof value === "string" || typeof value === "number") {
      query[key] = value;
    }
  }
  return query;
}

type SdkMethod = (input: JsonObject, options?: RequestOptions) => Promise<unknown>;

let sharedClient: LakeFormationClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): LakeFormationClient {
  if (sharedClient === null) {
    sharedClient = new LakeFormationClient();
  }
  return sharedClient;
}

/**
 * Dispatches one operation to the matching generated SDK client method. The
 * operation id and the method name differ only in the case of the first
 * character, which is what the OpenAPI document defines.
 */
function invokeOperation(
  client: LakeFormationClient,
  operationId: LakeFormationOperation,
  body: JsonObject,
  options: RequestOptions
): Promise<unknown> {
  const methodName = `${operationId.charAt(0).toLowerCase()}${operationId.slice(1)}`;
  const methods = client as unknown as Record<string, SdkMethod>;
  const method = methods[methodName];
  if (typeof method !== "function") {
    throw new Error(`SDK client has no method for ${operationId}`);
  }
  return method.call(client, body, options);
}

function buildTool(operationId: LakeFormationOperation, row: ToolRow): McpTool {
  const schema = z.object(row.shape).strict();
  return {
    name: operationId,
    description: `${row.summary} Calls POST /${operationId}.`,
    method: "POST",
    path: `/${operationId}`,
    inputSchema: schema,
    handler: (input: unknown, client?: LakeFormationClient): Promise<unknown> => {
      const parsed = safeBody(schema.parse(input)) as JsonObject;
      const body = toRequestBody(parsed);
      return invokeOperation(client ?? getSharedClient(), operationId, body, {
        query: toQueryParams(body),
      });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: ReadonlyArray<McpTool> = OPERATION_IDS.map((operationId) =>
  buildTool(operationId, TOOL_TABLE[operationId])
);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: LakeFormationClient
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
