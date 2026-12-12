/**
 * Semantic MCP server over the MariaDB management SDK: one strict Zod tool per
 * OpenAPI operation, with schemas generated from each route's path template.
 */
import { z } from "zod";
import * as P from "./endpoints";
import { bodyProblem, redactSecrets } from "./guards";
import { ApiError, OrchidClient } from "./client-impl";
import { SDK_ENDPOINTS } from "./table";
import type { Params, RequestOptions } from "./api-params";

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
const MAX_IDENTIFIER = 512;
const MAX_API_VERSION = 32;
const MAX_QUERY_IDS = 64;

type Call = (params: Params, options?: RequestOptions) => Promise<unknown>;

const apiVersion = z
  .string()
  .min(1)
  .max(MAX_API_VERSION)
  .optional()
  .describe("api-version query parameter (default 2018-06-01)");

const identifier = z.string().min(1).max(MAX_IDENTIFIER);

const FIXED: Readonly<Record<string, z.ZodString>> = {
  subscriptionId: identifier.describe("Azure subscription identifier"),
  resourceGroupName: identifier.describe("Resource group that contains the server"),
  serverName: identifier.describe("MariaDB server name"),
  locationName: identifier.describe("Azure location, e.g. westus"),
  operationId: identifier.describe("Long running operation identifier"),
};

const NAMED: Readonly<Record<string, z.ZodString>> = {
  advisorName: identifier.describe("Advisor name"),
  recommendedActionName: identifier.describe("Recommended action name"),
};

const childName = identifier.describe("Name of the addressed child resource");

/** Bounded JSON body: rejects unsafe keys, deep nesting and huge payloads. */
const jsonBody = z
  .record(z.unknown())
  .superRefine((value, ctx) => {
    const problem = bodyProblem(value);
    if (problem !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
    }
  })
  .describe("JSON request body");

const BODY_OPS = new Set(["checkNameAvailabilityExecute", "topQueryStatisticsListByServer", "waitStatisticsListByServer"]);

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
    shape.queryIds = z
      .array(identifier)
      .min(1)
      .max(MAX_QUERY_IDS)
      .describe("Query identifiers");
  }
  if (path === P.RECOMMENDED_ACTION_SESSION_PATH) {
    shape.databaseName = identifier.describe("Database name");
  }
  if (path === P.RECOMMENDED_ACTIONS_PATH) {
    shape.sessionId = identifier.optional().describe("Recommendation action session identifier");
  }
  if (method === "PUT" || method === "PATCH" || BODY_OPS.has(operationId)) {
    shape.body = jsonBody;
  }
  shape.apiVersion = apiVersion;
  return z.object(shape).strict();
}

function snake(operation: string): string {
  return operation
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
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
    return { content: [{ type: "text", text: `Invalid input: ${redactSecrets(detail.join("; "))}` }], isError: true };
  }
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Raw JSON body of a tool call, inspected before Zod normalises its keys. */
function rawBody(input: unknown): unknown {
  return input !== null && typeof input === "object" ? (input as Record<string, unknown>).body : undefined;
}

function defineTool(client: OrchidClient, method: string, path: string, operationId: string): McpTool {
  const schema = schemaFor(method, path, operationId);
  const registry = client as unknown as Record<string, Call | undefined>;
  const call = registry[operationId];
  return {
    name: snake(operationId),
    description: `${operationId}: ${method} ${path}`,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: async (input) => {
      const candidate = rawBody(input);
      const problem = candidate === undefined ? null : bodyProblem(candidate);
      if (problem !== null) {
        return errorResult(new Error(`Invalid input: body: ${problem}`));
      }
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      if (typeof call !== "function") {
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
