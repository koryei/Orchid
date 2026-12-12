/**
 * Semantic MCP server over the Amazon ECS SDK.
 *
 * One tool is generated per OpenAPI operation from the row table in
 * `mcp-rows.ts`: the strict Zod input schema comes from the row's field list
 * and the handler dispatches to the SDK, so the catalogue covers 100% of the
 * endpoints without hand-written boilerplate.
 */
import { z } from "zod";
import { EcsClient, OPERATION_IDS, type OperationId } from "./client";
import { TOOL_ROWS } from "./mcp-rows";
import { schemaOf } from "./schema";
import { redactError } from "./security";
import { ApiError } from "./transport";
import { TARGET_PREFIX, targetPath, toolName } from "./operations";
import type { QueryValue } from "./types";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** A tool listing entry returned by {@link McpServer.listTools}. */
export interface McpToolListing {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Amazon ECS API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolListing[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-ecs-2014-11-13-openapi";
const SERVER_VERSION = "2014-11-13";

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "{}" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/** Error envelope whose text never carries credential material. */
function errorResult(error: unknown): McpToolResult {
  const safe = redactError(error);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe.message}` : safe.message }],
    isError: true,
  };
}

/** maxResults/nextToken travel both in the JSON body and the query string. */
function paginationQuery(input: unknown): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  if (typeof input !== "object" || input === null) {
    return query;
  }
  const record = input as Readonly<Record<string, unknown>>;
  for (const key of ["maxResults", "nextToken"]) {
    const value = record[key];
    if (typeof value === "string" || typeof value === "number") {
      query[key] = value;
    }
  }
  return query;
}

/** Build the semantic MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: EcsClient): readonly McpTool[] {
  return TOOL_ROWS.map(([operationId, description, fields]) => {
    const schema = schemaOf(fields);
    const id = operationId as OperationId;
    return {
      name: toolName(operationId),
      description,
      method: "POST",
      path: targetPath(operationId),
      operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(
            new Error(
              parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")
            )
          );
        }
        try {
          const data: unknown = parsed.data;
          return textResult(await client.request(id, data, {}, paginationQuery(data)));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: EcsClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (toolNameArg, input) => {
      const tool = tools.find((entry) => entry.name === toolNameArg);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${toolNameArg}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new EcsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new EcsClient());

/** The OpenAPI operation identifiers covered by {@link MCP_TOOLS}. */
export const MCP_OPERATION_IDS: readonly OperationId[] = OPERATION_IDS;

/** Target prefix of the JSON protocol, re-exported for tool consumers. */
export const MCP_TARGET_PREFIX = TARGET_PREFIX;
