import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";
import { ENDPOINTS } from "./endpoints";
import { snake } from "./names";
import {
  apiVersion,
  connectionName,
  gatewayName,
  resourceBody,
  resourceGroupName,
  subscriptionId,
  tagsBody,
  virtualHubName,
  virtualWanName,
  vpnConfigurationBody,
  vpnSiteName,
} from "./schemas";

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

/** Semantic MCP server exposing every operation of the VirtualWAN API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualwan-2018-04-01-swagger";
const SERVER_VERSION = "2018-04-01";

/** Schema of every path parameter that appears in the endpoint table. */
const PATH_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId,
  resourceGroupName,
  virtualHubName,
  VirtualWANName: virtualWanName,
  virtualWANName: virtualWanName,
  gatewayName,
  connectionName,
  vpnSiteName,
};

/** Request body schema of one operation, or `undefined` when it takes none. */
function bodySchema(method: string, operationId: string): z.ZodTypeAny | undefined {
  if (method === "PATCH") {
    return tagsBody;
  }
  if (operationId === "VpnSitesConfiguration_Download") {
    return vpnConfigurationBody;
  }
  return method === "PUT" || method === "POST" ? resourceBody : undefined;
}

/** Build the strict Zod input schema of one operation from its path template. */
function inputSchema(method: string, path: string, operationId: string): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    shape[name] = PATH_SCHEMAS[name] ?? z.string().min(1).max(256);
  }
  shape.apiVersion = apiVersion;
  const body = bodySchema(method, operationId);
  if (body) {
    shape.body = body;
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "OK" }] };
  }
  return { content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data) }] };
}

function errorResult(client: OrchidClient, error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = client.redact(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

/** Build one MCP tool: schema validation, then the bound SDK call. */
function makeTool(client: OrchidClient, method: string, path: string, operationId: string): McpTool {
  const schema = inputSchema(method, path, operationId);
  return {
    name: snake(operationId),
    description: `${method} ${path}`,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        const issues = parsed.error.issues.map((issue) => issue.message).join(", ");
        return errorResult(client, new Error(`Invalid input: ${issues}`));
      }
      try {
        return textResult(await client.call(method, path, parsed.data as Record<string, unknown>));
      } catch (error) {
        return errorResult(client, error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINTS.map(([method, path, operationId]) => makeTool(client, method, path, operationId));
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
        return { content: [{ type: "text", text: `Unknown tool: ${client.redact(name)}` }], isError: true };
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
