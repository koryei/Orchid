import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type EndpointSpec, type OperationId } from "./client";
import { REDACTED } from "./security";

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

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualwan-2018-08-01-swagger";
const SERVER_VERSION = "2018-08-01";

const MAX_JSON_DEPTH = 12;
const MAX_PATH_PARAM_LENGTH = 256;

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Path parameter schema: one URL segment, no traversal, no control chars. */
const pathParam: z.ZodTypeAny = z
  .string()
  .min(1)
  .max(MAX_PATH_PARAM_LENGTH)
  .regex(/^[A-Za-z0-9._-]+$/, "unsafe path parameter")
  .refine((value) => value !== "." && value !== ".." && !value.includes(".."), {
    message: "path traversal rejected",
  });

const apiVersion: z.ZodTypeAny = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[0-9A-Za-z.-]+$/, "unsafe api-version")
  .optional();

function isSafeJson(value: unknown, depth = 0): boolean {
  if (depth > MAX_JSON_DEPTH) {
    return false;
  }
  if (Array.isArray(value)) {
    return value.every((entry) => isSafeJson(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (DANGEROUS_KEYS.has(key)) {
        return false;
      }
      if (!isSafeJson(entry, depth + 1)) {
        return false;
      }
    }
  }
  return true;
}

const safeJson = z
  .unknown()
  .refine((value) => isSafeJson(value), { message: "unsafe JSON payload" });

const resourceSchema = z
  .object({
    id: z.string().max(1024).optional(),
    name: z.string().max(256).optional(),
    type: z.string().max(256).optional(),
    location: z.string().max(256).optional(),
    etag: z.string().max(256).optional(),
    tags: z.record(z.string().max(1024)).optional(),
    properties: z.record(safeJson).optional(),
  })
  .passthrough()
  .refine((value) => isSafeJson(value), { message: "unsafe resource payload" })
  .describe("Azure resource payload");

const tagsObjectSchema = z
  .object({ tags: z.record(z.string().max(1024)).optional().describe("Resource tags") })
  .strict()
  .refine((value) => isSafeJson(value), { message: "unsafe tags payload" })
  .describe("Tags object for patch operations");

const vpnProfileParametersSchema = z
  .object({
    authenticationMethod: z
      .enum(["EAPTLS", "EAPMSCHAPv2"])
      .optional()
      .describe("VPN client authentication method"),
  })
  .strict()
  .describe("VPN client parameters for package generation");

const vpnSitesConfigurationRequestSchema = z
  .object({
    vpnSites: z.array(z.string().max(1024)).max(64).optional().describe("Resource ids of vpn-sites"),
    outputBlobSasUrl: z.string().max(2048).optional().describe("Sas-url to download the configurations"),
  })
  .strict()
  .describe("List of Vpn-Sites to download configuration for");

const DESCRIPTION_BY_ID: Readonly<Record<string, string>> = {
  P2sVpnGateways_List: "Lists all the P2SVpnGateways in a subscription.",
  VirtualHubs_List: "Lists all the VirtualHubs in a subscription.",
  VirtualWans_List: "Lists all the VirtualWANs in a subscription.",
  VpnGateways_List: "Lists all the VpnGateways in a subscription.",
  VpnSites_List: "Lists all the VpnSites in a subscription.",
  P2sVpnGateways_ListByResourceGroup: "Lists all the P2SVpnGateways in a resource group.",
  P2sVpnGateways_Delete: "Deletes a virtual wan p2s vpn gateway.",
  P2sVpnGateways_Get: "Retrieves the details of a virtual wan p2s vpn gateway.",
  P2sVpnGateways_UpdateTags: "Updates virtual wan p2s vpn gateway tags.",
  P2sVpnGateways_CreateOrUpdate: "Creates a p2s vpn gateway if it does not exist else updates it.",
  P2sVpnGateways_GenerateVpnProfile: "Generates a VPN profile for P2S clients.",
  VirtualHubs_ListByResourceGroup: "Lists all the VirtualHubs in a resource group.",
  VirtualHubs_Delete: "Deletes a VirtualHub.",
  VirtualHubs_Get: "Retrieves the details of a VirtualHub.",
  VirtualHubs_UpdateTags: "Updates VirtualHub tags.",
  VirtualHubs_CreateOrUpdate: "Creates a VirtualHub if it does not exist else updates it.",
  HubVirtualNetworkConnections_List: "Lists all HubVirtualNetworkConnections of a VirtualHub.",
  HubVirtualNetworkConnections_Get: "Retrieves the details of a HubVirtualNetworkConnection.",
  VirtualWans_ListByResourceGroup: "Lists all the VirtualWANs in a resource group.",
  VirtualWans_Delete: "Deletes a VirtualWAN.",
  VirtualWans_Get: "Retrieves the details of a VirtualWAN.",
  VirtualWans_UpdateTags: "Updates VirtualWAN tags.",
  VirtualWans_CreateOrUpdate: "Creates a VirtualWAN if it does not exist else updates it.",
  SupportedSecurityProviders: "Gives the supported security providers for the virtual wan.",
  VpnSitesConfiguration_Download: "Gives the sas-url to download the configurations for vpn-sites.",
  P2sVpnServerConfigurations_ListByVirtualWan: "Retrieves all P2SVpnServerConfigurations of a VirtualWan.",
  P2sVpnServerConfigurations_Delete: "Deletes a P2SVpnServerConfiguration.",
  P2sVpnServerConfigurations_Get: "Retrieves the details of a P2SVpnServerConfiguration.",
  P2sVpnServerConfigurations_CreateOrUpdate: "Creates or updates a P2SVpnServerConfiguration.",
  VpnGateways_ListByResourceGroup: "Lists all the VpnGateways in a resource group.",
  VpnGateways_Delete: "Deletes a virtual wan vpn gateway.",
  VpnGateways_Get: "Retrieves the details of a virtual wan vpn gateway.",
  VpnGateways_UpdateTags: "Updates virtual wan vpn gateway tags.",
  VpnGateways_CreateOrUpdate: "Creates a vpn gateway if it does not exist else updates it.",
  VpnConnections_ListByVpnGateway: "Retrieves all vpn connections for a vpn gateway.",
  VpnConnections_Delete: "Deletes a vpn connection.",
  VpnConnections_Get: "Retrieves the details of a vpn connection.",
  VpnConnections_CreateOrUpdate: "Creates a vpn connection if it does not exist else updates it.",
  VpnSites_ListByResourceGroup: "Lists all the vpnSites in a resource group.",
  VpnSites_Delete: "Deletes a VpnSite.",
  VpnSites_Get: "Retrieves the details of a VPN site.",
  VpnSites_UpdateTags: "Updates VpnSite tags.",
  VpnSites_CreateOrUpdate: "Creates a VpnSite if it does not exist else updates it.",
};

function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .replace(/([a-zA-Z])([0-9])/g, "$1_$2")
    .toLowerCase();
}

