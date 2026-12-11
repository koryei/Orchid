import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS } from "./client";
import { MAX_PARAM_LENGTH, assertSafeJson } from "./guard";
import type { EndpointSpec, RequestOptions } from "./types";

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

/** Semantic MCP server exposing every operation of the PostgreSQL RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-postgresql-2017-04-30-preview-swagger";
const SERVER_VERSION = "0.0.1";

/** Operation ids with a JSON request body. */
const BODY_OPS = new Set<string>([
  "CheckNameAvailability_Execute",
  "Servers_Update",
  "Servers_Create",
  "Configurations_CreateOrUpdate",
  "Databases_CreateOrUpdate",
  "FirewallRules_CreateOrUpdate",
]);

const PARAM_DOCS: Record<string, string> = {
  subscriptionId: "The subscription ID that identifies an Azure subscription",
  resourceGroupName: "The name of the resource group that contains the resource",
  serverName: "The name of the server",
  configurationName: "The name of the server configuration",
  databaseName: "The name of the database",
  firewallRuleName: "The name of the server firewall rule",
  locationName: "The name of the location",
};

/** `LogFiles_ListByServer` -> `log_files_list_by_server`. */
export function toToolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** Path parameter names of one endpoint path, in order. */
export function pathParams(path: string): string[] {
  return [...path.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "").filter((name) => name.length > 0);
}

/**
 * Build a strict Zod schema from the path parameters of a row. Every string is
 * length-bounded so an oversized payload is refused before it reaches a URL.
 */
function inputSchemaFor(endpoint: EndpointSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(endpoint.path)) {
    shape[name] = z
      .string()
      .min(1)
      .max(MAX_PARAM_LENGTH)
      .describe(PARAM_DOCS[name] ?? `The value of ${name}`);
  }
  shape.apiVersion = z
    .string()
    .min(1)
    .max(MAX_PARAM_LENGTH)
    .optional()
    .describe("Client API version query parameter, e.g. 2017-04-30-preview");
  if (BODY_OPS.has(endpoint.operationId)) {
    shape.body = z.record(z.unknown()).optional().describe("JSON request body of the operation");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text =
    data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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

/** Refuse a prototype-polluting or oversized body before Zod even parses it. */
function precheckBody(input: unknown): void {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    return;
  }
  const record = input as Record<string, unknown>;
  if (Object.prototype.hasOwnProperty.call(record, "body")) {
    assertSafeJson(record.body);
  }
}

function describeEndpoint(endpoint: EndpointSpec): string {
  return `${endpoint.operationId} from ${endpoint.method} ${endpoint.path}`;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint: EndpointSpec, index: number): McpTool => {
    const schema = inputSchemaFor(endpoint);
    return {
      name: toToolName(endpoint.operationId),
      description: describeEndpoint(endpoint),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        try {
          precheckBody(input);
        } catch (error) {
          return errorResult(error);
        }
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const values = parsed.data as Record<string, unknown> & { apiVersion?: string; body?: unknown };
        const options: RequestOptions = {};
        try {
          const data = await client.call<unknown>(index, values, values.body, options);
          return textResult(data);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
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
