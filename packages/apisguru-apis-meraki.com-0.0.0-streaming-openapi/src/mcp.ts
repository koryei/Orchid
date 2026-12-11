import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type QueryValue,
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

/** Semantic MCP server exposing every operation of the Meraki Dashboard API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-meraki.com-0.0.0-streaming-openapi";
const SERVER_VERSION = "0.0.1";

/** Query parameters declared by the OpenAPI document, keyed by operationId. */
const QUERY_PARAMS: Readonly<Record<string, readonly string[]>> = {
  getDeviceCameraAnalyticsOverview: ["t0", "t1", "timespan", "objectType"],
  getDeviceCameraAnalyticsRecent: ["objectType"],
  getDeviceCameraAnalyticsZoneHistory: ["t0", "t1", "timespan", "resolution", "objectType"],
  getDeviceClients: ["t0", "timespan"],
  getDeviceSwitchPortStatuses: ["t0", "timespan"],
  getDeviceSwitchPortStatusesPackets: ["t0", "timespan"],
  getNetworkAirMarshal: ["t0", "timespan"],
  getNetworkBluetoothClients: [
    "t0",
    "timespan",
    "perPage",
    "startingAfter",
    "endingBefore",
    "includeConnectivityHistory",
  ],
  getNetworkBluetoothClient: ["includeConnectivityHistory", "connectivityHistoryTimespan"],
  getNetworkCameraVideoLink: ["timestamp"],
  getNetworkClients: ["t0", "timespan", "perPage", "startingAfter", "endingBefore"],
  getNetworkClientsConnectionStats: ["t0", "t1", "timespan", "band", "ssid", "vlan", "apTag"],
  getNetworkClientsLatencyStats: ["t0", "t1", "timespan", "band", "ssid", "vlan", "apTag", "fields"],
  getNetworkClientConnectionStats: ["t0", "t1", "timespan", "band", "ssid", "vlan", "apTag"],
  getNetworkClientEvents: ["perPage", "startingAfter", "endingBefore"],
  getNetworkClientLatencyHistory: ["t0", "t1", "timespan", "resolution"],
  getNetworkClientLatencyStats: ["t0", "t1", "timespan", "band", "ssid", "vlan", "apTag", "fields"],
  getNetworkConnectionStats: ["t0", "t1", "timespan", "band", "ssid", "vlan", "apTag"],
  getNetworkDevicesConnectionStats: ["t0", "t1", "timespan", "band", "ssid", "vlan", "apTag"],
  getNetworkDevicesLatencyStats: ["t0", "t1", "timespan", "band", "ssid", "vlan", "apTag", "fields"],
  getNetworkDeviceConnectionStats: ["t0", "t1", "timespan", "band", "ssid", "vlan", "apTag"],
  getNetworkDeviceLatencyStats: ["t0", "t1", "timespan", "band", "ssid", "vlan", "apTag", "fields"],
  getNetworkDeviceLossAndLatencyHistory: ["t0", "t1", "timespan", "resolution", "uplink", "ip"],
  getNetworkEvents: [
    "productType",
    "includedEventTypes",
    "excludedEventTypes",
    "deviceMac",
    "deviceSerial",
    "deviceName",
    "clientIp",
    "clientMac",
    "clientName",
    "smDeviceMac",
    "smDeviceName",
    "perPage",
    "startingAfter",
    "endingBefore",
  ],
  getNetworkFailedConnections: ["t0", "t1", "timespan", "band", "ssid", "vlan", "apTag", "serial", "clientId"],
  getNetworkLatencyStats: ["t0", "t1", "timespan", "band", "ssid", "vlan", "apTag", "fields"],
  getNetworkPiiPiiKeys: ["username", "email", "mac", "serial", "imei", "bluetoothMac"],
  getNetworkPiiSmDevicesForKey: ["username", "email", "mac", "serial", "imei", "bluetoothMac"],
  getNetworkPiiSmOwnersForKey: ["username", "email", "mac", "serial", "imei", "bluetoothMac"],
  getNetworkSecurityEvents: ["t0", "t1", "timespan", "perPage", "startingAfter", "endingBefore"],
  getNetworkSmDevices: ["fields", "wifiMacs", "serials", "ids", "scope", "batchSize", "batchToken"],
  getNetworkSmTargetGroups: ["withDetails"],
  getNetworkSmTargetGroup: ["withDetails"],
  getNetworkSmUsers: ["ids", "usernames", "emails", "scope"],
  getNetworkSplashLoginAttempts: ["ssidNumber", "loginIdentifier", "timespan"],
  getNetworkTraffic: ["t0", "timespan", "deviceType"],
  getNetworkWirelessRfProfiles: ["includeTemplateProfiles"],
  getNetworkSmConnectivity: ["perPage", "startingAfter", "endingBefore"],
  getNetworkSmDesktopLogs: ["perPage", "startingAfter", "endingBefore"],
  getNetworkSmDeviceCommandLogs: ["perPage", "startingAfter", "endingBefore"],
  getNetworkSmPerformanceHistory: ["perPage", "startingAfter", "endingBefore"],
  getOrganizationActionBatches: ["status"],
  getOrganizationApiRequests: [
    "t0",
    "t1",
    "timespan",
    "perPage",
    "startingAfter",
    "endingBefore",
    "adminId",
    "path",
    "method",
    "responseCode",
    "sourceIp",
  ],
  getOrganizationApiRequestsOverview: ["t0", "t1", "timespan"],
  getOrganizationConfigurationChanges: [
    "t0",
    "t1",
    "timespan",
    "perPage",
    "startingAfter",
    "endingBefore",
    "networkId",
    "adminId",
  ],
  getOrganizationDevices: ["perPage", "startingAfter", "endingBefore", "configurationUpdatedAfter"],
  getOrganizationInventory: ["includeLicenseInfo"],
  getOrganizationLicenses: ["perPage", "startingAfter", "endingBefore", "deviceSerial", "networkId", "state"],
  getOrganizationNetworks: ["configTemplateId"],
  getOrganizationSecurityEvents: ["t0", "t1", "timespan", "perPage", "startingAfter", "endingBefore"],
  getOrganizationUplinksLossAndLatency: ["t0", "t1", "timespan", "uplink", "ip"],
};