function canonicalParam(name: string): string {
  return name.charAt(0).toLowerCase() + name.slice(1);
}

function bodySchemaFor(operationId: string): z.ZodTypeAny | undefined {
  if (operationId.endsWith("UpdateTags")) {
    return tagsObjectSchema;
  }
  if (operationId.endsWith("CreateOrUpdate")) {
    return resourceSchema;
  }
  if (operationId === "P2sVpnGateways_GenerateVpnProfile") {
    return vpnProfileParametersSchema;
  }
  if (operationId === "VpnSitesConfiguration_Download") {
    return vpnSitesConfigurationRequestSchema;
  }
  return undefined;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

/** Error text never carries a credential, even when the cause does. */
function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = raw.replace(/Bearer\s+\S+/gi, `Bearer ${REDACTED}`);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  if (!isSafeJson(input)) {
    return errorResult(new Error("Unsafe input payload rejected"));
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data as Record<string, unknown>));
  } catch (error) {
    return errorResult(error);
  }
}

function buildTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  const names: string[] = [];
  for (const match of endpoint.path.matchAll(/\{([^}]+)\}/g)) {
    names.push(canonicalParam(match[1] ?? ""));
  }
  const shape: Record<string, z.ZodTypeAny> = { subscriptionId: pathParam, apiVersion };
  for (const name of names) {
    shape[name] = pathParam;
  }
  const bodySchema = bodySchemaFor(endpoint.operationId);
  if (bodySchema !== undefined) {
    shape.body = bodySchema;
  }
  const inputSchema = z.object(shape).strict();
  const operationId = endpoint.operationId as OperationId;
  return {
    name: toolName(endpoint.operationId),
    description: DESCRIPTION_BY_ID[endpoint.operationId] ?? endpoint.operationId,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: (input) =>
      run(inputSchema, input, async (parsed) => {
        const path: Record<string, string> = {};
        for (const name of names) {
          path[name] = String(parsed[name]);
        }
        const version = parsed.apiVersion;
        return client.invoke(operationId, {
          path,
          query: { "api-version": typeof version === "string" ? version : undefined },
          body: parsed.body,
        });
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client (100% parity). */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => buildTool(client, endpoint));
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
