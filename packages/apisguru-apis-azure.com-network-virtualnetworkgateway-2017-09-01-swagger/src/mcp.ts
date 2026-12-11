import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ResourceGroupScope,
} from "./client";
import { assertSafeJson, redactSecrets, sanitizeDisplay } from "./security";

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

/** Semantic MCP server exposing every operation of the Azure Network API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2017-09-01-swagger";
const SERVER_VERSION = "0.0.1";
const R = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const C = `${R}/connections/{virtualNetworkGatewayConnectionName}`;
const L = `${R}/localNetworkGateways/{localNetworkGatewayName}`;
const G = `${R}/virtualNetworkGateways/{virtualNetworkGatewayName}`;

/** `METHOD path operationId` rows; the single source of truth for the tools. */
const OPERATIONS: readonly string[] = [
  `GET ${R}/connections VirtualNetworkGatewayConnections_List`,
  `DELETE ${C} VirtualNetworkGatewayConnections_Delete`,
  `GET ${C} VirtualNetworkGatewayConnections_Get`,
  `PATCH ${C} VirtualNetworkGatewayConnections_UpdateTags`,
  `PUT ${C} VirtualNetworkGatewayConnections_CreateOrUpdate`,
  `GET ${C}/sharedkey VirtualNetworkGatewayConnections_GetSharedKey`,
  `PUT ${C}/sharedkey VirtualNetworkGatewayConnections_SetSharedKey`,
  `POST ${C}/sharedkey/reset VirtualNetworkGatewayConnections_ResetSharedKey`,
  `POST ${C}/vpndeviceconfigurationscript VirtualNetworkGateways_VpnDeviceConfigurationScript`,
  `GET ${R}/localNetworkGateways LocalNetworkGateways_List`,
  `DELETE ${L} LocalNetworkGateways_Delete`,
  `GET ${L} LocalNetworkGateways_Get`,
  `PATCH ${L} LocalNetworkGateways_UpdateTags`,
  `PUT ${L} LocalNetworkGateways_CreateOrUpdate`,
  `GET ${R}/virtualNetworkGateways VirtualNetworkGateways_List`,
  `DELETE ${G} VirtualNetworkGateways_Delete`,
  `GET ${G} VirtualNetworkGateways_Get`,
  `PATCH ${G} VirtualNetworkGateways_UpdateTags`,
  `PUT ${G} VirtualNetworkGateways_CreateOrUpdate`,
  `GET ${G}/connections VirtualNetworkGateways_ListConnections`,
  `POST ${G}/generatevpnclientpackage VirtualNetworkGateways_Generatevpnclientpackage`,
  `POST ${G}/generatevpnprofile VirtualNetworkGateways_GenerateVpnProfile`,
  `POST ${G}/getAdvertisedRoutes VirtualNetworkGateways_GetAdvertisedRoutes`,
  `POST ${G}/getBgpPeerStatus VirtualNetworkGateways_GetBgpPeerStatus`,
  `POST ${G}/getLearnedRoutes VirtualNetworkGateways_GetLearnedRoutes`,
  `POST ${G}/getvpnprofilepackageurl VirtualNetworkGateways_GetVpnProfilePackageUrl`,
  `POST ${G}/reset VirtualNetworkGateways_Reset`,
  `POST ${G}/supportedvpndevices VirtualNetworkGateways_SupportedVpnDevices`,
];

/** Optional query parameters per trailing path segment. */
const QUERY_PARAMS: Readonly<Record<string, readonly string[]>> = {
  getAdvertisedRoutes: ["peer"],
  getBgpPeerStatus: ["peer"],
  reset: ["gatewayVip"],
};

/** POST operations that take no request body. */
const BODYLESS = [
  "getAdvertisedRoutes",
  "getBgpPeerStatus",
  "getLearnedRoutes",
  "getvpnprofilepackageurl",
  "reset",
  "supportedvpndevices",
];