const MAX_STRING_LENGTH = 2048;
const MAX_ARRAY_ITEMS = 64;
const MAX_BODY_DEPTH = 16;
const MAX_BODY_KEYS = 512;
const MAX_BODY_ARRAY_ITEMS = 4096;

const BLOCKED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const boundedString = z.string().max(MAX_STRING_LENGTH);

/** Scalar or repeated value accepted by a query-string parameter. */
const queryValueSchema = z.union([
  boundedString,
  z.number().finite(),
  z.boolean(),
  z.array(z.union([boundedString, z.number().finite()])).max(MAX_ARRAY_ITEMS),
]);

/** Value accepted for a path template parameter. */
const pathValueSchema = z.union([boundedString.min(1), z.number().finite()]);

function assertSafeJson(value: unknown, depth = 0): void {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("JSON body nesting too deep");
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_BODY_ARRAY_ITEMS) {
      throw new Error("JSON array too large");
    }
    for (const item of value) {
      assertSafeJson(item, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record);
    if (keys.length > MAX_BODY_KEYS) {
      throw new Error("JSON object too large");
    }
    for (const key of keys) {
      if (BLOCKED_KEYS.has(key)) {
        throw new Error("Unsafe JSON key rejected");
      }
      assertSafeJson(record[key], depth + 1);
    }
  }
}

/** Free-form JSON request body, validated for depth, size and hostile keys. */
const bodySchema = z.record(z.string(), z.unknown()).superRefine((value, ctx) => {
  try {
    assertSafeJson(value);
  } catch (error) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: error instanceof Error ? error.message : "Unsafe JSON body",
    });
  }
});

const pathParamCache = new Map<string, readonly string[]>();

function pathParamNames(template: string): readonly string[] {
  const cached = pathParamCache.get(template);
  if (cached !== undefined) {
    return cached;
  }
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  pathParamCache.set(template, names);
  return names;
}

function humanize(operationId: string): string {
  const words = operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z])([A-Z][a-z])/, "$1 $2")
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Convert an operationId to a snake_case MCP tool name. */
export function toToolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z])([A-Z][a-z])/, "$1_$2")
    .toLowerCase();
}

function buildInputSchema(spec: EndpointSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(spec.path)) {
    shape[name] = pathValueSchema.describe(`Path parameter ${name}`);
  }
  for (const name of QUERY_PARAMS[spec.operationId] ?? []) {
    shape[name] = queryValueSchema.optional().describe(`Query parameter ${name}`);
  }
  if (spec.method === "POST" || spec.method === "PUT") {
    shape.body = bodySchema.optional().describe("JSON request body");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown, client?: OrchidClient): McpToolResult {
  const safe = client !== undefined ? client.redact(error) : error;
  const message = safe instanceof Error ? safe.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function toQueryValue(value: unknown): QueryValue {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (Array.isArray(value)) {
    return value
      .filter((item): item is string | number => typeof item === "string" || typeof item === "number")
      .map((item) => String(item))
      .join(",");
  }
  return undefined;
}

async function execute(
  client: OrchidClient,
  spec: EndpointSpec,
  schema: z.ZodTypeAny,
  input: unknown
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")), client);
  }
  const args = parsed.data as Record<string, unknown>;
  const path: Record<string, string | number> = {};
  for (const name of pathParamNames(spec.path)) {
    const value = args[name];
    if (typeof value === "string" || typeof value === "number") {
      path[name] = value;
    }
  }
  const query: Record<string, QueryValue> = {};
  for (const name of QUERY_PARAMS[spec.operationId] ?? []) {
    query[name] = toQueryValue(args[name]);
  }
  try {
    const data = await client.call(spec.method, spec.path, { path, query, body: args.body });
    return textResult(data);
  } catch (error) {
    return errorResult(error, client);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((spec) => {
    const inputSchema = buildInputSchema(spec);
    return {
      name: toToolName(spec.operationId),
      description: `${humanize(spec.operationId)} (${spec.method} ${spec.path}).`,
      method: spec.method,
      path: spec.path,
      operationId: spec.operationId,
      inputSchema,
      handler: (input: unknown) => execute(client, spec, inputSchema, input),
    };
  });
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
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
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

/** Tool catalogue indexed by tool name for O(1) dispatch. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(
  MCP_TOOLS.map((tool) => [tool.name, tool])
);

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
