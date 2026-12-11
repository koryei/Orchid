import { z } from "zod";
import { ApiError, OrchidClient, ROUTES, type JsonObject, type PathParams } from "./client";
import { inspectJson, isPlainObject, redactSecrets } from "./sanitize";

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

/** Semantic MCP server exposing every operation of the Network Watcher API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networkwatcher-2019-04-01-swagger";
const SERVER_VERSION = "1.0.0";
const MAX_VERSION = 32;
const VERSION = /^[0-9]{4}-[0-9]{2}-[0-9]{2}[A-Za-z0-9.-]*$/;
const MAX_PARAM = 256;

const PARAM_HELP: Readonly<Record<string, string>> = {
  subscriptionId: "The subscription credentials which uniquely identify the Microsoft Azure subscription",
  resourceGroupName: "The name of the resource group",
  networkWatcherName: "The name of the network watcher resource",
  connectionMonitorName: "The name of the connection monitor",
  packetCaptureName: "The name of the packet capture session",
};

const BODYLESS_POST = /\/(query|start|stop|queryStatus)$/;

/** `NetworkWatchers_GetVMSecurityRules` -> `network_watchers_get_vm_security_rules`. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

/** `{subscriptionId}` placeholders of a path template, in order. */
function pathParams(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

function hasBody(method: string, path: string): boolean {
  if (method === "PUT" || method === "PATCH") {
    return true;
  }
  return method === "POST" && !BODYLESS_POST.test(path);
}

function buildSchema(params: readonly string[], body: boolean): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {
    apiVersion: z
      .string()
      .max(MAX_VERSION)
      .regex(VERSION, { message: "Invalid API version" })
      .optional()
      .describe("Client API version (defaults to 2019-04-01)"),
  };
  for (const param of params) {
    shape[param] = z
      .string()
      .min(1)
      .max(MAX_PARAM)
      .describe(PARAM_HELP[param] ?? `Path parameter ${param}`);
  }
  if (body) {
    shape.body = z.record(z.unknown()).describe("JSON request body defined by the OpenAPI operation");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  return { content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data ?? null) }] };
}

/** Sanitised issue list: the path is kept, the rejected value is never echoed. */
function issues(error: z.ZodError): string {
  const parts = error.issues.slice(0, 8).map((issue) => {
    const where = issue.path.map((key) => String(key)).join(".");
    return where.length > 0 ? `${where}: ${issue.message}` : issue.message;
  });
  return redactSecrets(`Invalid tool input (${parts.join("; ")})`);
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof z.ZodError ? issues(error) : error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

/** Inspect the raw body before Zod rebuilds it (which can hide unsafe keys). */
function rawBodyProblem(input: unknown): string | null {
  if (!isPlainObject(input) || !Object.prototype.hasOwnProperty.call(input, "body")) {
    return null;
  }
  return inspectJson(input.body);
}

function buildTool(client: OrchidClient, index: number): McpTool {
  const route = ROUTES[index];
  if (!route) {
    throw new Error(`Unknown route: ${index}`);
  }
  const [path, method, operationId] = route;
  const params = pathParams(path);
  const body = hasBody(method, path);
  const schema = buildSchema(params, body);
  return {
    name: toolName(operationId),
    description: `${operationId}: ${method} ${path}`,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: async (input) => {
      const problem = rawBodyProblem(input);
      if (problem !== null) {
        return { content: [{ type: "text", text: problem }], isError: true };
      }
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const data = parsed.data as Record<string, unknown>;
      const values: PathParams = {};
      for (const key of params) {
        const value = data[key];
        if (typeof value === "string") {
          values[key] = value;
        }
      }
      if (typeof data.apiVersion === "string") {
        values.apiVersion = data.apiVersion;
      }
      try {
        const payload = body ? (data.body as JsonObject | undefined) : undefined;
        return textResult(await client.call(index, values, payload));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ROUTES.map((_route, index) => buildTool(client, index));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
