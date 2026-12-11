import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  QUERY_PARAMS,
  SDK_ENDPOINTS,
  pathParams,
  type ClientOptions,
  type OperationParams,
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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Virtual Network Gateway RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2018-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const PARAM_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId: z.string().min(1).describe("Subscription credentials of the Azure subscription"),
  resourceGroupName: z.string().min(1).describe("The name of the resource group"),
  virtualNetworkGatewayConnectionName: z
    .string()
    .min(1)
    .describe("The name of the virtual network gateway connection"),
  localNetworkGatewayName: z.string().min(1).describe("The name of the local network gateway"),
  virtualNetworkGatewayName: z.string().min(1).describe("The name of the virtual network gateway"),
};

const QUERY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  peer: z.string().min(1).describe("The peer address of the BGP peer"),
  gatewayVip: z.string().optional().describe("Virtual network gateway VIP address"),
};

const apiVersionSchema = z.string().min(1).optional().describe("API version, e.g. 2018-07-01");

const resourceBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .describe("ARM resource payload");

const tagsBodySchema = z
  .object({ tags: z.record(z.string()).optional() })
  .describe("Tags object for patch operations");

const vpnClientParametersSchema = z
  .object({
    authenticationMethod: z.enum(["EAPTLS", "EAPMSCHAPv2"]).optional(),
    clientRootCertificates: z.array(z.string()).optional(),
    processorArchitecture: z.enum(["Amd64", "X86"]).optional(),
    radiusServerAuthCertificate: z.string().optional(),
  })
  .strict();

/** Schema of the body accepted by one operation, keyed by operationId. */
const BODY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  VirtualNetworkGatewayConnections_CreateOrUpdate: resourceBodySchema,
  VirtualNetworkGatewayConnections_UpdateTags: tagsBodySchema,
  VirtualNetworkGatewayConnections_SetSharedKey: z.object({
    id: z.string().optional(),
    value: z.string().min(1),
  }),
  VirtualNetworkGatewayConnections_ResetSharedKey: z.object({
    keyLength: z.number().int().min(1).max(128),
  }),
  VirtualNetworkGateways_CreateOrUpdate: resourceBodySchema,
  VirtualNetworkGateways_UpdateTags: tagsBodySchema,
  VirtualNetworkGateways_VpnDeviceConfigurationScript: z
    .object({
      deviceFamily: z.string().optional(),
      firmwareVersion: z.string().optional(),
      vendor: z.string().optional(),
    })
    .strict(),
  VirtualNetworkGateways_Generatevpnclientpackage: vpnClientParametersSchema,
  VirtualNetworkGateways_GenerateVpnProfile: vpnClientParametersSchema,
  VirtualNetworkGateways_SetVpnclientIpsecParameters: z
    .object({
      saLifeTimeSeconds: z.number().int(),
      saDataSizeKilobytes: z.number().int(),
      ipsecEncryption: z.string().min(1),
      ipsecIntegrity: z.string().min(1),
      ikeEncryption: z.string().min(1),
      ikeIntegrity: z.string().min(1),
      dhGroup: z.string().min(1),
      pfsGroup: z.string().min(1),
    })
    .strict(),
};

const GROUP_NAMES: Readonly<Record<string, string>> = {
  VirtualNetworkGatewayConnections: "connections",
  VirtualNetworkGateways: "gateways",
  LocalNetworkGateways: "local_gateways",
};

const NAME_OVERRIDES: Readonly<Record<string, string>> = {
  VirtualNetworkGateways_VpnDeviceConfigurationScript: "vpn_device_configuration_script",
};

function snake(value: string): string {
  return value.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** Short tool name derived from the operation id (`VirtualNetworkGateways_Get` → `gateways_get`). */
export function toolName(operationId: string): string {
  const override = NAME_OVERRIDES[operationId];
  if (override !== undefined) {
    return override;
  }
  const [group = "", action = ""] = operationId.split("_");
  return `${GROUP_NAMES[group] ?? snake(group)}_${snake(action)}`;
}

/** Tool schema: every path parameter, the optional query parameters and the body. */
export function toolSchema(path: string, operationId: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = { apiVersion: apiVersionSchema };
  for (const name of pathParams(path)) {
    shape[name] = PARAM_SCHEMAS[name] ?? z.string().min(1).describe(name);
  }
  for (const name of QUERY_PARAMS[operationId] ?? []) {
    shape[name] = QUERY_SCHEMAS[name] ?? z.string().optional().describe(name);
  }
  const body = BODY_SCHEMAS[operationId];
  if (body !== undefined) {
    shape.body = body;
  }
  return z.object(shape).strict();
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
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Build one MCP tool for one endpoint row. */
function makeTool(client: OrchidClient, entry: (typeof SDK_ENDPOINTS)[number]): McpTool {
  const schema = toolSchema(entry.path, entry.operationId);
  return {
    name: toolName(entry.operationId),
    description: `${entry.method} ${entry.path} (${entry.operationId})`,
    method: entry.method,
    path: entry.path,
    operationId: entry.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        return textResult(
          await client.call<unknown>(entry.operationId, parsed.data as OperationParams)
        );
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((entry) => makeTool(client, entry));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const entry = tools.find((candidate) => candidate.name === name);
      if (!entry) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return entry.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
