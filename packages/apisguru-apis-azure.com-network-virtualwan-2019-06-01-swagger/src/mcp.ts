import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";
import { ENDPOINT_ROWS, pathParamNames, type EndpointRow } from "./endpoints/index";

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

/** Semantic MCP server exposing every operation of the Azure VirtualWAN API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualwan-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const PATH_PARAM_DESCRIPTIONS: Readonly<Record<string, string>> = {
  subscriptionId:
    "The subscription credentials which uniquely identify the Microsoft Azure subscription. The subscription ID forms part of the URI for every service call.",
  resourceGroupName: "The name of the resource group.",
  gatewayName: "The name of the gateway.",
  virtualHubName: "The name of the VirtualHub.",
  VirtualWANName: "The name of the VirtualWAN being addressed.",
  virtualWanName: "The name of the VirtualWan.",
  virtualWANName: "The name of the VirtualWAN for which the operation applies.",
  connectionName: "The name of the vpn connection.",
  linkConnectionName: "The name of the vpn site link connection.",
  p2SVpnServerConfigurationName: "The name of the P2SVpnServerConfiguration.",
  vpnSiteName: "The name of the VpnSite.",
  vpnSiteLinkName: "The name of the VpnSiteLink.",
};

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-06-01)");

const bodySchema = z
  .record(z.unknown())
  .optional()
  .describe("JSON request body supplied to the operation");

function pathField(name: string): z.ZodString {
  const description = PATH_PARAM_DESCRIPTIONS[name] ?? `Path parameter ${name}.`;
  return z.string().min(1).max(512).describe(description);
}

/** Build the strict Zod input schema for one table row. */
export function schemaForRow(row: EndpointRow): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(row[1])) {
    shape[name] = pathField(name);
  }
  if (row[3] === 1) {
    shape.body = bodySchema;
  }
  shape.apiVersion = apiVersionSchema;
  return z.object(shape).strict();
}

/** `P2sVpnGateways_GetP2sVpnConnectionHealth` -> `p2s_vpn_gateways_get_p2s_vpn_connection_health`. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Build one MCP tool from a table row, bound to a client. */
function buildTool(client: OrchidClient, row: EndpointRow): McpTool {
  const [method, path, operationId, hasBody] = row;
  const inputSchema = schemaForRow(row);
  const params = pathParamNames(path);
  const description =
    `${method} ${path} (${operationId})` +
    (hasBody === 1 ? " - accepts an optional JSON request body." : " - no request body.");

  return {
    name: toolName(operationId),
    description,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const values = parsed.data as Record<string, unknown>;
      const pathParams: Record<string, string> = {};
      for (const name of params) {
        pathParams[name] = String(values[name]);
      }
      try {
        const result = await client.call(operationId, {
          pathParams,
          body: values.body,
          apiVersion: typeof values.apiVersion === "string" ? values.apiVersion : undefined,
        });
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_ROWS.map((row) => buildTool(client, row));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = byName.get(name);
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
