/**
 * Table-driven MCP server for the Event Grid management plane.
 *
 * Every tool is generated from one endpoint row: its name from the operation
 * id, its strict Zod input schema from the path template, and its handler from
 * the matching SDK method.
 */
import { z } from "zod";
import { ApiError, type OperationMethod, type OrchidClient } from "./client";
import { ENDPOINT_ROWS, pathParamNames, toolNameOf } from "./endpoints";
import { buildToolSchema } from "./schema-tool";
import { assertNoPrototypePollution, assertPayloadSize, scrubSecrets } from "./security";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Event Grid RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-eventgrid-eventgrid-2019-02-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

/** Query parameters forwarded from a parsed tool input to the SDK. */
const QUERY_KEYS = ["apiVersion", "filter", "top", "label"] as const;

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = scrubSecrets(data);
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = scrubSecrets(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

/** Reject oversized or prototype-polluting payloads before schema parsing. */
function guardInput(input: unknown): void {
  if (typeof input === "string") {
    assertPayloadSize(input, "tool input");
    return;
  }
  if (input === null || typeof input !== "object") {
    return;
  }
  assertPayloadSize(JSON.stringify(input), "tool input");
  assertNoPrototypePollution(input);
}

/** One MCP tool assembled from one endpoint row. */
function buildTool(
  client: OrchidClient,
  method: string,
  path: string,
  operationId: string,
  methodName: string
): McpTool {
  const inputSchema = buildToolSchema(method, path, operationId);
  const keys = pathParamNames(path);
  const bound = (client as unknown as Record<string, OperationMethod | undefined>)[methodName];
  const invoke = (params: Record<string, unknown>, body?: unknown): Promise<unknown> => {
    const fn = bound ?? client.call.bind(client, methodName as never);
    return body === undefined ? fn.call(client, params) : fn.call(client, params, body);
  };
  return {
    name: toolNameOf(operationId),
    description: `${operationId} (${method} ${path})`,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let parsed: Record<string, unknown>;
      try {
        guardInput(input);
        parsed = inputSchema.parse(input) as Record<string, unknown>;
      } catch (error) {
        return errorResult(error);
      }
      const params: Record<string, unknown> = {};
      for (const key of keys) {
        params[key] = parsed[key];
      }
      for (const query of QUERY_KEYS) {
        if (parsed[query] !== undefined) {
          params[query] = parsed[query];
        }
      }
      try {
        return textResult(await invoke(params, parsed.body));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_ROWS.map(([method, path, operationId, methodName]) =>
    buildTool(client, method, path, operationId, methodName)
  );
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
        return { content: [{ type: "text", text: `Unknown tool: ${scrubSecrets(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}
