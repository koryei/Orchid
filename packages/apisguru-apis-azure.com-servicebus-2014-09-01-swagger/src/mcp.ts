import { z } from "zod";
import { createClient, type ClientOptions, type ServiceBusClient } from "./client";
import { SDK_ENDPOINTS } from "./client";
import {
  rpKitApiVersionSchema,
  rpKitAssertSafeJson,
  rpKitIssuePath,
  rpKitJsonObjectSchema,
  rpKitRedactSecret,
  rpKitSafeStringify,
  rpKitStrictObject,
  RpKitApiError,
  type RpKitEndpoint,
} from "@factory/core";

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

/** Summary of a tool as reported by `tools/list`. */
export interface McpToolListing {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Azure Service Bus RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolListing[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-servicebus-2014-09-01-swagger";
const SERVER_VERSION = "0.0.1";
const API_VERSION = "2014-09-01";
const PLACEHOLDER = /\{(\w+)\}/g;
const HAS_BODY: ReadonlySet<string> = new Set(["PUT", "PATCH"]);

/** Bounded schema of one path parameter of the Service Bus resource provider. */
const PATH_FIELDS: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId: z
    .string()
    .min(1)
    .max(128)
    .describe("Subscription credentials that uniquely identify a Microsoft Azure subscription"),
  resourceGroupName: z.string().min(1).max(90).describe("Name of the Resource group within the Azure subscription"),
  namespaceName: z.string().min(6).max(50).describe("The namespace name"),
  authorizationRuleName: z.string().min(1).max(50).describe("The authorization rule name"),
  eventhubName: z.string().min(1).max(50).describe("The eventhub name"),
  queueName: z.string().min(1).max(50).describe("The queue name"),
  topicName: z.string().min(1).max(50).describe("The topic name"),
  subscriptionName: z.string().min(1).max(50).describe("The subscription name"),
};

/** Placeholder names of an endpoint path, in declaration order. */
function pathNames(path: string): readonly string[] {
  return [...path.matchAll(PLACEHOLDER)].map((match) => match[1] ?? "").filter((name) => name.length > 0);
}

/** snake_case tool name derived from an operation id. */
export function mcpToolName(operationId: string): string {
  const [group = "", action = ""] = operationId.split("_");
  const snake = action.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
  return `${group.toLowerCase()}_${snake}`;
}

/** camelCase SDK method name derived from an operation id. */
function methodName(operationId: string): string {
  return operationId
    .split("_")
    .map((part, index) => (index === 0 ? part.charAt(0).toLowerCase() + part.slice(1) : part))
    .join("");
}

/** Strict input schema of one operation: path parameters, api-version and body. */
export function mcpInputSchema(endpoint: RpKitEndpoint): z.ZodTypeAny {
  const names = pathNames(endpoint.path);
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of names) {
    shape[name] = PATH_FIELDS[name] ?? z.string().min(1).max(128).describe(name);
  }
  if (names.length === 0 && endpoint.method === "POST") {
    shape.name = z.string().min(1).max(50).describe("The namespace name to check for availability");
  }
  shape.apiVersion = rpKitApiVersionSchema(API_VERSION);
  if (HAS_BODY.has(endpoint.method)) {
    shape.body = rpKitJsonObjectSchema(`${endpoint.operationId} request body`);
  }
  return rpKitStrictObject(shape);
}

function textResult(data: unknown): McpToolResult {
  return { content: [{ type: "text", text: rpKitSafeStringify(data) }] };
}

function errorResult(error: unknown, secret?: string): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${rpKitIssuePath(issue.path)}: ${issue.message}`);
    const text = rpKitRedactSecret(`Invalid input: ${detail.join("; ")}`, secret);
    return { content: [{ type: "text", text }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof RpKitApiError ? error.status : 0;
  const text = rpKitRedactSecret(status > 0 ? `${status}: ${message}` : message, secret);
  return { content: [{ type: "text", text }], isError: true };
}

function asObject(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Request body must be a JSON object");
  }
  rpKitAssertSafeJson(value, "request body");
  return value as Record<string, unknown>;
}

type Dispatch = (params?: Record<string, unknown>, body?: unknown) => Promise<unknown>;

/** Builds one semantic tool, closing over its schema and its SDK dispatch. */
function buildTool(client: ServiceBusClient, endpoint: RpKitEndpoint): McpTool {
  const names = pathNames(endpoint.path);
  const wantsBody = HAS_BODY.has(endpoint.method);
  const dispatchName = methodName(endpoint.operationId);
  const schema = mcpInputSchema(endpoint);
  return {
    name: mcpToolName(endpoint.operationId),
    description: `${endpoint.operationId}: ${endpoint.method} ${endpoint.path}`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: async (raw: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(raw);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const input = parsed.data as Record<string, unknown>;
      const params: Record<string, unknown> = {};
      for (const name of names) {
        params[name] = input[name];
      }
      if (input.apiVersion !== undefined) {
        params.apiVersion = input.apiVersion;
      }
      if (typeof input.name === "string") {
        params.name = input.name;
      }
      const dispatch = (client as unknown as Record<string, Dispatch>)[dispatchName];
      if (dispatch === undefined) {
        return errorResult(new Error(`Unknown operation: ${endpoint.operationId}`));
      }
      try {
        return textResult(await dispatch(params, wantsBody ? asObject(input.body) : undefined));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ServiceBusClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => buildTool(client, endpoint));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ServiceBusClient): McpServer {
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
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(createClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(createClient());

/** Re-exported option type so consumers can configure the MCP server. */
export type { ClientOptions };