const PATH_PARAM_NAMES: Readonly<Record<string, string>> = {
  virtualNetworkGatewayConnectionName: "Virtual network gateway connection name",
  localNetworkGatewayName: "Local network gateway name",
  virtualNetworkGatewayName: "Virtual network gateway name",
};

const NAME_MAX = 256;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Bounded string with no control characters (header/CRLF injection guard). */
function safeText(description: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(NAME_MAX)
    .refine((value) => !CONTROL_CHARS.test(value), { message: "Control characters are not allowed" })
    .describe(description);
}

/** Bounded string that additionally refuses traversal and separators. */
function safeName(description: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(NAME_MAX)
    .refine((value) => !CONTROL_CHARS.test(value), { message: "Control characters are not allowed" })
    .refine((value) => !/\.\.|[/\\%]/.test(value), { message: "Unsafe path parameter" })
    .describe(description);
}

/**
 * Request body: opaque JSON validated with bounded depth/size and with
 * prototype-pollution keys rejected before anything is copied.
 */
const bodySchema = z
  .unknown()
  .superRefine((value, ctx) => {
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Body must be a JSON object" });
      return;
    }
    try {
      assertSafeJson(value, "body");
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "Unsafe body",
      });
    }
  })
  .describe("JSON request body of the operation");

function toSnake(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
}

function lastSegment(path: string): string {
  const parts = path.split("/");
  return parts[parts.length - 1] ?? "";
}

function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    if (name !== "subscriptionId" && name !== "resourceGroupName") {
      names.push(name);
    }
  }
  return names;
}

function hasBody(method: string, path: string): boolean {
  if (method === "PUT" || method === "PATCH") {
    return true;
  }
  return method === "POST" && !BODYLESS.includes(lastSegment(path));
}

function buildSchema(method: string, path: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = Object.create(null) as Record<string, z.ZodTypeAny>;
  shape.subscriptionId = safeName("Azure subscription id (overrides the client default)").optional();
  shape.resourceGroupName = safeName("Name of the Azure resource group");
  for (const name of pathParamNames(path)) {
    shape[name] = safeName(PATH_PARAM_NAMES[name] ?? name);
  }
  for (const name of QUERY_PARAMS[lastSegment(path)] ?? []) {
    shape[name] = safeText(`Optional \`${name}\` query parameter`).optional();
  }
  if (hasBody(method, path)) {
    shape.body = bodySchema;
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  return {
    content: [
      {
        type: "text",
        text: sanitizeDisplay(typeof data === "string" ? data : JSON.stringify(data ?? null), 100_000),
      },
    ],
  };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = sanitizeDisplay(redactSecrets(message), 500);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

function scopeOf(input: ResourceGroupScope): ResourceGroupScope {
  return { subscriptionId: input.subscriptionId, resourceGroupName: input.resourceGroupName };
}

function buildTool(client: OrchidClient, row: string): McpTool {
  const [method = "", path = "", operationId = ""] = row.split(" ");
  const inputSchema = buildSchema(method, path);
  return {
    name: toSnake(operationId),
    description: `${operationId}: ${method} ${path}`,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let parsed: ReturnType<typeof inputSchema.safeParse>;
      try {
        parsed = inputSchema.safeParse(input);
      } catch {
        return errorResult(new Error("Invalid tool input"));
      }
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const data = parsed.data as Record<string, unknown>;
      const scope = scopeOf({
        subscriptionId: typeof data.subscriptionId === "string" ? data.subscriptionId : undefined,
        resourceGroupName: String(data.resourceGroupName),
      });
      const params: Record<string, string> = Object.create(null) as Record<string, string>;
      for (const name of pathParamNames(path)) {
        params[name] = String(data[name]);
      }
      for (const name of QUERY_PARAMS[lastSegment(path)] ?? []) {
        const value = data[name];
        if (typeof value === "string") {
          params[name] = value;
        }
      }
      try {
        return textResult(await client.call(method, path, scope, params, data.body));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map((row) => buildTool(client, row));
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
        return { content: [{ type: "text", text: `Unknown tool: ${sanitizeDisplay(name, 100)}` }], isError: true };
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
