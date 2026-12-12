/**
 * MCP tool factory: expands the compact tool table into strict Zod schemas and
 * handlers bound to SDK methods, then assembles the semantic server.
 */
import { z } from "zod";
import type { GatewayClient } from "./api-methods";
import { VirtualNetworkGatewayClient } from "./client-impl";
import { OPERATIONS } from "./endpoints";
import { BODY_SCHEMAS, MAX_IDENTIFIER_LENGTH, PATH_PARAMS, QUERY_PARAMS } from "./mcp-schemas";
import {
  type McpServer,
  type McpTool,
  type McpToolResult,
  errorResult,
  inspectInput,
  textResult,
} from "./mcp-impl";
import { TOOL_ROWS, type ToolRow, operationOf } from "./tool-table";
import type { ApiResult, TagsObject } from "./types";

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2018-08-01-swagger";
const SERVER_VERSION = "0.0.1";
const PLACEHOLDER = /\{(\w+)\}/g;
const identifier = z.string().min(1).max(MAX_IDENTIFIER_LENGTH);

/** Path-parameter shape of one route, generated from its template. */
function pathShape(path: string): Record<string, z.ZodTypeAny> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const match of path.matchAll(PLACEHOLDER)) {
    const key = match[1] ?? "";
    shape[key] = PATH_PARAMS[key] ?? identifier;
  }
  return shape;
}

/** Build the strict input schema of one tool from its route and extra marker. */
function toolSchema(path: string, extra: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = pathShape(path);
  const [kind = "", name = ""] = extra.split(":");
  if (kind === "b") {
    shape.body = BODY_SCHEMAS[name] ?? z.unknown();
  } else if (kind === "t") {
    shape.tags = z.record(z.string().max(MAX_IDENTIFIER_LENGTH)).optional();
  } else if (kind === "q") {
    shape[name] = QUERY_PARAMS.peer;
  } else if (kind === "o") {
    shape[name] = QUERY_PARAMS.gatewayVip;
  }
  return z.object(shape).strict();
}

/** Turn a parsed tool input into the positional arguments of one SDK call. */
function callArgs(path: string, extra: string, input: Record<string, unknown>): unknown[] {
  const args: unknown[] = [];
  for (const match of path.matchAll(PLACEHOLDER)) {
    args.push(input[match[1] ?? ""]);
  }
  const [kind = "", name = ""] = extra.split(":");
  if (kind === "b") {
    args.push(input.body, {});
  } else if (kind === "t") {
    const body: TagsObject = { tags: input.tags as Readonly<Record<string, string>> | undefined };
    args.push(body, {});
  } else if (kind === "q" || kind === "o") {
    args.push(input[name], {});
  } else {
    args.push({});
  }
  return args;
}

/** Build one MCP tool bound to a client method. */
function buildTool(row: ToolRow, client: GatewayClient): McpTool {
  const operation = operationOf(OPERATIONS, row.operationId);
  const inputSchema = toolSchema(operation.path, row.extra);
  const call = client[row.operationId as keyof GatewayClient] as unknown as (
    ...args: unknown[]
  ) => Promise<ApiResult<unknown>>;
  return {
    name: row.name,
    description: row.description,
    method: operation.method,
    path: operation.path,
    operationId: operation.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      try {
        inspectInput(input, 0, { nodes: 0 });
      } catch (error) {
        return errorResult(error);
      }
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(
          new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "))
        );
      }
      try {
        const args = callArgs(operation.path, row.extra, parsed.data as Record<string, unknown>);
        return textResult(await call.apply(client, args));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: GatewayClient): readonly McpTool[] {
  return TOOL_ROWS.map((row) => buildTool(row, client));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: GatewayClient): McpServer {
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
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new VirtualNetworkGatewayClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new VirtualNetworkGatewayClient());
