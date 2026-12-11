import { z } from "zod";
import * as P from "./paths";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type Params,
  type RequestOptions,
} from "./client";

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

/** Semantic MCP server exposing every operation of the MariaDB management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-mariadb-2018-06-01-swagger";
const SERVER_VERSION = "0.0.1";

type Call = (params: Params, options?: RequestOptions) => Promise<unknown>;

const apiVersion = z.string().min(1).optional().describe("api-version query parameter (default 2018-06-01)");

const FIXED: Readonly<Record<string, z.ZodString>> = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Resource group that contains the server"),
  serverName: z.string().min(1).describe("MariaDB server name"),
  locationName: z.string().min(1).describe("Azure location, e.g. westus"),
  operationId: z.string().min(1).describe("Long running operation identifier"),
};

const NAMED: Readonly<Record<string, z.ZodString>> = {
  advisorName: z.string().min(1).describe("Advisor name"),
  recommendedActionName: z.string().min(1).describe("Recommended action name"),
};

const childName = z.string().min(1).describe("Name of the addressed child resource");
const jsonBody = z.record(z.unknown()).describe("JSON request body");
const BODY_OPS = new Set([
  "CheckNameAvailability_Execute",
  "TopQueryStatistics_ListByServer",
  "WaitStatistics_ListByServer",
]);

function fieldFor(placeholder: string): z.ZodTypeAny {
  return FIXED[placeholder] ?? NAMED[placeholder] ?? childName;
}

function inputKey(placeholder: string): string {
  return FIXED[placeholder] !== undefined || NAMED[placeholder] !== undefined ? placeholder : "resourceName";
}

function placeholders(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

function schemaFor(method: string, path: string, operationId: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const placeholder of placeholders(path)) {
    shape[inputKey(placeholder)] = fieldFor(placeholder);
  }
  if (path === P.QUERY_TEXTS_PATH) {
    shape.queryIds = z.array(z.string().min(1)).min(1).describe("Query identifiers");
  }
  if (path === P.RECOMMENDED_ACTION_SESSION_PATH) {
    shape.databaseName = z.string().min(1).describe("Database name");
  }
  if (path === P.RECOMMENDED_ACTIONS_PATH) {
    shape.sessionId = z.string().min(1).optional().describe("Recommendation action session identifier");
  }
  if (method === "PUT" || method === "PATCH" || BODY_OPS.has(operationId)) {
    shape.body = jsonBody;
  }
  shape.apiVersion = apiVersion;
  return z.object(shape).strict();
}

function snake(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function methodName(operationId: string): string {
  return operationId
    .split("_")
    .map((part, index) => {
      const head = part.charAt(0);
      return (index === 0 ? head.toLowerCase() : head.toUpperCase()) + part.slice(1);
    })
    .join("");
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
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
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function defineTool(client: OrchidClient, method: string, path: string, operationId: string): McpTool {
  const schema = schemaFor(method, path, operationId);
  const registry = client as unknown as Record<string, Call | undefined>;
  const call = registry[methodName(operationId)];
  return {
    name: snake(operationId),
    description: `${operationId}: ${method} ${path}`,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: async (input) => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      if (call === undefined) {
        return errorResult(new Error(`Unsupported operation: ${operationId}`));
      }
      try {
        return textResult(await call.call(client, parsed.data as Params));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) =>
    defineTool(client, endpoint.method, endpoint.path, endpoint.operationId)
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
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
