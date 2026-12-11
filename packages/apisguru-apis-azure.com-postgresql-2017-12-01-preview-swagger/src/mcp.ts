import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type ClientOptions, type PathParams } from "./client";
import { redact } from "./guard";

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

/** Semantic MCP server exposing every operation of the PostgreSQL management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-postgresql-2017-12-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

/** Longest path parameter accepted by any tool (bounds ReDoS-style input). */
const MAX_PARAM = 512;

const ipv4 = z
  .string()
  .max(15)
  .regex(
    /^(([0-9]|[1-9][0-9]|1[0-9]{2}|2[0-4][0-9]|25[0-5])\.){3}([0-9]|[1-9][0-9]|1[0-9]{2}|2[0-4][0-9]|25[0-5])$/,
    "Must be a dotted-quad IPv4 address"
  );

/** Path parameter: bounded, no separators, no traversal, no control characters. */
const pathParam = z
  .string()
  .min(1)
  .max(MAX_PARAM)
  .refine((value) => !/[/\\?#%\u0000-\u001f\u007f]/.test(value) && !value.includes(".."), {
    message: "Unsafe path parameter (traversal or separator characters)",
  });

const PARAM_DESCRIPTIONS: Record<string, string> = {
  subscriptionId: "The subscription ID that identifies an Azure subscription.",
  resourceGroupName: "The resource group that contains the resource, e.g. TestGroup.",
  serverName: "The name of the server, e.g. testserver.",
  locationName: "The name of the location, e.g. WestUS.",
  configurationName: "The name of the server configuration.",
  databaseName: "The name of the database.",
  firewallRuleName: "The name of the firewall rule.",
  virtualNetworkRuleName: "The name of the virtual network rule.",
  securityAlertPolicyName: "The name of the security alert policy.",
};

const skuSchema = z
  .object({
    name: z.string().max(256).optional(),
    tier: z.enum(["Basic", "GeneralPurpose", "MemoryOptimized"]).optional(),
    capacity: z.number().int().min(0).optional(),
    size: z.string().max(256).optional(),
    family: z.string().max(256).optional(),
  })
  .strict();

const storageProfileSchema = z
  .object({
    storageMB: z.number().int().optional(),
    backupRetentionDays: z.number().int().optional(),
    geoRedundantBackup: z.enum(["Enabled", "Disabled"]).optional(),
    storageAutogrow: z.enum(["Enabled", "Disabled"]).optional(),
  })
  .strict();

const versionSchema = z.enum(["9.5", "9.6", "10", "10.0", "10.2", "11"]);
const sslSchema = z.enum(["Enabled", "Disabled"]);

/** Request bodies, keyed by operationId; operations without an entry take none. */
const BODIES: Record<string, z.ZodTypeAny> = {
  CheckNameAvailability_Execute: z
    .object({ name: z.string().min(1).max(256), type: z.string().max(256).optional() })
    .strict(),
  Servers_Create: z
    .object({
      location: z.string().min(1).max(256),
      properties: z
        .object({
          createMode: z.enum(["Default", "PointInTimeRestore", "GeoRestore", "Replica"]),
          version: versionSchema.optional(),
          sslEnforcement: sslSchema.optional(),
          storageProfile: storageProfileSchema.optional(),
          administratorLogin: z.string().max(256).optional(),
          administratorLoginPassword: z.string().max(1024).optional(),
          sourceServerId: z.string().max(1024).optional(),
          restorePointInTime: z.string().max(64).optional(),
        })
        .strict(),
      sku: skuSchema.optional(),
      tags: z.record(z.string().max(1024)).optional(),
    })
    .strict(),
  Servers_Update: z
    .object({
      sku: skuSchema.optional(),
      tags: z.record(z.string().max(1024)).optional(),
      properties: z
        .object({
          administratorLoginPassword: z.string().max(1024).optional(),
          replicationRole: z.string().max(64).optional(),
          sslEnforcement: sslSchema.optional(),
          storageProfile: storageProfileSchema.optional(),
          version: versionSchema.optional(),
        })
        .strict()
        .optional(),
    })
    .strict(),
  ServerAdministrators_CreateOrUpdate: z
    .object({
      properties: z
        .object({
          administratorType: z.literal("ActiveDirectory"),
          login: z.string().min(1).max(256),
          sid: z.string().min(1).max(256),
          tenantId: z.string().min(1).max(256),
        })
        .strict(),
    })
    .strict(),
  Configurations_CreateOrUpdate: z
    .object({
      properties: z
        .object({ value: z.string().max(4096).optional(), source: z.string().max(256).optional() })
        .strict()
        .optional(),
    })
    .strict(),
  Databases_CreateOrUpdate: z
    .object({
      properties: z
        .object({ charset: z.string().max(256).optional(), collation: z.string().max(256).optional() })
        .strict()
        .optional(),
    })
    .strict(),
  FirewallRules_CreateOrUpdate: z
    .object({ properties: z.object({ startIpAddress: ipv4, endIpAddress: ipv4 }).strict() })
    .strict(),
  VirtualNetworkRules_CreateOrUpdate: z
    .object({
      properties: z
        .object({
          virtualNetworkSubnetId: z.string().min(1).max(2048),
          ignoreMissingVnetServiceEndpoint: z.boolean().optional(),
        })
        .strict(),
    })
    .strict(),
  ServerSecurityAlertPolicies_CreateOrUpdate: z
    .object({
      properties: z
        .object({
          state: z.enum(["Enabled", "Disabled"]),
          disabledAlerts: z.array(z.string().max(256)).max(64).optional(),
          emailAccountAdmins: z.boolean().optional(),
          emailAddresses: z.array(z.string().max(320)).max(64).optional(),
          retentionDays: z.number().int().optional(),
          storageAccountAccessKey: z.string().max(2048).optional(),
          storageEndpoint: z.string().max(2048).optional(),
        })
        .strict(),
    })
    .strict(),
};

function textResult(data: unknown): McpToolResult {
  return { content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data) }] };
}

/** Error envelope: credentials are always redacted before they reach a client. */
function errorResult(error: unknown): McpToolResult {
  const message = redact(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

/** `Servers_Get` -> `servers_get`. */
function snake(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function pathParams(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    if (name && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

const ok = (): { ok: boolean } => ({ ok: true });

/** Build one MCP tool from an SDK endpoint row. */
function buildTool(client: OrchidClient, method: string, path: string, operationId: string): McpTool {
  const names = pathParams(path);
  const body = BODIES[operationId];
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of names) {
    shape[name] = pathParam.describe(PARAM_DESCRIPTIONS[name] ?? `The ${name} parameter.`);
  }
  if (body) {
    shape.body = body;
  }
  const schema = z.object(shape).strict();
  return {
    name: snake(operationId),
    description: `${method} ${path} — ${operationId.replace(/_/g, " ")}.`,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: async (input: unknown) => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const data = parsed.data as Record<string, unknown>;
      const params: PathParams = {};
      for (const name of names) {
        params[name] = String(data[name] ?? "");
      }
      try {
        const result = await client.request(method, path, params, {}, body ? data.body : undefined);
        return textResult(result === undefined ? ok() : result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((entry) => buildTool(client, entry.method, entry.path, entry.operationId));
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
      return tool
        ? tool.handler(input)
        : { content: [{ type: "text", text: `Unknown tool: ${redact(name)}` }], isError: true };
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
