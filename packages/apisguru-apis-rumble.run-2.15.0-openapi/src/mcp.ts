import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type CallOptions,
  type ClientOptions,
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
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Rumble API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-rumble.run-2.15.0-openapi";
const SERVER_VERSION = "2.15.0";

/** Body encodings used by the OpenAPI document. */
type BodyKind = "json" | "binary" | "scan";

interface RouteMeta {
  readonly q?: readonly string[];
  readonly body?: BodyKind;
  readonly numeric?: readonly string[];
}

/**
 * Per-operation request metadata (query parameters, request bodies and
 * numeric query fields) taken from the OpenAPI document.
 */
const ROUTE_META: Readonly<Record<string, RouteMeta>> = {
  getAccountAgents: { q: ["search"] },
  getAccountCredentials: { q: ["search"] },
  createAccountCredential: { body: "json" },
  exportEventsJSON: { q: ["search", "fields"] },
  exportEventsJSONL: { q: ["search", "fields"] },
  createAccountGroup: { body: "json" },
  updateAccountGroup: { body: "json" },
  createAccountKey: { body: "json" },
  getAccountOrganizations: { q: ["search"] },
  createAccountOrganization: { body: "json" },
  updateAccountOrganization: { body: "json" },
  getAccountSites: { q: ["search"] },
  createAccountGroupMapping: { body: "json" },
  updateAccountGroupMapping: { body: "json" },
  getAccountTasks: { q: ["search"] },
  getAccountScanTemplates: { q: ["search"] },
  createAccountScanTemplate: { body: "json" },
  updateAccountScanTemplate: { body: "json" },
  createAccountUser: { body: "json" },
  createAccountUserInvite: { body: "json" },
  updateAccountUser: { body: "json" },
  exportAssetsCiscoCSV: { q: ["search"] },
  exportAssetsCSV: { q: ["search"] },
  exportAssetsJSON: { q: ["search", "fields"] },
  exportAssetsJSONL: { q: ["search", "fields"] },
  exportAssetsNmapXML: { q: ["search"] },
  splunkAssetSyncCreatedJSON: { q: ["search", "fields", "since"], numeric: ["since"] },
  splunkAssetSyncUpdatedJSON: { q: ["search", "fields", "since"], numeric: ["since"] },
  exportServicesCSV: { q: ["search"] },
  exportServicesJSON: { q: ["search", "fields"] },
  exportServicesJSONL: { q: ["search", "fields"] },
  exportSitesJSON: { q: ["search", "fields"] },
  exportSitesJSONL: { q: ["search", "fields"] },
  exportWirelessCSV: { q: ["search"] },
  exportWirelessJSON: { q: ["search", "fields"] },
  exportWirelessJSONL: { q: ["search", "fields"] },
  updateOrganization: { body: "json" },
  updateAgentSite: { body: "json" },
  getAssets: { q: ["search"] },
  clearBulkAssetTags: { body: "json" },
  updateBulkAssetTags: { body: "json" },
  updateAssetComments: { body: "json" },
  updateAssetTags: { body: "json" },
  getServices: { q: ["search"] },
  exportSubnetUtilizationStatsCSV: { q: ["mask"] },
  createSite: { body: "json" },
  updateSite: { body: "json" },
  importScanData: { body: "binary" },
  importNessusScanData: { body: "binary" },
  createScan: { body: "scan" },
  getTasks: { q: ["status", "search"] },
  updateTask: { body: "json" },
  getWirelessLANs: { q: ["search"] },
};

const PATH_PARAM = /\{(\w+)\}/g;

function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(PATH_PARAM)) {
    if (match[1]) names.push(match[1]);
  }
  return names;
}

function snakeCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function humanize(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .toLowerCase();
}

function schemaFor(meta: RouteMeta, template: string): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(template)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  for (const name of meta.q ?? []) {
    shape[name] = (meta.numeric ?? []).includes(name)
      ? z.number().int().optional().describe(`Query parameter ${name}`)
      : z.string().optional().describe(`Query parameter ${name}`);
  }
  if (meta.body === "json") {
    shape.body = z.record(z.unknown()).optional().describe("JSON request body");
  } else if (meta.body === "binary") {
    shape.body = z.string().optional().describe("Raw scan data file contents");
  } else if (meta.body === "scan") {
    shape.body = z.record(z.unknown()).optional().describe("Scan options document");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const issues = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${issues.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function execute(client: OrchidClient, operationId: string, input: unknown): Promise<McpToolResult> {
  const endpoint = client.endpoint(operationId);
  const meta = ROUTE_META[operationId] ?? {};
  const schema = schemaFor(meta, endpoint.path);
  let values: Record<string, unknown>;
  try {
    values = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }

  const path: Record<string, string | number> = {};
  for (const name of pathParamNames(endpoint.path)) {
    const value = values[name];
    path[name] = typeof value === "number" ? value : String(value);
  }
  const query: Record<string, QueryValue> = {};
  for (const name of meta.q ?? []) {
    const value = values[name];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[name] = value;
    }
  }

  const options: CallOptions = { path, query };
  if (meta.body) {
    options.body = values.body;
    options.contentType =
      meta.body === "json" ? "application/json" : meta.body === "binary" ? "application/octet-stream" : "text/json";
  }

  try {
    const data = await client.call(operationId, options);
    return textResult(data === undefined ? { ok: true } : data);
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const operationId = endpoint.operationId;
    return {
      name: snakeCase(operationId),
      description: `${humanize(operationId)} (${endpoint.method} ${endpoint.path})`,
      method: endpoint.method,
      path: endpoint.path,
      operationId,
      inputSchema: schemaFor(ROUTE_META[operationId] ?? {}, endpoint.path),
      handler: (input: unknown) => execute(client, operationId, input),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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

export type { ClientOptions };
